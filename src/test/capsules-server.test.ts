import { beforeEach, describe, expect, it, vi } from "vitest";

const { capsuleQuery, reactionsQuery } = vi.hoisted(() => ({
  capsuleQuery: {
    select: vi.fn(),
    in: vi.fn(),
    order: vi.fn(),
    range: vi.fn(),
  },
  reactionsQuery: { select: vi.fn(), range: vi.fn() },
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => (table === "capsules" ? capsuleQuery : reactionsQuery),
  },
}));

import { listCapsulesServer } from "@/lib/capsules.server";

describe("public capsule tier filtering", () => {
  beforeEach(() => {
    capsuleQuery.select.mockReturnValue(capsuleQuery);
    capsuleQuery.in.mockReturnValue(capsuleQuery);
    capsuleQuery.order.mockReturnValue(capsuleQuery);
    capsuleQuery.range.mockResolvedValue({ data: [], error: null });
    reactionsQuery.select.mockReturnValue(reactionsQuery);
    reactionsQuery.range.mockResolvedValue({ data: [], error: null });
  });

  it("reads only Standard and Gold capsules so removed tiers never reach the galaxy", async () => {
    await listCapsulesServer();
    expect(capsuleQuery.in).toHaveBeenCalledWith("tier", ["standard", "vip"]);
  });
});
