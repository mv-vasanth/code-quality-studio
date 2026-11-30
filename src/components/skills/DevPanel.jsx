import { useState } from "react";
import { theme } from "../../shared/theme.js";
import { card, btn } from "./styles.js";

/**
 * The developer-mode prompt and banner.
 *
 * Renders nothing until the gesture reveals it. When it does appear it is a
 * bare, unlabelled field — no "developer", no "PIN", nothing that tells a
 * passer-by there is a mode here worth guessing at. The accessible name is
 * still set for screen readers, which only matters once the field exists.
 */
export default function DevPanel({ dev, wipCount, allowedCount }) {
  const [pin, setPin] = useState("");

  if (dev.unlocked) {
    // Full detail (unfinished/allowed counts) only where a caller has them —
    // e.g. the Skills tab. Elsewhere (the footer) this is just a status chip.
    const hasCounts = typeof wipCount === "number";
    return (
      <div role="status" style={{ ...card, background: "#fffbeb", borderColor: "#fde68a", padding: "10px 14px", marginBottom: hasCounts ? 14 : 0,
        display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ fontWeight: 700, fontSize: 13, color: "#92400e", whiteSpace: "nowrap" }}>Developer mode</span>
        <span style={{ flex: hasCounts ? 1 : "none", minWidth: hasCounts ? 220 : 0, fontSize: 12.5, color: "#92400e" }}>
          {hasCounts
            ? <>You can see unfinished skills — users cannot. {allowedCount} of {wipCount} unfinished are allowed for users; use a skill's switch to change that.</>
            : "You can see unfinished skills — users cannot."}
        </span>
        <button type="button" style={btn()} onClick={dev.lock}>Lock</button>
      </div>
    );
  }
  if (!dev.revealed) return null;

  const submit = (e) => { e.preventDefault(); if (pin) dev.unlock(pin).then(() => setPin("")); };
  return (
    <form onSubmit={submit} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) dev.hide(); }}
      style={{ marginBottom: 14, display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <input id="cqz-dev-pin" type="password" autoFocus autoComplete="off" aria-label="PIN" value={pin}
          onChange={(e) => setPin(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") dev.hide(); }}
          style={{ fontSize: 13, padding: "6px 10px", borderRadius: 7, width: 150,
            border: `1px solid ${dev.error ? theme.color.danger : theme.color.borderStrong}`, background: "#fff" }} />
        <button type="submit" aria-label="Continue" disabled={dev.busy || !pin}
          style={{ ...btn(), padding: "6px 12px", opacity: pin ? 1 : 0.5 }}>{dev.busy ? "…" : "→"}</button>
      </div>
      {dev.error && (
        <>
          <span role="alert" style={{ fontSize: 12.5, color: theme.color.danger }}>{dev.error}</span>
          {/* Only shown after a real failed attempt — not on the bare reveal —
              so this stays unhelpful to someone who stumbled onto the gesture
              without ever knowing a PIN existed. `clear-pin` needs no old PIN:
              running it from a terminal is itself the proof of ownership. */}
          <span style={{ fontSize: 11, color: theme.color.textMuted }}>
            Forgot it? In a terminal: <code>cqz dev clear-pin</code> then <code>cqz dev set-pin</code>.
          </span>
        </>
      )}
    </form>
  );
}
