import { theme } from "../../shared/theme.js";

export const card = { background: "#fff", border: `1px solid ${theme.color.border}`, borderRadius: 12 };

export const btn = (variant = "ghost") => ({
  fontSize: 12.5, fontWeight: 600, borderRadius: 8, padding: "8px 14px", cursor: "pointer",
  border: `1px solid ${variant === "ghost" ? theme.color.borderStrong : "transparent"}`,
  background: variant === "primary" ? "#059669" : variant === "blue" ? "#2563eb" : "#fff",
  color: variant === "ghost" ? theme.color.textSecondary : "#fff",
});

export const chip = (on) => ({
  fontSize: 12, fontWeight: 600, padding: "4px 11px", borderRadius: 999, cursor: "pointer",
  border: `1px solid ${on ? "#6366f1" : "transparent"}`,
  background: on ? "#6366f1" : "#f1f5f9", color: on ? "#fff" : theme.color.text,
});
