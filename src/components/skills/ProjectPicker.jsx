import { useState } from "react";
import { theme } from "../../shared/theme.js";
import { btn } from "./styles.js";
import { readRecentProjects } from "./recentProjects.js";
import FolderBrowser from "./FolderBrowser.jsx";

/**
 * Which project "Install in project" writes into.
 *
 * A browser cannot open a folder picker that yields a real path, so this is a
 * text field — with the server's own folder as the default and recent choices
 * remembered. The server has the final say on whether a folder is allowed;
 * this only has to make the current target obvious before anything is written.
 */
export default function ProjectPicker({ dir, serverCwd, home, relPath, allowWrite, opts, onChange }) {
  const [editing, setEditing] = useState(false);
  const [browsing, setBrowsing] = useState(false);
  const [draft, setDraft] = useState(dir || serverCwd || "");
  const recent = readRecentProjects().filter((d) => d !== dir);
  const pretty = (p) => (home && p.startsWith(home) ? `~${p.slice(home.length)}` : p);
  const target = dir || serverCwd;

  const commit = (value) => { onChange(value.trim()); setEditing(false); };

  return (
    <div style={{ marginTop: 10, fontSize: 12, color: theme.color.textSecondary, background: theme.color.surfaceSubtle,
      border: `1px solid ${theme.color.border}`, borderRadius: 8, padding: "9px 11px" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
        <strong style={{ color: theme.color.text }}>Project</strong>
        {editing ? (
          <>
            <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") commit(draft); if (e.key === "Escape") setEditing(false); }}
              aria-label="Project folder" placeholder={serverCwd}
              style={{ flex: "1 1 320px", fontSize: 12, fontFamily: theme.fontMono, padding: "5px 8px",
                borderRadius: 6, border: `1px solid ${theme.color.borderStrong}` }} />
            <button type="button" style={{ ...btn("blue"), padding: "5px 11px" }} onClick={() => commit(draft)}>Use this</button>
            <button type="button" style={{ ...btn(), padding: "5px 11px" }} onClick={() => setBrowsing(true)}>Browse…</button>
            <button type="button" style={{ ...btn(), padding: "5px 11px" }} onClick={() => setEditing(false)}>Cancel</button>
          </>
        ) : (
          <>
            <code style={{ flex: 1, minWidth: 180, wordBreak: "break-all", color: theme.color.text }}>{pretty(target)}</code>
            <button type="button" style={{ ...btn(), padding: "4px 10px" }}
              onClick={() => { setDraft(target); setEditing(true); }}>Change</button>
          </>
        )}
      </div>

      {!editing && (
        <div style={{ marginTop: 5, color: theme.color.textMuted, wordBreak: "break-all" }}>
          Writes <code>{relPath}</code> inside it{dir && dir !== serverCwd ? "" : " — the folder cqz serve is running in"}.
          {!allowWrite && " This server was started without --allow-write, so installing is disabled."}
        </div>
      )}

      {editing && browsing && (
        <div style={{ marginTop: 8 }}>
          <FolderBrowser start={draft || serverCwd} opts={opts}
            onPick={(path) => { setDraft(path); setBrowsing(false); }}
            onClose={() => setBrowsing(false)} />
        </div>
      )}

      {!editing && recent.length > 0 && (
        <div style={{ marginTop: 6, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ color: theme.color.textMuted }}>Recent:</span>
          {recent.map((d) => (
            <button key={d} type="button" onClick={() => onChange(d)}
              style={{ fontSize: 11.5, padding: "2px 8px", borderRadius: 999, cursor: "pointer",
                border: `1px solid ${theme.color.border}`, background: "#fff", color: theme.color.textSecondary }}>{pretty(d)}</button>
          ))}
        </div>
      )}
    </div>
  );
}
