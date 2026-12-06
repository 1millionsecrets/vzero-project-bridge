import { describe, expect, it } from "vitest";
import { socialRuleError } from "@/lib/capsules";
import { sealSchema } from "@/lib/capsules.functions";

describe("seal submission rules", () => {
  it("accepts a valid capsule without a no-refund agreement field", () => {
    const result = sealSchema.safeParse({
      ownerName: "Faheem",
      tier: "standard",
      category: "secret",
      tiktokUrl: "https://www.tiktok.com/@faheem",
      instagramUrl: "",
      teaser: "A secret for 2035",
      message: "This message stays sealed until the vault opens.",
    });

    expect(result.success).toBe(true);
  });
});

describe("capsule owner rule", () => {
  it("rejects a submission without an owner name", () => {
    const result = sealSchema.safeParse({
      ownerName: "   ",
      tier: "standard",
      category: "secret",
      tiktokUrl: "https://www.tiktok.com/@faheem",
      instagramUrl: "",
      teaser: "A secret for 2035",
      message: "This message stays sealed until the vault opens.",
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues.some((issue) => issue.path.includes("ownerName"))).toBe(true);
  });
});

describe("social link rules", () => {
  it("Standard accepts one selected platform link and no second link", () => {
    const result = sealSchema.safeParse({
      ownerName: "Faheem",
      tier: "standard",
      category: "secret",
      tiktokUrl: "https://www.tiktok.com/@faheem",
      instagramUrl: "",
      teaser: "One link only",
      message: "Sealed",
    });

    expect(result.success).toBe(true);
  });
  it("VIP accepts both social links", () => {
    const result = sealSchema.safeParse({
      ownerName: "Faheem",
      tier: "vip",
      category: "secret",
      tiktokUrl: "https://www.tiktok.com/@faheem",
      instagramUrl: "https://www.instagram.com/faheem",
      teaser: "Two VIP links",
      message: "Sealed",
    });

    expect(result.success).toBe(true);
  });
  it("VIP needs both links", () => {
    expect(socialRuleError("vip", "https://tiktok.com/@a", null)).not.toBeNull();
    expect(socialRuleError("vip", "https://tiktok.com/@a", "https://instagram.com/a")).toBeNull();
  });
  it("Standard needs exactly one link", () => {
    expect(socialRuleError("standard", null, null)).not.toBeNull();
    expect(
      socialRuleError("standard", "https://tiktok.com/@a", "https://instagram.com/a"),
    ).not.toBeNull();
    expect(socialRuleError("standard", null, "https://instagram.com/a")).toBeNull();
  });
});
