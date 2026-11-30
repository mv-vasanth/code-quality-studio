/**
 * Who may use what.
 *
 * Three tiers, ordered. A holder of a tier gets everything at that level and
 * below, so `pro` includes every skill and every pack.
 *
 *   free    a few starter skills, no packs
 *   skills  every individual skill
 *   pro     everything, including packs
 *
 * Packs sit at `pro` by default because a curated set is the thing worth
 * paying more for; an individual skill defaults to `skills`. Either can be
 * moved by hand — a pack can be made free, a single skill can be made pro.
 */
export const TIERS = ["free", "skills", "pro"];

export const TIER_LABEL = { free: "Free", skills: "Skills", pro: "Pro" };

export const DEFAULT_SKILL_TIER = "skills";
export const DEFAULT_PACK_TIER = "pro";

/** A tier name we recognise, or the given fallback. */
export const normaliseTier = (value, fallback = DEFAULT_SKILL_TIER) =>
  (TIERS.includes(value) ? value : fallback);

/** Does `held` cover `required`? */
export const covers = (held, required) =>
  TIERS.indexOf(normaliseTier(held, "free")) >= TIERS.indexOf(normaliseTier(required, "free"));

/** What a locked item should say. */
export const upgradeMessage = (required) =>
  required === "pro"
    ? "Included with Pro, which covers every skill and pack."
    : "Included with the Skills tier, which covers every individual skill.";
