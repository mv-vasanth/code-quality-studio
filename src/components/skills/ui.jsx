import { theme } from "../../shared/theme.js";
import { btn } from "./styles.js";

export function Tag({ children, strong }) {
  return <span style={{ fontSize: 11.5, fontWeight: 600, padding: "2px 10px", borderRadius: 999,
    background: strong ? "#6366f1" : "#f1f5f9", color: strong ? "#fff" : theme.color.text }}>{children}</span>;
}

export function InProgress() {
  return <span style={{ fontSize: 11, fontWeight: 700, color: "#92400e", background: "#fef3c7", border: "1px solid #fde68a",
    borderRadius: 6, padding: "2px 8px", whiteSpace: "nowrap" }}>In progress</span>;
}

export function InstallLine({ cmd, onCopy }) {
  return (
    <div style={{ display: "flex", gap: 8 }}>
      <code style={{ flex: 1, background: "#f1f5f9", borderRadius: 8, padding: "10px 14px", fontSize: 13, fontFamily: theme.fontMono, overflowX: "auto", whiteSpace: "nowrap" }}>&gt;_ {cmd}</code>
      <button type="button" style={btn()} aria-label="Copy install command" onClick={() => onCopy(cmd)}>Copy</button>
    </div>
  );
}

/** An on/off switch. Accessible: role="switch", operable by keyboard. */
export function AllowToggle({ checked, onChange, disabled, label = "Allowed for users" }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={(e) => { e.stopPropagation(); onChange(!checked); }}
      title={checked ? "Users can see and download this. Click to withdraw." : "Hidden from users. Click to allow."}
      style={{ display: "inline-flex", alignItems: "center", gap: 7, border: "none", background: "none", padding: 0,
        cursor: disabled ? "wait" : "pointer", font: "inherit", fontSize: 11.5, fontWeight: 600, color: theme.color.textSecondary }}>
      <span style={{ width: 30, height: 17, borderRadius: 999, position: "relative", flex: "none",
        background: checked ? "#059669" : "#cbd5e1", transition: "background .15s" }}>
        <span style={{ position: "absolute", top: 2, left: checked ? 15 : 2, width: 13, height: 13, borderRadius: "50%", background: "#fff", transition: "left .15s" }} />
      </span>
      {label}
    </button>
  );
}
