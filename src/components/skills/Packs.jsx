import { theme } from "../../shared/theme.js";
import { AGENT_FORMATS } from "../../shared/skillFormats.js";
import { card, btn } from "./styles.js";
import { Tag, InProgress, InstallLine, AllowToggle } from "./ui.jsx";
import { canOpen, isLive } from "./skillsModel.js";

const agentFlag = (agent) => (agent === "claude-code" ? "" : ` --agent ${agent}`);

// A pack is "in progress" until the owner allows it. Outside developer mode only
// allowed packs are ever listed (see loadPacks), so `enabled` is false only for the owner.
const packReady = (p) => p.enabled !== false;

/** A pack that is not allowed, or has nothing live in it, shows no command — there is nothing for users to install. */
const PackInstall = ({ pack, agent, onCopy }) => (packReady(pack) && pack.liveItems.length
  ? <InstallLine cmd={`npx @cqzskills/cli add ${pack.slug}${agentFlag(agent)}`} onCopy={onCopy} />
  : <div style={{ fontSize: 12.5, color: theme.color.textMuted }}>{packReady(pack) ? "No skills in this pack are live yet." : "Not allowed for users yet."}</div>);

export function PackGrid({ packs, agent, dev = false, busy = false, onCopy, onOpen, onAllow }) {
  return (
    <>
      <div style={{ fontSize: 22, fontWeight: 800, color: theme.color.text }}>Skill Packs</div>
      <p style={{ fontSize: 14, color: theme.color.textSecondary, margin: "4px 0 16px" }}>
        Curated collections of QA skills. Install an entire testing toolkit with one command.
      </p>
      <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))" }}>
        {packs.map((p) => (
          <div key={p.slug} style={{ ...card, padding: 18, display: "flex", flexDirection: "column", gap: 8,
            background: p.featured && packReady(p) ? "#fffdf0" : "#fff", opacity: packReady(p) ? 1 : 0.85 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {!packReady(p) ? <InProgress />
                : p.featured && <span style={{ fontSize: 11, fontWeight: 700, color: "#047857", background: "#d1fae5", borderRadius: 6, padding: "2px 8px" }}>Featured</span>}
              <span style={{ flex: 1 }} />
              <span style={{ fontSize: 11.5, color: theme.color.textMuted }}>{p.liveItems.length} of {p.items.length} live</span>
            </div>
            <div style={{ fontWeight: 800, fontSize: 16, color: theme.color.text }}>{p.name}</div>
            <div style={{ fontSize: 13, color: theme.color.textSecondary, lineHeight: 1.5 }}>{p.description}</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: theme.color.textMuted, marginTop: 4 }}>{p.items.length} Skills Included</div>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              {p.items.slice(0, 6).map((s) => <Tag key={s.slug}>{s.slug}</Tag>)}
              {p.items.length > 6 && <Tag>+{p.items.length - 6} more</Tag>}
            </div>
            <div style={{ flex: 1 }} />
            {dev && <AllowToggle checked={packReady(p)} disabled={busy} onChange={(v) => onAllow(p.slug, v)} label="Allowed for users (with its skills)" />}
            <PackInstall pack={p} agent={agent} onCopy={onCopy} />
            <button type="button" style={btn("blue")} onClick={() => onOpen(p.slug)}>View skills</button>
          </div>
        ))}
      </div>
    </>
  );
}

export function PackDetail({ pack, agent, onAgent, dev = false, canSave, allowWrite, busy, onBack, onCopy, onOpenSkill, onInstallPack, onAllow }) {
  const locked = pack.items.length - pack.liveItems.length;
  return (
    <div style={{ maxWidth: 900 }}>
      <button type="button" style={{ ...btn(), marginBottom: 14 }} onClick={onBack}>← All packs</button>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ fontSize: 26, fontWeight: 800, color: theme.color.text }}>{pack.name}</div>
        {!packReady(pack) ? <InProgress /> : pack.featured && <Tag>Featured</Tag>}
        {dev && <AllowToggle checked={packReady(pack)} disabled={busy} onChange={(v) => onAllow(pack.slug, v)} label="Allowed for users (with its skills)" />}
      </div>
      <p style={{ fontSize: 15, color: theme.color.textSecondary, lineHeight: 1.6, margin: "6px 0 14px" }}>{pack.description}</p>

      <div style={{ ...card, padding: 18, marginBottom: 16 }}>
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 10 }}>
          Install {pack.liveItems.length} live skill{pack.liveItems.length === 1 ? "" : "s"}
          {locked > 0 && <span style={{ fontWeight: 500, color: theme.color.textMuted }}> · {locked} in progress</span>}
        </div>
        <label style={{ fontSize: 12, color: theme.color.textSecondary, display: "inline-block", marginBottom: 10 }}>Agent{" "}
          <select value={agent} onChange={(e) => onAgent(e.target.value)}
            style={{ fontSize: 12, padding: "5px 8px", borderRadius: 7, border: `1px solid ${theme.color.borderStrong}` }}>
            {Object.entries(AGENT_FORMATS).map(([id, f]) => <option key={id} value={id}>{f.label}</option>)}
          </select>
        </label>
        <PackInstall pack={pack} agent={agent} onCopy={onCopy} />
        {canSave && (dev ? pack.items.length > 0 : pack.liveItems.length > 0) && (
          <div style={{ marginTop: 12 }}>
            <button type="button" style={btn("primary")} disabled={busy}
              title={allowWrite ? `Write every ${dev ? "" : "live "}skill in this pack into the project` : "Start cqz serve with --allow-write to enable"}
              onClick={onInstallPack}>{busy ? "Installing…" : "Install pack in project"}</button>
          </div>
        )}
      </div>

      <div style={{ fontWeight: 700, fontSize: 15, margin: "0 0 10px" }}>{pack.items.length} skills included</div>
      <div style={{ display: "grid", gap: 8 }}>
        {pack.items.map((s) => {
          const live = isLive(s);
          const open = canOpen(s, dev);
          const Row = open ? "button" : "div";
          const interaction = open ? { type: "button", onClick: () => onOpenSkill(s.slug) } : { "aria-disabled": true };
          return (
            <Row key={s.slug} {...interaction}
              style={{ ...card, textAlign: "left", cursor: open ? "pointer" : "not-allowed", opacity: live ? 1 : 0.78,
                padding: "12px 14px", display: "flex", gap: 12, alignItems: "baseline", font: "inherit" }}>
              <span style={{ fontWeight: 700, fontSize: 13.5, color: theme.color.text, flex: "0 0 240px", minWidth: 0 }}>{s.meta.name || s.slug}</span>
              <span style={{ fontSize: 12.5, color: theme.color.textSecondary, lineHeight: 1.5, flex: 1 }}>{s.meta.description}</span>
              {!live && <InProgress />}
            </Row>
          );
        })}
      </div>
    </div>
  );
}
