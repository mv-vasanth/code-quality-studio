import { theme } from "../../shared/theme.js";
import { pretty } from "./skillsModel.js";

/**
 * The current selection, above the results.
 *
 * The sidebar can be scrolled past, so what is filtering the grid has to be
 * visible next to the grid — and removable there, one at a time, which is how
 * people undo a filter they regret.
 */
export default function ActiveFilters({ facets, filters, onToggle, onClear }) {
  const chosen = facets.flatMap((f) => [...(filters[f.key] ?? [])].map((t) => ({ key: f.key, title: f.title, tag: t })));
  if (!chosen.length) return null;
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
      {chosen.map(({ key, title, tag }) => (
        <button key={`${key}:${tag}`} type="button" onClick={() => onToggle(key, tag)}
          aria-label={`Remove filter ${title}: ${pretty(tag)}`}
          style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600,
            padding: "4px 8px 4px 10px", borderRadius: 999, cursor: "pointer",
            border: "1px solid #c7d2fe", background: "#eef2ff", color: "#3730a3" }}>
          <span style={{ opacity: 0.7, fontWeight: 500 }}>{title}:</span>{pretty(tag)}
          <span aria-hidden="true" style={{ fontSize: 14, lineHeight: 1, opacity: 0.6 }}>×</span>
        </button>
      ))}
      <button type="button" onClick={onClear}
        style={{ border: "none", background: "none", color: theme.color.primary, fontSize: 12, fontWeight: 600, cursor: "pointer", padding: "4px 2px" }}>
        Clear all
      </button>
    </div>
  );
}
