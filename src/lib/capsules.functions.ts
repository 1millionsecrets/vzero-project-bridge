import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  OWNER_NAME_MAX,
  PLATFORMS,
  REACTION_KEYS,
  SOCIAL_URL_MAX,
  TEASER_MAX,
  TIERS,
  normalizeSocialUrl,
  type Platform,
} from "./capsules";
import { listCapsulesServer, reactServer, sealCapsuleServer } from "./capsules.server";

export const listCapsules = createServerFn({ method: "GET" }).handler(() => listCapsulesServer());

function socialField(platform: Platform) {
  return z
    .string()
    .max(SOCIAL_URL_MAX)
    .default("")
    .transform((value, ctx) => {
      if (!value.trim()) return null;
      const url = normalizeSocialUrl(platform, value);
      if (!url) {
        ctx.addIssue({
          code: "custom",
          message: `Enter a valid ${PLATFORMS[platform].label} profile link`,
        });
        return z.NEVER;
      }
      return url;
    });
}

export const sealSchema = z
  .object({
    ownerName: z.string().trim().min(1, "Capsule owner name is required").max(OWNER_NAME_MAX),
    tier: z.enum(["standard", "vip", "cosmic"]),
    category: z.enum(["confession", "prediction", "secret", "letter"]),
    tiktokUrl: socialField("tiktok"),
    instagramUrl: socialField("instagram"),
    facebookUrl: socialField("facebook"),
    teaser: z.string().trim().min(1, "Teaser title is required").max(TEASER_MAX),
    message: z.string().trim().min(1, "Secret message is required"),
  })
  .refine((data) => data.message.length <= TIERS[data.tier].maxChars, {
    message: "Secret message is too long for this tier",
    path: ["message"],
  });

export type SealInput = z.input<typeof sealSchema>;

export const sealCapsule = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => d as SealInput)
  .handler(async ({ data }) => {
    const parsed = sealSchema.safeParse(data);
    if (!parsed.success)
      return { error: parsed.error.issues[0]?.message ?? "Invalid input" } as const;
    return sealCapsuleServer(parsed.data);
  });

export const reactToCapsule = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ id: z.number().int().min(1), reaction: z.enum(REACTION_KEYS) }).parse(d),
  )
  .handler(({ data }) => reactServer(data.id, data.reaction));
