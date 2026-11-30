import { useState, useEffect, useCallback } from "react";
import { theme } from "../../shared/theme.js";
import { card, btn } from "./styles.js";
import { listInstallFolders } from "../../services/localServerClient.js";

/**
 * Click-through folder picker for choosing an install target.
 *
 * A web page cannot get a real filesystem path out of a native folder picker
 * — the File System Access API hands back an opaque handle, not a path Node
 * can write to — so instead the *server* lists directories (it already has
 * real filesystem access) and this lets the user click through them. It
 * reuses the same home-directory and forbidden-folder rules that installing
 * applies, so nothing offered here can later be rejected.
 */
export default function FolderBrowser({ start, opts, onPick, onClose }) {
  const [data, setData] = useState(null);     // { dir, parent, home, entries }
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback((target) => {
    setLoading(true);
    setError(null);
    listInstallFolders(target, opts)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [opts]);

  // The initial load, unlike `load()` called from a click, must not set
  // `loading` synchronously inside the effect body — it is already `true`
  // from useState's initial value, so only the async outcome needs setting.
  useEffect(() => {
    let cancelled = false;
    listInstallFolders(start, opts)
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e) => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on mount; `load` is what navigates afterward
  }, []);

  const crumbs = data ? crumbTrail(data.dir, data.home) : [];

  return (
    <div style={{ ...card, padding: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap", marginBottom: 8, fontSize: 12.5 }}>
        {crumbs.map((c, i) => (
          <span key={c.path} style={{ display: "flex", alignItems: "center", gap: 2 }}>
            {i > 0 && <span style={{ color: theme.color.textMuted }}>/</span>}
            <button type="button" onClick={() => load(c.path)}
              style={{ border: "none", background: "none", padding: "2px 4px", cursor: "pointer",
                color: i === crumbs.length - 1 ? theme.color.text : theme.color.primary,
                fontWeight: i === crumbs.length - 1 ? 700 : 500 }}>{c.label}</button>
          </span>
        ))}
      </div>

      {error && <div role="alert" style={{ fontSize: 12.5, color: theme.color.danger, marginBottom: 8 }}>{error}</div>}

      {loading ? (
        <div style={{ fontSize: 12.5, color: theme.color.textMuted, padding: "8px 2px" }}>Loading…</div>
      ) : (
        <div style={{ maxHeight: 220, overflowY: "auto", border: `1px solid ${theme.color.border}`, borderRadius: 7, marginBottom: 10 }}>
          {data?.parent && (
            <button type="button" onClick={() => load(data.parent)} style={rowStyle}>⬆ ..</button>
          )}
          {data?.entries.length ? data.entries.map((e) => (
            <button key={e.path} type="button" onClick={() => load(e.path)} style={rowStyle}>📁 {e.name}</button>
          )) : !data?.parent && (
            <div style={{ padding: "10px 12px", fontSize: 12, color: theme.color.textMuted }}>No subfolders here.</div>
          )}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button type="button" style={btn()} onClick={onClose}>Cancel</button>
        <button type="button" style={btn("primary")} disabled={!data} onClick={() => onPick(data.dir)}>Select this folder</button>
      </div>
    </div>
  );
}

const rowStyle = {
  display: "block", width: "100%", textAlign: "left", padding: "7px 12px", fontSize: 12.5,
  border: "none", borderBottom: `1px solid ${theme.color.border}`, background: "#fff", cursor: "pointer",
};

/** Breadcrumbs from home (`~`) down to `real`. Falls back to a single crumb if `real` is outside home. */
function crumbTrail(real, home) {
  if (!real) return [];
  if (real === home) return [{ label: "~", path: home }];
  if (!real.startsWith(`${home}/`)) return [{ label: real, path: real }];
  const parts = real.slice(home.length + 1).split("/");
  const crumbs = [{ label: "~", path: home }];
  let acc = home;
  for (const part of parts) {
    acc = `${acc}/${part}`;
    crumbs.push({ label: part, path: acc });
  }
  return crumbs;
}
