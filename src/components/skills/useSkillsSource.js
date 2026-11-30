import { useState, useEffect, useMemo, useCallback } from "react";
import { recall, listServerSkills, getServerSkill, listServerPacks } from "../../services/localServerClient.js";
import catalog from "../../generated/skillsCatalog.json";
import packsCatalog from "../../generated/packsCatalog.json";
import { canOpen } from "./skillsModel.js";

// What ships in the app is a small index (metadata only, built from Skills/ by
// scripts/build-skills-catalog.mjs). A skill's full text is loaded when it is
// opened: from `cqz serve` when connected, otherwise from a lazy chunk. The
// chunks only exist in a normal web build — in a single-file report they do
// not, and the detail page says so rather than showing an empty skill.
const BUNDLED = catalog.map((c) => ({ ...c, source: "bundled" }));
const rawLoaders = import.meta.glob("../../../Skills/*.SKILL.md", { query: "?raw", import: "default" });
const bundledLoader = (slug) => rawLoaders[`../../../Skills/${slug}.SKILL.md`];

/**
 * Where the skills come from, and the text of the one being read.
 *
 * Connected to `cqz serve`: the server's list (bundled plus the user's own
 * library) and its /skills/<slug> for bodies. Otherwise: the bundled catalogue.
 * An older server without /skills falls back to the bundled catalogue too.
 *
 * `bodies[slug]` is the raw text, `false` when it could not be loaded, and
 * undefined while loading. Locked (in-progress) skills are never fetched.
 */
export function useSkillsSource(serverConn, openSlug, devToken = null) {
  const server = recall() ?? serverConn;
  const token = server?.token;
  const port = server?.port;
  const opts = useMemo(() => ({ token, port, devToken }), [token, port, devToken]);

  const [remote, setRemote] = useState(null);
  const [remotePacks, setRemotePacks] = useState(null);
  const [version, setVersion] = useState(0);
  const [bodies, setBodies] = useState({});

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    // Skills and packs come from the same session, so they always agree on what is visible.
    listServerSkills({ token, port, devToken })
      .then((list) => { if (!cancelled) setRemote(list); })
      .catch(() => { if (!cancelled) setRemote(null); });
    listServerPacks({ token, port, devToken })
      .then((list) => { if (!cancelled) setRemotePacks(list); })
      .catch(() => { if (!cancelled) setRemotePacks(null); });
    return () => { cancelled = true; };
  }, [token, port, devToken, version]);

  const canSave = Boolean(token) && remote !== null;
  const skills = canSave ? remote : BUNDLED;
  const packs = canSave && remotePacks ? remotePacks : packsCatalog;

  useEffect(() => {
    const target = skills.find((s) => s.slug === openSlug);
    if (!target || !canOpen(target, Boolean(devToken)) || bodies[openSlug] !== undefined) return;
    let cancelled = false;
    const loader = bundledLoader(openSlug);
    const load = canSave
      ? getServerSkill(openSlug, opts).then((r) => r.raw)
      : loader ? loader() : Promise.reject(new Error("not bundled"));
    load
      .then((raw) => { if (!cancelled) setBodies((b) => ({ ...b, [openSlug]: raw })); })
      .catch(() => { if (!cancelled) setBodies((b) => ({ ...b, [openSlug]: false })); });
    return () => { cancelled = true; };
  }, [openSlug, skills, canSave, opts, devToken, bodies]);

  /** Re-read the list and forget cached bodies (after the library changed). */
  const refresh = useCallback(() => { setBodies({}); setVersion((n) => n + 1); }, []);

  return { server, opts, skills, packs, canSave, bodies, refresh };
}
