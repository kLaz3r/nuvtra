import { eq } from "drizzle-orm";
import { db } from "~/server/db";
import { users } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

export async function getAdminFromRequest(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return null;
  const row = await db.query.users.findFirst({
    where: eq(users.id, user.id),
    columns: { role: true, deletedAt: true },
  });
  if (!row || row.deletedAt || row.role !== "admin") return null;
  return user;
}
