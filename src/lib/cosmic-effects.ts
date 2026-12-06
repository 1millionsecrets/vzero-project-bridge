// COSMIC DIAMOND-only GPU budget; other tiers retain their original effects.
export const COSMIC_EFFECTS = {
  glow: 0.4,
  scale: 2.4,
  sparkles: Math.round(48 * 0.4),
  orbitTrail: Math.round(12 * 0.4),
  launchTrail: Math.round(34 * 0.4),
  speedLines: Math.round(36 * 0.4),
} as const;
