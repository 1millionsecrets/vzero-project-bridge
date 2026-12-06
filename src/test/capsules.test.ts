import { describe, expect, it } from "vitest";
import { DEMO_CAPSULES, TIERS, capsuleOrbit, capsuleSocials, type Tier } from "@/lib/capsules";
import { sealSchema } from "@/lib/capsules.functions";

function submission(tier: Tier, message = "This message stays sealed until the vault opens.") {
  return {
    ownerName: "Faheem",
    tier,
    category: "secret" as const,
    tiktokUrl: "",
    instagramUrl: "",
    facebookUrl: "",
    teaser: "A secret for 2035",
    message,
  };
}

describe("tier pricing and character limits", () => {
  it("keeps Silver and Gold unchanged and prices COSMIC DIAMOND at $10", () => {
    expect(TIERS.standard).toMatchObject({ price: 3, maxChars: 300 });
    expect(TIERS.vip).toMatchObject({ price: 6, maxChars: 1200 });
    expect(TIERS.cosmic).toMatchObject({
      label: "COSMIC DIAMOND",
      price: 10,
      maxChars: 1600,
    });
  });

  it.each(["standard", "vip", "cosmic"] as Tier[])(
    "%s accepts its exact character limit",
    (tier) => {
      expect(sealSchema.safeParse(submission(tier, "x".repeat(TIERS[tier].maxChars))).success).toBe(
        true,
      );
    },
  );

  it.each(["standard", "vip", "cosmic"] as Tier[])(
    "%s rejects one character over its limit",
    (tier) => {
      expect(
        sealSchema.safeParse(submission(tier, "x".repeat(TIERS[tier].maxChars + 1))).success,
      ).toBe(false);
    },
  );
});

describe("capsule submission rules", () => {
  it("accepts a valid capsule without a no-refund agreement field", () => {
    expect(sealSchema.safeParse(submission("standard")).success).toBe(true);
  });

  it("rejects a submission without an owner name", () => {
    const result = sealSchema.safeParse({ ...submission("standard"), ownerName: "   " });
    expect(result.success).toBe(false);
    expect(result.error?.issues.some((issue) => issue.path.includes("ownerName"))).toBe(true);
  });
});

describe("optional social links", () => {
  it.each(["standard", "vip", "cosmic"] as Tier[])("%s accepts all three links empty", (tier) => {
    const result = sealSchema.safeParse(submission(tier));
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.instagramUrl).toBeNull();
      expect(result.data.tiktokUrl).toBeNull();
      expect(result.data.facebookUrl).toBeNull();
    }
  });

  it("accepts and normalizes Instagram, TikTok, and Facebook together", () => {
    const result = sealSchema.safeParse({
      ...submission("cosmic"),
      instagramUrl: "instagram.com/faheem",
      tiktokUrl: "https://www.tiktok.com/@faheem",
      facebookUrl: "facebook.com/faheem",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.instagramUrl).toBe("https://instagram.com/faheem");
      expect(result.data.tiktokUrl).toBe("https://www.tiktok.com/@faheem");
      expect(result.data.facebookUrl).toBe("https://facebook.com/faheem");
    }
  });

  it("rejects only a malformed link that was actually supplied", () => {
    expect(
      sealSchema.safeParse({ ...submission("standard"), facebookUrl: "https://example.com/faheem" })
        .success,
    ).toBe(false);
  });

  it("returns no icons for empty links and all three icons when supplied", () => {
    const demo = DEMO_CAPSULES[0]!;
    expect(capsuleSocials(demo)).toEqual([]);
    expect(
      capsuleSocials({
        ...demo,
        instagramUrl: "https://instagram.com/faheem",
        tiktokUrl: "https://tiktok.com/@faheem",
        facebookUrl: "https://facebook.com/faheem",
      }).map((social) => social.platform),
    ).toEqual(["tiktok", "instagram", "facebook"]);
  });
});

describe("founder demo capsules", () => {
  it("has Standard, Gold, and COSMIC DIAMOND demos owned by Faheem (Founder)", () => {
    expect(DEMO_CAPSULES.map((capsule) => capsule.tier)).toEqual(["standard", "vip", "cosmic"]);
    expect(DEMO_CAPSULES.every((capsule) => capsule.ownerName === "Faheem (Founder)")).toBe(true);
    expect(DEMO_CAPSULES[1]?.teaser).toBe("An example VIP secret waiting for 2035");
    expect(DEMO_CAPSULES[2]?.teaser).toBe("An example Cosmic Diamond secret waiting for 2035");
  });

  it("places COSMIC DIAMOND higher than Gold and Standard", () => {
    const cosmic = capsuleOrbit(12, "cosmic");
    expect(cosmic.height).toBeGreaterThan(capsuleOrbit(12, "vip").height);
    expect(cosmic.height).toBeGreaterThan(capsuleOrbit(12, "standard").height);
  });
});
