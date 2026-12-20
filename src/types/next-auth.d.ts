import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      /** Database `users.id` (uuid). Roles are always read fresh via the DAL. */
      id: string;
    } & DefaultSession["user"];
  }
}
