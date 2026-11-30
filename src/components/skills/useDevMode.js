import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { devStatus, devUnlock, devLock, devAllow, devAllowPack } from "../../services/localServerClient.js";

const KEY = "cqz-dev-session";
const EVENT = "cqz:dev-session-changed";
const read = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
const write = (v) => {
  try { v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch { /* private mode */ }
  // The footer and the Skills tab each hold their own useDevMode() instance;
  // unlocking in one should not need a reload to show up in the other.
  try { window.dispatchEvent(new CustomEvent(EVENT, { detail: v })); } catch { /* no window */ }
};

/**
 * Developer mode, as the browser sees it.
 *
 * The browser never decides anything: it asks the server whether developer
 * mode exists here (`available`), sends the PIN for the server to check, and
 * holds the short-lived session token it gets back. A restarted server forgets
 * every session, so a stale token is detected and dropped.
 *
 * `revealed` is only the hidden gesture (tapping the version label): it shows
 * the PIN prompt. It grants nothing, and it does nothing at all where developer
 * mode is not available — so there is nothing to discover on a normal install.
 * Nothing on the page names the gesture or the mode before it is used: a prompt
 * labelled "Developer PIN" is an invitation to guess one.
 */
export function useDevMode({ token, port }, canSave) {
  const [status, setStatus] = useState({ available: false, unlocked: false });
  const [session, setSession] = useState(read);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  // Pick up a session another instance of this hook just created or cleared.
  useEffect(() => {
    const onChange = (e) => setSession(e.detail ?? read());
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);

  useEffect(() => {
    if (!canSave) return;
    let cancelled = false;
    devStatus({ token, port, devToken: session })
      .then((st) => {
        if (cancelled) return;
        setStatus(st);
        if (session && !st.unlocked) { write(null); setSession(null); }   // server restarted or expired
      })
      .catch(() => { if (!cancelled) setStatus({ available: false, unlocked: false }); });
    return () => { cancelled = true; };
  }, [token, port, canSave, session]);

  const unlocked = Boolean(session) && status.unlocked;
  const devToken = unlocked ? session : null;
  const opts = useMemo(() => ({ token, port, devToken }), [token, port, devToken]);

  /** The hidden gesture: only has an effect where developer mode exists. */
  const reveal = useCallback(() => { if (status.available && !unlocked) setRevealed(true); }, [status.available, unlocked]);

  const unlock = useCallback(async (pin) => {
    setBusy(true); setError(null);
    try {
      const { token: t } = await devUnlock(pin, { token, port });
      write(t); setSession(t); setStatus({ available: true, unlocked: true }); setRevealed(false);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }, [token, port]);

  const lock = useCallback(async () => {
    try { await devLock(opts); } catch { /* the session is dropped either way */ }
    write(null); setSession(null); setStatus((s) => ({ ...s, unlocked: false })); setRevealed(false);
  }, [opts]);

  const allow = useCallback((slug, allowed) => devAllow(slug, allowed, opts), [opts]);
  const allowPack = useCallback((slug, allowed) => devAllowPack(slug, allowed, opts), [opts]);

  return { available: status.available, unlocked, devToken, revealed, error, busy,
    reveal, hide: () => { setRevealed(false); setError(null); }, unlock, lock, allow, allowPack };
}

/**
 * Calls `onTrigger` after `count` taps with no gap longer than `gapMs`.
 * Returns `[tap, progress]` — `progress` is the running count (0 once it
 * fires or times out), so a caller can surface it after a few taps without
 * the gesture needing to say what it is counting toward up front.
 */
export function useTaps(onTrigger, count = 8, gapMs = 2000) {
  const timer = useRef(null);
  const [progress, setProgress] = useState(0);
  const tap = useCallback(() => {
    clearTimeout(timer.current);
    setProgress((prev) => {
      const next = prev + 1;
      if (next >= count) { onTrigger(); return 0; }
      timer.current = setTimeout(() => setProgress(0), gapMs);
      return next;
    });
  }, [onTrigger, count, gapMs]);
  return [tap, progress];
}
