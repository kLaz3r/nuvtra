import { eq, sql } from "drizzle-orm";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { env } from "~/env";
import { resolveCountryCode } from "~/lib/countries";
import { handleToEmail } from "~/lib/user";
import { isAllowedMediaUrl } from "~/lib/validation";
import { db } from "~/server/db";
import {
  accounts,
  sessions,
  users,
  verifications,
} from "~/server/db/schema";

const baseURL =
  env.BETTER_AUTH_URL ??
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000");

export const auth = betterAuth({
  baseURL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: users,
      session: sessions,
      account: accounts,
      verification: verifications,
    },
  }),
  emailAndPassword: {
    enabled: true,
  },
  // Rate limiting for auth is handled in the route handler with a shared,
  // database-backed limiter (per-handle and per-IP buckets).
  rateLimit: {
    enabled: false,
  },
  user: {
    additionalFields: {
      username: {
        type: "string",
        required: true,
        input: true,
      },
      bio: {
        type: "string",
        required: false,
        input: true,
      },
      avatar: {
        type: "string",
        required: false,
        input: true,
      },
      location: {
        type: "string",
        required: false,
        input: true,
      },
      role: {
        type: "string",
        required: false,
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const handle =
            typeof user.username === "string"
              ? user.username.trim().toLowerCase()
              : "";
          if (!/^[a-z0-9_.]{3,50}$/.test(handle)) {
            throw new APIError("BAD_REQUEST", {
              message:
                "Handle-ul trebuie să aibă 3-50 caractere (litere, cifre, underscore sau punct).",
            });
          }
          const existing = await db.query.users.findFirst({
            where: sql`lower(${users.username}) = ${handle}`,
            columns: { id: true },
          });
          if (existing) {
            throw new APIError("BAD_REQUEST", {
              message: "Acest handle este deja folosit.",
            });
          }
          const rawName = typeof user.name === "string" ? user.name.trim() : "";
          const displayName = rawName.slice(0, 80) || handle;
          const bio =
            typeof user.bio === "string" ? user.bio.trim().slice(0, 500) : "";
          const rawLocation =
            typeof user.location === "string" ? user.location.trim() : "";
          const location = rawLocation
            ? resolveCountryCode(rawLocation).slice(0, 256)
            : null;
          const avatar =
            typeof user.avatar === "string" && isAllowedMediaUrl(user.avatar)
              ? user.avatar
              : null;
          return {
            data: {
              ...user,
              email: handleToEmail(handle),
              username: handle,
              name: displayName,
              bio: bio.length > 0 ? bio : null,
              location,
              avatar,
            },
          };
        },
      },
      update: {
        before: async (user) => {
          if ("username" in user && user.username !== undefined) {
            throw new APIError("FORBIDDEN", {
              message: "Handle-ul nu poate fi schimbat.",
            });
          }
          if ("email" in user && user.email !== undefined) {
            throw new APIError("FORBIDDEN", {
              message: "Emailul nu poate fi schimbat.",
            });
          }
          if ("name" in user && user.name !== undefined) {
            throw new APIError("FORBIDDEN", {
              message: "Numele afișat se schimbă din pagina de setări.",
            });
          }
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const user = await db.query.users.findFirst({
            where: eq(users.id, session.userId),
            columns: { deletedAt: true },
          });
          if (user?.deletedAt) {
            throw new APIError("FORBIDDEN", {
              message: "This account has been deleted",
            });
          }
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
export type AuthUser = Session["user"];
