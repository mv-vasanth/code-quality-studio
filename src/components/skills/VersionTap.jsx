import { recall } from "../../services/localServerClient.js";
import { useDevMode, useTaps } from "./useDevMode.js";
import DevPanel from "./DevPanel.jsx";

/**
 * The hidden developer-mode entry point: tap the version label a number of
 * times to reveal a bare PIN field. Nothing names the gesture or the mode
 * before it fires — a label like "Developer PIN" would just tell a reader
 * there is something here worth guessing at.
 *
 * A small running count appears once a few taps have happened, so a real
 * attempt gets feedback without the very first tap giving anything away. It
 * resets on a pause, and counts toward however many `useTaps` wants — this
 * component does not need to know that number either.
 *
 * Self-contained: it reads the server connection itself, so it can be dropped
 * into the global footer and into the Skills tab without either one wiring
 * dev-mode state through props. Both instances share one session (see
 * useDevMode's cross-tab event), so unlocking from either place unlocks both.
 *
 * Once unlocked, the full "Developer mode" card (counts, Lock button) is
 * only worth its space where there is something to explain — the Skills tab
 * already shows one. A second copy permanently hanging off the footer, on
 * every screen, forever, is just clutter; `showBannerWhenUnlocked={false}`
 * (the default here) collapses it to a small dot instead.
 */
export default function VersionTap({ style, showCountFrom = 4, align = "right", showBannerWhenUnlocked = false }) {
  const conn = recall();
  const dev = useDevMode({ token: conn?.token, port: conn?.port }, Boolean(conn?.token));
  const [tap, progress] = useTaps(dev.reveal);
  const entering = dev.revealed && !dev.unlocked;

  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      <span onClick={tap} style={{ cursor: "default", userSelect: "none", ...style }}>
        v{conn?.version ?? "dev"}
        {progress >= showCountFrom && (
          <span aria-hidden="true" style={{ marginLeft: 4, opacity: 0.55 }}>· {progress}</span>
        )}
        {dev.unlocked && !showBannerWhenUnlocked && (
          <button type="button" onClick={(e) => { e.stopPropagation(); dev.lock(); }}
            title="Developer mode is on — click to lock" aria-label="Lock developer mode"
            style={{ display: "inline-block", marginLeft: 6, width: 7, height: 7, borderRadius: "50%",
              background: "#f59e0b", border: "none", padding: 0, cursor: "pointer", verticalAlign: "middle" }} />
        )}
      </span>
      {(entering || (dev.unlocked && showBannerWhenUnlocked)) && (
        <div style={{ position: "absolute", bottom: "100%", [align]: 0, zIndex: 50, marginBottom: 6, minWidth: 180 }}>
          <DevPanel dev={dev} />
        </div>
      )}
    </span>
  );
}
