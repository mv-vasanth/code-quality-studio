import { theme } from "../../shared/theme.js";
import { card } from "./styles.js";
import { Tag, InProgress, AllowToggle } from "./ui.jsx";
import { accent, canOpen, isFeatured, isLive, pretty, tagsOf } from "./skillsModel.js";

/**
 * One skill in the grid. Outside developer mode only usable skills ever reach
 * here. In developer mode an unfinished skill appears too — openable, marked
 * "In progress", with a switch that lets users see it.
 */
export default function SkillCard({ skill: s, dev = false, busy = false, onOpen, onAllow }) {
  const live = isLive(s);
  const open = canOpen(s, dev);
  const Wrapper = open ? "button" : "div";
  const interaction = open
    ? { type: "button", onClick: () => onOpen(s.slug) }
    : { "aria-disabled": true, title: "In progress — not available yet" };
  return (
    <Wrapper {...interaction}
      style={{ ...card, textAlign: "left", cursor: open ? "pointer" : "not-allowed", opacity: live ? 1 : 0.78,
        padding: "16px 16px 14px", borderLeft: `4px solid ${accent(s.slug)}`,
        background: live && isFeatured(s) ? "#fffdf0" : "#fff", display: "flex", flexDirection: "column", gap: 6, font: "inherit" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <span style={{ fontWeight: 700, fontSize: 15, color: theme.color.text, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.meta.name || s.slug}</span>
        {s.source === "user" && <Tag>Yours</Tag>}
        {!live && <InProgress />}
      </div>
      {/* No byline shown in the app: neither curator nor author. Attribution
          stays only in the file itself — `author:`, `license:` and the notice
          at the end of the body — which is where the licence terms attach. */}
      <div style={{ fontSize: 13, color: theme.color.textSecondary, lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{s.meta.description}</div>
      <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 4 }}>
        {tagsOf(s).slice(0, 5).map((t) => <Tag key={t}>{pretty(t)}</Tag>)}
      </div>
      {dev && s.stage === "wip" && (
        <div style={{ marginTop: 2 }}><AllowToggle checked={s.enabled === true} disabled={busy} onChange={(v) => onAllow(s.slug, v)} /></div>
      )}
      {live && isFeatured(s) && (
        <span style={{ alignSelf: "flex-end", fontSize: 11.5, fontWeight: 700, color: "#047857", background: "#d1fae5", borderRadius: 6, padding: "2px 9px" }}>Featured</span>
      )}
    </Wrapper>
  );
}
