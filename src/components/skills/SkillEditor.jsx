import { useState } from "react";
import { theme } from "../../shared/theme.js";
import { card, btn } from "./styles.js";
import { parseFrontmatter } from "../../shared/skillFormats.js";

/**
 * Edit a skill's markdown in place.
 *
 * Owner-only, and deliberately the raw file rather than a form: the things
 * that need fixing before release — a name, a stray licence line, a block of
 * someone else's attribution — are spread through the frontmatter and the
 * body, and a form over a fixed set of fields would not reach them.
 *
 * The validity check mirrors the server's (which is the one that counts), so a
 * mistake is caught before a round trip rather than after it.
 */
export default function SkillEditor({ slug, initial, busy, scope = "repo", savedAt, savedPath, onSave, onCancel, onReset }) {
  // Keyed on `initial` by the parent, so a save (which changes `initial`)
  // remounts with the saved text and "unsaved changes" goes quiet by itself —
  // no effect syncing state to props.
  const [text, setText] = useState(initial);
  const { meta } = parseFrontmatter(text);
  const problem = !text.trim() ? "The skill is empty."
    : !meta.name ? "Frontmatter needs a `name:`."
    : !meta.description ? "Frontmatter needs a `description:`."
    : null;
  const dirty = text !== initial;

  return (
    <div style={{ ...card, padding: 16 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 4 }}>
        <strong style={{ fontSize: 14 }}>Editing {slug}.SKILL.md</strong>
        <span style={{ fontSize: 12, color: theme.color.textMuted }}>
          {scope === "repo"
            ? "Saved to the repo file. Users download exactly this."
            : "Your own copy, on this machine. Downloads and installs here use it; nobody else is affected."}
        </span>
        <span style={{ flex: 1 }} />
        {problem && <span role="alert" style={{ fontSize: 12.5, color: theme.color.danger }}>{problem}</span>}
        {scope === "draft" && onReset && (
          <button type="button" style={btn()} disabled={busy} onClick={onReset}>Reset to original</button>
        )}
        <button type="button" style={btn()} onClick={onCancel}>{dirty ? "Discard" : "Close"}</button>
        <button type="button" style={btn("primary")} disabled={busy || !dirty || Boolean(problem)}
          onClick={() => onSave(text)}>{busy ? "Saving…" : dirty ? "Save" : "Saved"}</button>
      </div>

      {/* Saving used to close the editor and flash a toast, which was easy to
          miss. The confirmation now stays put, next to the button that caused it. */}
      <div aria-live="polite" style={{ minHeight: 20, marginBottom: 8, fontSize: 12 }}>
        {dirty ? (
          <span style={{ color: "#b45309" }}>● Unsaved changes</span>
        ) : savedAt ? (
          <span style={{ color: "#047857" }}>
            ✓ Saved at {savedAt}{savedPath ? <> → <code style={{ wordBreak: "break-all" }}>{savedPath}</code></> : null}
          </span>
        ) : null}
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} aria-label={`${slug} markdown`}
        style={{ width: "100%", height: "60vh", boxSizing: "border-box", resize: "vertical",
          fontFamily: theme.fontMono, fontSize: 12.5, lineHeight: 1.55, padding: 12,
          borderRadius: 8, border: `1px solid ${problem ? theme.color.danger : theme.color.borderStrong}` }} />
      <div style={{ marginTop: 6, fontSize: 11.5, color: theme.color.textMuted }}>
        {text.length.toLocaleString()} characters
      </div>
    </div>
  );
}
