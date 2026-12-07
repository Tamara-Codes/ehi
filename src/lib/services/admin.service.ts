import { z } from "zod";
import { requireAdmin } from "@/lib/auth-guards";
import {
  listWorkers,
  inviteWorker,
  setWorkerStatus,
  deleteWorker,
} from "@/lib/repositories/users.repo";
import { getAllSites, createSite, deleteSite } from "@/lib/repositories/sites.repo";
import {
  listSchedules,
  createSchedule,
  updateSchedule,
  deleteSchedule,
} from "@/lib/repositories/notificationSchedules.repo";
import {
  getSitesPerDay,
  getEntriesForDate,
  getImagesForEntries,
} from "@/lib/repositories/entries.repo";
import { getSignedImageUrl } from "@/lib/storage";

// Postgres error code 23503 = foreign key violation. Deleting a worker or a
// site both have the same shape of problem: if any entries still reference
// them, the delete should fail with a clear reason rather than either a raw
// DB error or (worse) silently cascading and wiping out historical reports
// — so ON DELETE is left as the default RESTRICT everywhere, and this is
// the one place that turns that specific failure into a friendly message.
async function deleteOrExplainFkViolation(action: () => Promise<void>, friendlyMessage: string) {
  try {
    await action();
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "23503") {
      throw new Error(friendlyMessage);
    }
    throw err;
  }
}

export async function getWorkers() {
  await requireAdmin();
  return listWorkers();
}

// Exported for direct unit testing — see admin.service.test.ts.
// .toLowerCase() matters: Google's OAuth email claim is lowercase, and
// admin-entered addresses shouldn't have to match it byte-for-byte or the
// signIn allowlist check in auth.ts (a case-sensitive eq()) silently
// blocks a legitimately-invited worker forever with no error explaining
// why.
export const emailSchema = z
  .string()
  .trim()
  .email()
  .transform((email) => email.toLowerCase());
export const nameSchema = z.string().trim().min(1).max(200);

export async function addWorker(email: string, name: string) {
  await requireAdmin();
  const validEmail = emailSchema.parse(email);
  const validName = nameSchema.parse(name);
  return inviteWorker(validEmail, validName);
}

export async function updateWorkerStatus(userId: number, status: "active" | "inactive") {
  await requireAdmin();
  return setWorkerStatus(userId, status);
}

export async function getSites() {
  await requireAdmin();
  return getAllSites();
}

export async function addSite(name: string) {
  await requireAdmin();
  const validName = nameSchema.parse(name);
  return createSite(validName);
}

export async function removeSite(id: number) {
  await requireAdmin();
  await deleteOrExplainFkViolation(
    () => deleteSite(id),
    "Ovo gradilište ima povezane unose i ne može se obrisati.",
  );
}

export async function removeWorker(userId: number) {
  await requireAdmin();
  await deleteOrExplainFkViolation(
    () => deleteWorker(userId),
    "Ovaj radnik ima povezane unose i ne može se obrisati — umjesto toga ga deaktivirajte.",
  );
}

export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Invalid time (HH:MM)");
export const daysSchema = z.array(z.number().int().min(0).max(6)).min(1, "Pick at least one day");
export const messageSchema = z.string().trim().min(1, "Message is required").max(300);

export async function getSchedules() {
  await requireAdmin();
  return listSchedules();
}

export async function addSchedule(message: string, time: string, days: number[]) {
  await requireAdmin();
  const validMessage = messageSchema.parse(message);
  const validTime = timeSchema.parse(time);
  const validDays = daysSchema.parse(days);
  return createSchedule(validMessage, `${validTime}:00`, validDays);
}

export async function editSchedule(
  id: number,
  message: string,
  time: string,
  days: number[],
) {
  await requireAdmin();
  const validMessage = messageSchema.parse(message);
  const validTime = timeSchema.parse(time);
  const validDays = daysSchema.parse(days);
  return updateSchedule(id, validMessage, `${validTime}:00`, validDays);
}

export async function removeSchedule(id: number) {
  await requireAdmin();
  return deleteSchedule(id);
}

// Pure function, exported for direct unit testing.
export function groupSitesByDate(rows: { entryDate: string; siteName: string }[]) {
  const byDate: Record<string, string[]> = {};
  for (const row of rows) (byDate[row.entryDate] ??= []).push(row.siteName);
  return byDate;
}

// year: 4-digit, month: 1-12. Returns a map of "YYYY-MM-DD" -> names of the
// sites worked on that day, for the labels on the calendar grid.
export async function getSitesForCalendarMonth(year: number, month: number) {
  await requireAdmin();
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

  return groupSitesByDate(await getSitesPerDay(startDate, endDate));
}

export async function getEntriesForDay(date: string) {
  await requireAdmin();
  const entries = await getEntriesForDate(date);

  // One batched query for every entry's images, instead of one query per
  // entry — see getImagesForEntries's comment for why that matters on this
  // driver.
  const allImages = await getImagesForEntries(entries.map((e) => e.id));
  const imagesByEntryId = new Map<number, typeof allImages>();
  for (const image of allImages) {
    const list = imagesByEntryId.get(image.entryId) ?? [];
    list.push(image);
    imagesByEntryId.set(image.entryId, list);
  }

  return Promise.all(
    entries.map(async (entry) => {
      const images = imagesByEntryId.get(entry.id) ?? [];
      const media = await Promise.all(
        images.map(async (img) => ({
          url: await getSignedImageUrl(img.storageKey),
          thumbUrl: img.thumbKey ? await getSignedImageUrl(img.thumbKey) : null,
          kind: img.kind,
        })),
      );
      return { ...entry, media };
    }),
  );
}
