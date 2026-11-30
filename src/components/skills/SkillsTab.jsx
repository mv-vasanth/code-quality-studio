import { useState, useMemo, useRef } from "react";
import { theme } from "../../shared/theme.js";
import { AGENT_FORMATS, parseFrontmatter, slugify } from "../../shared/skillFormats.js";
import { recall, addServerSkill, editServerSkill, draftServerSkill, resetServerDraft, removeServerSkill, installServerSkill } from "../../services/localServerClient.js";
import { card, btn, chip } from "./styles.js";
import { InstallLine } from "./ui.jsx";
import DevPanel from "./DevPanel.jsx";
import { useDevMode, useTaps } from "./useDevMode.js";
import { SORTS, asList, computeFacets, createMatcher, isLive, resolvePacks } from "./skillsModel.js";
import { matchesStack, stackTags } from "./stackRelevance.js";
import { useSkillsSource } from "./useSkillsSource.js";
import SkillCard from "./SkillCard.jsx";
import SkillDetail from "./SkillDetail.jsx";
import FacetSidebar from "./FacetSidebar.jsx";
import ActiveFilters from "./ActiveFilters.jsx";
import { rememberProject } from "./recentProjects.js";
import { PackGrid, PackDetail } from "./Packs.jsx";

const AGENT_CHIPS = Object.entries(AGENT_FORMATS).filter(([id]) => id !== "raw");

/**
 * The Skills tab: browse, per-agent pages, packs, and a skill's own page.
 *
 * Orchestration only. What counts as live, how filters narrow the list, and
 * which skills a pack holds live in skillsModel.js; where skills and their text
 * come from lives in useSkillsSource.js; the pieces of UI are their own files.
 */
export default function SkillsTab({ serverConn, stackId = null, stackLabel = "" }) {
  const [wantedView, setView] = useState("skills");   // "skills" | "packs"
  const [openSlug, setOpenSlug] = useState(null);
  const [editing, setEditing] = useState(false);
  const [installDir, setInstallDir] = useState(null);   // null = the folder cqz serve runs in
  const [saved, setSaved] = useState(null);             // { at, path } after a save
  const [openPack, setOpenPack] = useState(null);
  const [agent, setAgent] = useState("claude-code");  // the format being installed
  const [agentPage, setAgentPage] = useState(null);   // agent id, or null = all skills

  const [stackFilterOn, setStackFilterOn] = useState(true);
  const [lastStackId, setLastStackId] = useState(stackId);
  if (stackId !== lastStackId) { setLastStackId(stackId); setStackFilterOn(true); }

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");        // "all" | "live" | "progress"
  const [sort, setSort] = useState("featured");
  const [filters, setFilters] = useState({});         // { facetKey: Set<tag> }
  const [expanded, setExpanded] = useState({});
  const [facetQuery, setFacetQuery] = useState({});

  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: "", content: "" });
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  // Developer mode first: its session decides what the source returns.
  const conn = recall() ?? serverConn;
  const dev = useDevMode({ token: conn?.token, port: conn?.port }, Boolean(conn?.token));
  const { server, opts, skills, packs: packList, canSave, bodies, refresh } = useSkillsSource(serverConn, openSlug, dev.devToken);
  const devApi = {
    ...dev,
    unlock: async (pin) => { await dev.unlock(pin); refresh(); },
    lock: async () => { await dev.lock(); refresh(); },
  };
  const [tapVersion, tapProgress] = useTaps(dev.reveal);

  const say = (msg, ok = true) => { setToast({ msg, ok }); setTimeout(() => setToast(null), 4500); };
  const copy = (text) => navigator.clipboard.writeText(text).then(() => say("Copied"), () => say("Clipboard unavailable", false));

  /** Run an async action with the busy flag, a refresh afterwards and a toast either way. */
  const act = async (fn, okMsg) => {
    setBusy(true);
    try {
      const out = await fn();
      refresh();
      say(typeof okMsg === "function" ? okMsg(out) : okMsg);
    } catch (e) { say(e.message, false); }
    finally { setBusy(false); }
  };

  // ── Derived data ──────────────────────────────────────────────────────────
  // The status filter only exists in developer mode; elsewhere everything shown is usable.
  const effectiveStatus = dev.unlocked ? status : "all";
  const matcher = useMemo(() => createMatcher({ query, agentPage, status: effectiveStatus, filters }), [query, agentPage, effectiveStatus, filters]);
  const facets = useMemo(() => computeFacets(skills, matcher, filters), [skills, matcher, filters]);
  const sortCmp = SORTS.find((x) => x.id === sort).cmp;
  // Developer mode is for seeing the ground truth of the whole catalogue —
  // narrowing it by whatever stack happens to be selected in Scanner would
  // make "is X actually enabled?" harder to answer, not easier. The toggle
  // and banner stay fully off while unlocked, not just defaulted off.
  const stackMapped = Boolean(stackTags(stackId)) && !dev.unlocked;
  const applyStackFilter = stackFilterOn && stackMapped;
  const visible = useMemo(
    () => skills.filter((s) => matcher(s, null) && (!applyStackFilter || matchesStack(s, stackId))).sort(sortCmp),
    [skills, matcher, sortCmp, applyStackFilter, stackId],
  );
  const packs = useMemo(() => resolvePacks(packList, skills), [packList, skills]);
  const view = wantedView === "packs" && packs.length ? "packs" : "skills";
  const wip = skills.filter((s) => s.stage === "wip");
  const liveCount = skills.filter(isLive).length;
  const activeFilters = Object.values(filters).reduce((n, s) => n + s.size, 0);

  const toggleFilter = (key, tag) => setFilters((cur) => {
    const next = new Set(cur[key] ?? []);
    next.has(tag) ? next.delete(tag) : next.add(tag);
    return { ...cur, [key]: next };
  });

  const installPack = async (pack) => {
    setBusy(true);
    let done = 0, existing = 0, failed = 0, lastError = "";
    for (const s of (dev.unlocked ? pack.items : pack.liveItems)) {
      try { await installServerSkill({ slug: s.slug, agent, dir: installDir }, opts); done++; }
      catch (e) { if (/already exists/.test(e.message)) existing++; else { failed++; lastError = e.message; } }
    }
    setBusy(false);
    say(failed ? `Installed ${done}, ${failed} failed: ${lastError}`
      : `Installed ${done} skills${existing ? `, ${existing} already present` : ""}`, !failed);
  };

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const content = await f.text();
    setDraft({ name: slugify(parseFrontmatter(content).meta.name || f.name), content });
    setAdding(true);
  };
  const saveDraft = () => act(
    () => addServerSkill({ content: draft.content, name: draft.name }, opts),
    () => { setAdding(false); setDraft({ name: "", content: "" }); return "Skill saved to your library"; },
  );

  /** Flip whether users may see an unfinished skill. */
  const allow = (slug, allowed) => act(() => dev.allow(slug, allowed), allowed ? "Users can now see this skill" : "Hidden from users again");
  const allowPack = (slug, allowed) => act(() => dev.allowPack(slug, allowed),
    (r) => (allowed ? `Pack allowed — ${r.skills?.length ?? 0} skill${r.skills?.length === 1 ? "" : "s"} allowed with it` : "Pack hidden from users again"));

  const version = (
    <div onClick={tapVersion} style={{ marginTop: 28, fontSize: 11, color: theme.color.textMuted, userSelect: "none", textAlign: "center" }}>
      cqz v{server?.version ?? "dev"}
      {tapProgress >= 4 && <span aria-hidden="true" style={{ marginLeft: 4, opacity: 0.55 }}>· {tapProgress}</span>}
    </div>
  );

  const toastEl = toast && (
    <div role="status" style={{ position: "fixed", bottom: 20, right: 20, padding: "9px 14px", borderRadius: 8, fontSize: 12.5, color: "#fff", zIndex: 50,
      background: toast.ok ? theme.color.success : theme.color.danger, boxShadow: "0 4px 14px rgba(0,0,0,.18)" }}>{toast.msg}</div>
  );

  // ── Pages ─────────────────────────────────────────────────────────────────
  const openSkill = skills.find((s) => s.slug === openSlug);
  if (openSkill) {
    return (
      <>
        <SkillDetail skill={openSkill} raw={bodies[openSlug]} agent={agent} onAgent={setAgent}
          dev={dev.unlocked} canSave={canSave} allowWrite={server?.allowWrite} cwd={server?.cwd} busy={busy}
          home={server?.home} installDir={installDir} onInstallDir={setInstallDir} apiOpts={opts}
          editing={editing} onEdit={(v) => { setEditing(v); if (!v) setSaved(null); }}
          savedAt={saved?.at} savedPath={saved?.path}
          onSave={(content) => act(
            () => (dev.unlocked
              ? editServerSkill({ slug: openSkill.slug, content }, opts)
              : draftServerSkill({ slug: openSkill.slug, content }, opts)
            ).then((r) => setSaved({ at: new Date().toLocaleTimeString(), path: r?.path })),
            dev.unlocked ? "Saved to the repo file" : "Saved your copy",
          )}
          onResetDraft={() => act(() => resetServerDraft(openSkill.slug, opts).then(() => setSaved(null)), "Back to the published version")}
          onBack={() => { setEditing(false); setSaved(null); setOpenSlug(null); }} onCopy={copy} onAllow={allow}
          onInstall={() => act(
            () => installServerSkill({ slug: openSkill.slug, agent, dir: installDir }, opts).then((o) => { rememberProject(o.dir); return o; }),
            (o) => `Installed → ${o.path}`)}
          onRemove={() => act(() => removeServerSkill(openSkill.slug, opts).then(() => setOpenSlug(null)), "Removed from your library")} />
        {toastEl}
      </>
    );
  }

  const pack = packs.find((p) => p.slug === openPack);
  if (view === "packs" && pack) {
    return (
      <>
        <PackDetail pack={pack} agent={agent} onAgent={setAgent} dev={dev.unlocked} canSave={canSave} allowWrite={server?.allowWrite} busy={busy}
          onBack={() => setOpenPack(null)} onCopy={copy} onOpenSkill={setOpenSlug} onInstallPack={() => installPack(pack)} onAllow={allowPack} />
        {toastEl}
      </>
    );
  }

  const modeSwitch = (
    <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
      <button type="button" style={chip(view === "skills")} aria-pressed={view === "skills"} onClick={() => setView("skills")}>Skills ({skills.length})</button>
      {packs.length > 0 && <button type="button" style={chip(view === "packs")} aria-pressed={view === "packs"} onClick={() => setView("packs")}>Packs ({packs.length})</button>}
    </div>
  );

  if (view === "packs") {
    return (
      <div>
        {modeSwitch}
        <DevPanel dev={devApi} wipCount={wip.length} allowedCount={wip.filter((s) => s.enabled).length} />
        <PackGrid packs={packs} agent={agent} dev={dev.unlocked} busy={busy} onCopy={copy} onOpen={setOpenPack} onAllow={allowPack} />
        {version}
        {toastEl}
      </div>
    );
  }

  const agentFmt = agentPage ? AGENT_FORMATS[agentPage] : null;
  const compatible = agentPage ? skills.filter((s) => asList(s.meta.agents).includes(agentPage)) : [];
  const liveCompatible = compatible.filter(isLive).length;

  return (
    <div>
      {modeSwitch}
      <DevPanel dev={devApi} wipCount={wip.length} allowedCount={wip.filter((s) => s.enabled).length} />
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 14 }}>
        <input type="search" placeholder="Search skills…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search skills"
          style={{ flex: "1 1 320px", fontSize: 14, padding: "11px 14px", borderRadius: 10, border: `1px solid ${theme.color.borderStrong}`, background: "#fff" }} />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {SORTS.map((s) => <button key={s.id} type="button" style={chip(sort === s.id)} onClick={() => setSort(s.id)}>{s.label}</button>)}
        </div>
        {dev.unlocked && (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }} role="group" aria-label="Status">
            {[["all", "All"], ["live", `Allowed (${liveCount})`], ["progress", `In progress (${skills.length - liveCount})`]].map(([id, label]) => (
              <button key={id} type="button" aria-pressed={status === id} style={chip(status === id)} onClick={() => setStatus(id)}>{label}</button>
            ))}
          </div>
        )}
        <input ref={fileRef} type="file" accept=".md,.markdown" hidden onChange={onFile} />
        <button type="button" style={btn()} disabled={!canSave} title={canSave ? "" : "Start `cqz serve` to keep your own skills"} onClick={() => fileRef.current?.click()}>Upload</button>
        <button type="button" style={btn("blue")} disabled={!canSave} title={canSave ? "" : "Start `cqz serve` to keep your own skills"} onClick={() => setAdding((v) => !v)}>+ Add skill</button>
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: theme.color.textMuted, marginRight: 4 }}>Agent</span>
        <button type="button" style={chip(!agentPage)} onClick={() => setAgentPage(null)}>All</button>
        {AGENT_CHIPS.map(([id, f]) => (
          <button key={id} type="button" aria-pressed={agentPage === id} style={chip(agentPage === id)}
            onClick={() => { setAgentPage(id); setAgent(id); }}>{f.label}</button>
        ))}
      </div>

      {/* The scanner's current stack (top bar) narrows the grid by default —
          visibly and reversibly, never a silent hide. Re-applies itself the
          moment the stack changes again, even if dismissed for a prior one. */}
      {stackMapped && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 14,
          fontSize: 12.5, color: theme.color.textSecondary }}>
          {applyStackFilter ? (
            <>
              <span>Showing skills relevant to <strong style={{ color: theme.color.text }}>{stackLabel || stackId}</strong></span>
              <button type="button" onClick={() => setStackFilterOn(false)}
                style={{ border: "none", background: "none", color: theme.color.primary, fontWeight: 600, cursor: "pointer", padding: 0, fontSize: 12.5 }}>
                Show all skills
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setStackFilterOn(true)}
              style={{ border: "none", background: "none", color: theme.color.primary, fontWeight: 600, cursor: "pointer", padding: 0, fontSize: 12.5 }}>
              Show only skills relevant to {stackLabel || stackId}
            </button>
          )}
        </div>
      )}

      {agentFmt && (
        <div style={{ ...card, padding: "20px 22px", marginBottom: 16 }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: theme.color.text, marginBottom: 6 }}>QA Skills for {agentFmt.label}</div>
          <p style={{ margin: "0 0 14px", fontSize: 14, color: theme.color.textSecondary, lineHeight: 1.6 }}>
            Give {agentFmt.label} expert testing knowledge — end-to-end, API, mobile, visual and code-review practices — by installing a skill into your project.
          </p>
          <div style={{ fontSize: 13, color: theme.color.textSecondary, marginBottom: 6 }}>Quick install any live skill into {agentFmt.label}:</div>
          <div style={{ marginBottom: 10 }}>
            <InstallLine cmd={`npx @cqzskills/cli add <skill-name>${agentPage === "claude-code" ? "" : ` --agent ${agentPage}`}`} onCopy={copy} />
          </div>
          <div style={{ fontSize: 12.5, color: theme.color.textMuted, marginBottom: 12 }}>
            Skills are installed to <code>{agentFmt.path({ slug: "<skill-name>" })}</code> and loaded automatically by {agentFmt.label} in that project.
          </div>
          <span style={{ fontSize: 13, fontWeight: 700, color: "#047857", background: "#d1fae5", borderRadius: 6, padding: "3px 10px" }}>
            {compatible.length} {compatible.length === 1 ? "skill" : "skills"} compatible with {agentFmt.label}
            {liveCompatible < compatible.length ? ` · ${liveCompatible} live, ${compatible.length - liveCompatible} in progress` : ""}
          </span>
        </div>
      )}

      {!canSave && (
        <div style={{ ...card, background: theme.color.surfaceSubtle, padding: "10px 14px", fontSize: 12, color: theme.color.textSecondary, marginBottom: 14 }}>
          Showing the skills bundled with this build. Run <code>cqz serve --allow-write --open</code> to add your own skills and install into a project.
        </div>
      )}

      {adding && (
        <div style={{ ...card, padding: 14, marginBottom: 14 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <input placeholder="skill-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: slugify(e.target.value) })}
              style={{ flex: "0 0 220px", fontSize: 12.5, padding: "6px 9px", borderRadius: 7, border: `1px solid ${theme.color.borderStrong}` }} />
            <span style={{ flex: 1 }} />
            <button type="button" style={btn()} onClick={() => setAdding(false)}>Cancel</button>
            <button type="button" style={btn("primary")} disabled={busy || !draft.content.trim()} onClick={saveDraft}>Save to library</button>
          </div>
          <textarea value={draft.content} rows={10} placeholder={"---\nname: My Skill\ndescription: What it is for\nauthor: you\ntestingTypes: [e2e]\nframeworks: [playwright]\n---\n\n# Instructions…"}
            onChange={(e) => {
              const content = e.target.value;
              setDraft({ name: draft.name || slugify(parseFrontmatter(content).meta.name), content });
            }}
            style={{ width: "100%", boxSizing: "border-box", fontFamily: theme.fontMono, fontSize: 12, padding: 9, borderRadius: 7, border: `1px solid ${theme.color.borderStrong}` }} />
        </div>
      )}

      <div style={{ display: "flex", gap: 24, alignItems: "flex-start", flexWrap: "wrap" }}>
        <FacetSidebar facets={facets} filters={filters} expanded={expanded} facetQuery={facetQuery} activeCount={activeFilters} total={skills.length}
          onToggle={toggleFilter}
          onExpand={(key, open) => setExpanded((e) => ({ ...e, [key]: open }))}
          onFacetQuery={(key, text) => setFacetQuery((c) => ({ ...c, [key]: text }))}
          onClear={() => setFilters({})} />

        <div style={{ flex: "1 1 560px", minWidth: 0 }}>
          <ActiveFilters facets={facets} filters={filters} onToggle={toggleFilter} onClear={() => setFilters({})} />
          <div style={{ fontSize: 12, color: theme.color.textMuted, marginBottom: 10 }}>
            <strong style={{ color: theme.color.text, fontSize: 13 }}>{visible.length}</strong> of {skills.length} skills
          </div>
          {visible.length === 0 ? (
            <div style={{ ...card, padding: "2.5rem", textAlign: "center", color: theme.color.textMuted }}>
              {skills.length === 0 ? "No skills are available yet." : "No skills match."}
            </div>
          ) : (
            <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))" }}>
              {visible.map((s) => <SkillCard key={s.slug} skill={s} dev={dev.unlocked} busy={busy} onOpen={setOpenSlug} onAllow={allow} />)}
            </div>
          )}
        </div>
      </div>
      {version}
      {toastEl}
    </div>
  );
}
