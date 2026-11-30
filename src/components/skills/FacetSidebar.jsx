import { theme } from "../../shared/theme.js";
import { btn } from "./styles.js";
import { FACET_PREVIEW, FACET_SEARCH_MIN, pretty } from "./skillsModel.js";

/**
 * The filter column.
 *
 * Design notes, because the obvious version reads wrong:
 *
 *  - Options are rows, not chips. A count belongs in its own right-aligned
 *    column; inline ("E2E 115") it looks like part of the name, and ragged
 *    chip wrapping makes the numbers impossible to compare down the list.
 *  - Counts are faceted: each one is how many skills you would see if you
 *    added that option, given everything else already chosen. So they change
 *    as you filter, and a column can sum to more than the total — skills carry
 *    several tags. That surprises people, so the header says it outright.
 *  - Options that would return nothing stay visible but disabled. Removing
 *    them makes the list jump around as you click.
 *  - Each group reports its own active count, so the state is readable while
 *    the groups below are scrolled out of view.
 *
 * Presentational: it is handed the computed facets and the selection, and
 * reports changes — it decides nothing about what matches.
 */
export default function FacetSidebar({ facets, filters, expanded, facetQuery, activeCount, total,
  onToggle, onExpand, onFacetQuery, onClear }) {
  return (
    <aside aria-label="Filters" style={{ flex: "0 0 244px", minWidth: 210, position: "sticky", top: 8,
      maxHeight: "calc(100vh - 150px)", overflowY: "auto", paddingRight: 4 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 2 }}>
        <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: theme.color.text }}>Filters</h3>
        <span style={{ flex: 1 }} />
        {activeCount > 0 && (
          <button type="button" onClick={onClear}
            style={{ ...btn(), padding: "3px 9px", fontSize: 11.5 }}>Clear {activeCount}</button>
        )}
      </div>
      <p style={{ margin: "0 0 14px", fontSize: 11, lineHeight: 1.45, color: theme.color.textMuted }}>
        Counts show how many of the {total} skills you would see. A skill can have several tags, so they add up to more than {total}.
      </p>

      {facets.map((f) => {
        const selected = filters[f.key] ?? new Set();
        const open = Boolean(expanded[f.key]);
        const fq = (facetQuery[f.key] ?? "").trim().toLowerCase();
        const found = fq ? f.options.filter(([t]) => pretty(t).toLowerCase().includes(fq)) : f.options;
        // Collapsed: the top few by count, plus anything already selected.
        const shown = open || fq ? found : found.filter(([t], i) => i < FACET_PREVIEW || selected.has(t));
        const hiddenCount = found.length - shown.length;
        return (
          <section key={f.key} aria-label={f.title} style={{ marginBottom: 20 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 6 }}>
              <h4 style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase", color: theme.color.textSecondary }}>{f.title}</h4>
              {selected.size > 0 && (
                <span style={{ fontSize: 10.5, fontWeight: 700, color: "#fff", background: "#6366f1", borderRadius: 999, padding: "1px 7px" }}>{selected.size}</span>
              )}
            </div>

            {f.options.length > FACET_SEARCH_MIN && (
              <input type="search" placeholder={`Find ${f.title.toLowerCase()}…`} value={facetQuery[f.key] ?? ""} aria-label={`Find ${f.title}`}
                onChange={(e) => onFacetQuery(f.key, e.target.value)}
                style={{ width: "100%", boxSizing: "border-box", fontSize: 12, padding: "5px 9px", marginBottom: 6,
                  borderRadius: 7, border: `1px solid ${theme.color.border}`, background: theme.color.surfaceSubtle }} />
            )}

            <div role="group">
              {shown.map(([t, n]) => {
                const on = selected.has(t);
                const dead = n === 0 && !on;
                return (
                  <label key={t} title={dead ? "No skills left with this filter" : undefined}
                    style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 6px", borderRadius: 6,
                      cursor: dead ? "default" : "pointer", opacity: dead ? 0.45 : 1,
                      background: on ? "#eef2ff" : "transparent" }}>
                    <input type="checkbox" checked={on} disabled={dead} onChange={() => onToggle(f.key, t)}
                      style={{ accentColor: "#6366f1", width: 14, height: 14, flex: "none", cursor: dead ? "default" : "pointer", margin: 0 }} />
                    <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, fontWeight: on ? 700 : 500,
                      color: on ? "#3730a3" : theme.color.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pretty(t)}</span>
                    <span style={{ fontSize: 11.5, fontVariantNumeric: "tabular-nums", color: theme.color.textMuted }}>{n}</span>
                  </label>
                );
              })}
              {fq && !shown.length && <div style={{ fontSize: 12, color: theme.color.textMuted, padding: "4px 6px" }}>No match</div>}
            </div>

            {!fq && (hiddenCount > 0 || open) && (
              <button type="button" onClick={() => onExpand(f.key, !open)}
                style={{ marginTop: 4, marginLeft: 6, border: "none", background: "none", color: theme.color.primary, fontSize: 11.5, fontWeight: 600, cursor: "pointer", padding: 0 }}>
                {open ? "Show fewer" : `Show ${hiddenCount} more`}
              </button>
            )}
          </section>
        );
      })}
    </aside>
  );
}
