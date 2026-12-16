import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { auth } from "~/server/auth";
import { db } from "~/server/db";
import { users } from "~/server/db/schema";

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;
  const user = await db.query.users.findFirst({
    where: eq(users.id, session.user.id),
    columns: { deletedAt: true },
  });
  if (!user || user.deletedAt) return null;
  return session.user;
}

export async function getUserFromRequest(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return null;
  const user = await db.query.users.findFirst({
    where: eq(users.id, session.user.id),
    columns: { deletedAt: true },
  });
  if (!user || user.deletedAt) return null;
  return session.user;
}
