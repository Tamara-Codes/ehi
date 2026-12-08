import { db } from "@/lib/db/client";
import { sites } from "@/lib/db/schema";
import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";

// The sites still in use — removed (archived) ones are left out.
export async function getActiveSites() {
  return db.select().from(sites).where(isNull(sites.archivedAt)).orderBy(sites.name);
}

export async function archiveSite(id: number) {
  await db.update(sites).set({ archivedAt: new Date() }).where(eq(sites.id, id));
}

function sameName(name: string) {
  return sql`lower(${sites.name}) = lower(${name})`;
}

export async function findActiveSiteByName(name: string) {
  const [row] = await db
    .select()
    .from(sites)
    .where(and(isNull(sites.archivedAt), sameName(name)))
    .limit(1);
  return row;
}

// Brings back a removed site of the same name, so adding it again doesn't
// split its history across two rows. Names aren't unique, so this picks just
// the most recently removed one. Returns undefined if there is none.
export async function restoreSiteByName(name: string) {
  const [archived] = await db
    .select({ id: sites.id })
    .from(sites)
    .where(and(isNotNull(sites.archivedAt), sameName(name)))
    .orderBy(desc(sites.archivedAt))
    .limit(1);
  if (!archived) return undefined;

  const [row] = await db
    .update(sites)
    .set({ archivedAt: null })
    .where(eq(sites.id, archived.id))
    .returning();
  return row;
}

export async function createSite(name: string) {
  const [row] = await db.insert(sites).values({ name }).returning();
  return row;
}

export async function deleteSite(id: number) {
  await db.delete(sites).where(eq(sites.id, id));
}
