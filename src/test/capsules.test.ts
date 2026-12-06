import { describe, expect, it } from "vitest";
import { socialRuleError } from "@/lib/capsules";
import { sealSchema } from "@/lib/capsules.functions";

describe("seal submission rules", () => {
  it("accepts a valid capsule without a no-refund agreement field", () => {
    const result = sealSchema.safeParse({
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

describe("social link rules", () => {
  it("VIP needs both links", () => {
    expect(socialRuleError("vip", "https://tiktok.com/@a", null)).not.toBeNull();
    expect(socialRuleError("vip", "https://tiktok.com/@a", "https://instagram.com/a")).toBeNull();
  });
  it("Standard needs exactly one link", () => {
    expect(socialRuleError("standard", null, null)).not.toBeNull();
    expect(socialRuleError("standard", "https://tiktok.com/@a", "https://instagram.com/a")).not.toBeNull();
    expect(socialRuleError("standard", null, "https://instagram.com/a")).toBeNull();
  });
});
