import { db } from "@/lib/db/client";
import { entries, entryImages, users, sites } from "@/lib/db/schema";
import { and, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";

// A repository only knows how to read/write rows — no auth checks, no
// business rules. That logic lives one layer up, in the service.
export type NewEntry = typeof entries.$inferInsert;

export async function insertEntry(data: NewEntry) {
  const [row] = await db.insert(entries).values(data).returning();
  return row;
}

export async function insertEntryImages(
  entryId: number,
  media: { storageKey: string; kind: "image" | "video" }[],
) {
  if (media.length === 0) return [];
  return db
    .insert(entryImages)
    .values(media.map((m) => ({ entryId, storageKey: m.storageKey, kind: m.kind })))
    .returning();
}

// For the calendar grid: which sites had at least one entry on each date
// within a month — one row per date and site, however many workers reported
// from it, in the order the first report for that site came in.
export async function getSitesPerDay(startDate: string, endDate: string) {
  return db
    .select({ entryDate: entries.entryDate, siteName: sites.name })
    .from(entries)
    .innerJoin(sites, eq(entries.siteId, sites.id))
    .where(and(gte(entries.entryDate, startDate), lte(entries.entryDate, endDate)))
    .groupBy(entries.entryDate, sites.id, sites.name)
    .orderBy(entries.entryDate, sql`min(${entries.createdAt})`);
}

// For the day-detail panel below the calendar: full entries for one
// specific date, worker/site names attached.
export async function getEntriesForDate(date: string) {
  return db
    .select({
      id: entries.id,
      entryDate: entries.entryDate,
      description: entries.description,
      materialOnSite: entries.materialOnSite,
      materialMissingNote: entries.materialMissingNote,
      hasExtraPaidWork: entries.hasExtraPaidWork,
      extraPaidWorkNote: entries.extraPaidWorkNote,
      hasProblems: entries.hasProblems,
      problemsNote: entries.problemsNote,
      needsOrder: entries.needsOrder,
      orderNote: entries.orderNote,
      createdAt: entries.createdAt,
      workerName: users.name,
      siteName: sites.name,
    })
    .from(entries)
    .innerJoin(users, eq(entries.userId, users.id))
    .innerJoin(sites, eq(entries.siteId, sites.id))
    .where(eq(entries.entryDate, date))
    .orderBy(desc(entries.createdAt));
}

// One round-trip for every entry's media on a given day, instead of one
// query per entry — matters because the neon-http driver makes every query
// its own HTTP request (no pooling), so an admin dashboard showing a day
// with many entries would otherwise fire off that many concurrent requests
// just to fetch photos/videos.
export async function getImagesForEntries(entryIds: number[]) {
  if (entryIds.length === 0) return [];
  return db.select().from(entryImages).where(inArray(entryImages.entryId, entryIds));
}
