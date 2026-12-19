import { headers } from "next/headers";
import { cache } from "react";
import { auth } from "~/server/auth";

/**
 * Session lookups are cached per request (React cache) so multiple server
 * components/layouts do not repeat the auth query. Soft-deleted accounts have
 * all of their sessions deleted on deletion, so a valid session is sufficient.
 */
export const getSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});

export async function getCurrentUser() {
  const session = await getSession();
  return session?.user ?? null;
}

export async function getUserFromRequest(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  return session?.user ?? null;
}
