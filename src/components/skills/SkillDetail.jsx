import { theme } from "../../shared/theme.js";
import { AGENT_FORMATS, toSkill } from "../../shared/skillFormats.js";
import Markdown from "./Markdown.jsx";
import { card, btn } from "./styles.js";
import SkillEditor from "./SkillEditor.jsx";
import ProjectPicker from "./ProjectPicker.jsx";
import { Tag, InProgress, InstallLine, AllowToggle } from "./ui.jsx";
import { FACETS, asList, canOpen, isFeatured, isLive, pretty } from "./skillsModel.js";

function download(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * A skill's page. `raw` is the text (string), `false` if it could not be
 * loaded, undefined while loading. Defensive about unfinished skills: only
 * developer mode may show one, whatever state led here.
 */
export default function SkillDetail({ skill, raw, agent, onAgent, dev = false, canSave, allowWrite, cwd, home, installDir, onInstallDir, apiOpts, busy,
  onBack, onCopy, onInstall, onRemove, onAllow, editing, onEdit, onSave, onResetDraft, savedAt, savedPath }) {
  const fmt = AGENT_FORMATS[agent];
  const live = isLive(skill);
  const open = canOpen(skill, dev);
  const full = typeof raw === "string" ? toSkill(skill.slug, raw) : null;
  const rendered = full ? fmt.render(full) : null;
  const cmd = `npx @cqzskills/cli add ${skill.slug}${agent === "claude-code" ? "" : ` --agent ${agent}`}`;

  return (
    <div style={{ maxWidth: 860 }}>
      <button type="button" style={{ ...btn(), marginBottom: 14 }} onClick={onBack}>← Back</button>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ fontSize: 26, fontWeight: 800, color: theme.color.text }}>{skill.meta.name || skill.slug}</div>
        {!live && <InProgress />}
        {live && isFeatured(skill) && <Tag>Featured</Tag>}
        {skill.edited && <Tag>Your edit</Tag>}
        {dev && skill.stage === "wip" && <AllowToggle checked={skill.enabled === true} disabled={busy} onChange={(v) => onAllow(skill.slug, v)} />}
        {skill.source === "user" && <Tag>Yours</Tag>}
      </div>
      {/* No byline shown here either — neither curator nor author. The file's
          own frontmatter and end-of-body notice still carry attribution. */}
      {skill.meta.version && (
        <div style={{ fontSize: 14, color: theme.color.textMuted, margin: "4px 0 10px" }}>v{skill.meta.version}</div>
      )}
      <p style={{ fontSize: 15, color: theme.color.textSecondary, lineHeight: 1.6, margin: "0 0 12px" }}>{skill.meta.description}</p>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 18 }}>
        {FACETS.flatMap((f) => asList(skill.meta[f.key]).map((t) => <Tag key={f.key + t} strong={f.key === "testingTypes"}>{pretty(t)}</Tag>))}
      </div>

      {editing && full ? (
        <SkillEditor key={full.raw} slug={skill.slug} initial={full.raw} busy={busy}
          scope={dev ? "repo" : "draft"} savedAt={savedAt} savedPath={savedPath}
          onSave={onSave} onCancel={() => onEdit(false)} onReset={onResetDraft} />
      ) : !open ? (
        <div style={{ ...card, padding: 18, color: theme.color.textSecondary, fontSize: 13.5 }}>
          This skill is in progress and not available yet.
        </div>
      ) : (
        <>
          <div style={{ ...card, padding: 18, marginBottom: 16 }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 10 }}>Install</div>
            <label style={{ fontSize: 12, color: theme.color.textSecondary, display: "inline-block", marginBottom: 10 }}>Agent{" "}
              <select value={agent} onChange={(e) => onAgent(e.target.value)}
                style={{ fontSize: 12, padding: "5px 8px", borderRadius: 7, border: `1px solid ${theme.color.borderStrong}` }}>
                {Object.entries(AGENT_FORMATS).map(([id, f]) => <option key={id} value={id}>{f.label}</option>)}
              </select>
            </label>
            {!live && <div style={{ fontSize: 12.5, color: "#92400e", background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 8, padding: "8px 12px", marginBottom: 10 }}>
              Only you can see this in developer mode. The command below won't work for users until you switch "Allowed for users" on.
            </div>}
            <InstallLine cmd={cmd} onCopy={onCopy} />
            <div style={{ fontSize: 12, color: theme.color.textMuted, margin: "8px 0 12px" }}>
              Writes <code>{fmt.path(skill)}</code> into the current project. Auto-detects Claude Code, Cursor, Copilot and Windsurf in your project.
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" style={btn("primary")} disabled={!rendered} onClick={() => download(fmt.filename(skill), rendered)}>⬇ Download {fmt.filename(skill)}</button>
              <button type="button" style={btn("blue")} onClick={() => document.getElementById("skill-how-to")?.scrollIntoView({ behavior: "smooth" })}>How to Install</button>
              <button type="button" style={btn()} disabled={!full}
                title={dev ? "Edit the file users download" : "Edit your own copy before installing"}
                onClick={() => onEdit(true)}>✎ {dev ? "Edit markdown" : "Edit before install"}</button>
              {canSave && (
                <button type="button" style={btn()} disabled={busy}
                  title={allowWrite ? `Write ${cwd ? `${cwd}/` : ""}${fmt.path(skill)}` : "Start `cqz serve --allow-write` to enable"}
                  onClick={onInstall}>Install in project</button>
              )}
              {canSave && skill.source === "user" && (
                <button type="button" style={{ ...btn(), color: theme.color.danger }} disabled={busy} onClick={onRemove}>Remove</button>
              )}
            </div>

            {canSave && (
              <ProjectPicker dir={installDir} serverCwd={cwd} home={home} relPath={fmt.path(skill)}
                allowWrite={allowWrite} opts={apiOpts} onChange={onInstallDir} />
            )}
          </div>

          <div id="skill-how-to" style={{ ...card, padding: 18, marginBottom: 16 }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 8 }}>How to install</div>
            <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13.5, lineHeight: 1.8, color: theme.color.textSecondary }}>
              <li><strong>Command:</strong> run the command above from your project root.</li>
              <li><strong>Or manually:</strong> download the file and save it as <code>{fmt.path(skill)}</code>.</li>
              <li>Restart or reload your agent so it picks the skill up.</li>
            </ol>
          </div>

          <div style={{ ...card, padding: "18px 22px" }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>About this skill</div>
            {full ? <Markdown source={full.body} /> : raw === false ? (
              <p style={{ fontSize: 13.5, color: theme.color.textMuted }}>
                The full text is not available in this view. Run <code>cqz serve --open</code> to read it here, or install the skill with the command above.
              </p>
            ) : <p style={{ fontSize: 13.5, color: theme.color.textMuted }}>Loading…</p>}
          </div>
        </>
      )}
    </div>
  );
}
