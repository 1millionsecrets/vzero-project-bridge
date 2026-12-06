import {
  MAX_CAPSULES,
  emptyReactions,
  isVaultUnlocked,
  REACTION_KEYS,
  type Capsule,
  type Category,
  type Reaction,
  type ReactionCounts,
  type Tier,
} from "./capsules";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

type Row = {
  id: number;
  owner_name: string | null;
  tier: string;
  category: string;
  teaser: string;
  message?: string;
  created_at: string;
  tiktok_url: string | null;
  instagram_url: string | null;
  facebook_url: string | null;
};

const isReaction = (v: string): v is Reaction => (REACTION_KEYS as string[]).includes(v);

function toPublic(
  row: Row,
  unlocked: boolean,
  reactions: ReactionCounts = emptyReactions(),
): Capsule {
  return {
    id: row.id,
    ownerName: row.owner_name?.trim() || "Unknown",
    tier: row.tier as Tier,
    category: row.category as Category,
    tiktokUrl: row.tiktok_url,
    instagramUrl: row.instagram_url,
    facebookUrl: row.facebook_url,
    teaser: row.teaser,
    message: unlocked ? (row.message ?? null) : null,
    createdAt: new Date(row.created_at).toISOString(),
    reactions,
  };
}

async function reactionsFor(capsuleId?: number) {
  const db = await admin();
  const byCapsule = new Map<number, ReactionCounts>();
  const rows: { capsule_id: number; reaction: string; count: number }[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db
      .from("capsule_reactions")
      .select("capsule_id, reaction, count")
      .range(from, from + 999);
    if (capsuleId) q = q.eq("capsule_id", capsuleId);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 1000) break;
  }
  for (const r of rows) {
    if (!isReaction(r.reaction)) continue;
    const c = byCapsule.get(r.capsule_id) ?? emptyReactions();
    c[r.reaction] = r.count;
    byCapsule.set(r.capsule_id, c);
  }
  return byCapsule;
}

export async function listCapsulesServer() {
  const unlocked = isVaultUnlocked();
  const db = await admin();
  const cols = unlocked
    ? "id, owner_name, tier, category, teaser, message, created_at, tiktok_url, instagram_url, facebook_url"
    : "id, owner_name, tier, category, teaser, created_at, tiktok_url, instagram_url, facebook_url";
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("capsules")
      .select(cols)
      .in("tier", ["standard", "vip"])
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...(data as unknown as Row[]));
    if (data.length < 1000) break;
  }
  const reactions = await reactionsFor().catch((e) => {
    console.error("Failed to load capsule reactions", e);
    return new Map<number, ReactionCounts>();
  });
  return {
    capsules: rows.map((r) => toPublic(r, unlocked, reactions.get(r.id))),
    total: rows.length,
    unlocked,
  };
}

export async function sealCapsuleServer(values: {
  ownerName: string;
  tier: Tier;
  category: Category;
  tiktokUrl: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
  teaser: string;
  message: string;
}): Promise<{ capsule: Capsule; error?: undefined } | { error: string; capsule?: undefined }> {
  if (isVaultUnlocked()) return { error: "The vault has opened. Sealing is closed." };
  const db = await admin();
  const { count } = await db.from("capsules").select("id", { count: "exact", head: true });
  if ((count ?? 0) >= MAX_CAPSULES) return { error: "All 1,000,000 orbits are claimed." };
  const { data, error } = await db
    .from("capsules")
    .insert({
      owner_name: values.ownerName,
      tier: values.tier,
      category: values.category,
      teaser: values.teaser,
      message: values.message,
      tiktok_url: values.tiktokUrl,
      instagram_url: values.instagramUrl,
      facebook_url: values.facebookUrl,
    })
    .select(
      "id, owner_name, tier, category, teaser, created_at, tiktok_url, instagram_url, facebook_url",
    )
    .single();
  if (error) {
    console.error(error);
    return { error: "Could not seal your secret" };
  }
  return { capsule: toPublic(data as Row, false) };
}

export async function reactServer(id: number, reaction: Reaction) {
  const db = await admin();
  const { error } = await db.rpc("add_capsule_reaction", { _capsule_id: id, _reaction: reaction });
  if (error) {
    if (error.code === "23503") return { error: "Unknown capsule" } as const;
    throw new Error(error.message);
  }
  const map = await reactionsFor(id);
  return { reactions: map.get(id) ?? emptyReactions() };
}
