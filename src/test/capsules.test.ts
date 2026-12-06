import { describe, expect, it } from "vitest";
import { socialRuleError } from "@/lib/capsules";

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
