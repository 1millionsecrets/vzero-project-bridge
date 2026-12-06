import { describe, expect, it } from "vitest";
import { COSMIC_EFFECTS } from "@/lib/cosmic-effects";

describe("COSMIC DIAMOND mobile GPU budget", () => {
  it("retains only 40% of the original particle budgets, rounded to whole particles", () => {
    expect(COSMIC_EFFECTS.sparkles).toBe(19);
    expect(COSMIC_EFFECTS.orbitTrail).toBe(5);
    expect(COSMIC_EFFECTS.launchTrail).toBe(14);
    expect(COSMIC_EFFECTS.speedLines).toBe(14);
  });
});
