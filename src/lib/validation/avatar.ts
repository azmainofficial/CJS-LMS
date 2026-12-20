import { z } from "zod";
import { AVATAR_CATALOG } from "@/db/seed-data/avatar-catalog";

export const avatarConfigSchema = z.object({
  skin: z.enum(AVATAR_CATALOG.skins),
  hair: z.enum(AVATAR_CATALOG.hairs),
  outfit: z.enum(AVATAR_CATALOG.outfits),
  accessory: z.enum(AVATAR_CATALOG.accessories).nullable(),
});

export type AvatarConfig = z.infer<typeof avatarConfigSchema>;

/** Default stored in `users.avatar` (keep in sync with the JSONB column default). */
export const DEFAULT_AVATAR: AvatarConfig = {
  skin: "skin-1",
  hair: "hair-1",
  outfit: "outfit-1",
  accessory: null,
};
