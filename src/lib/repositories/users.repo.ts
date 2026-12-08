import { db } from "@/lib/db/client";
import { users, pushSubscriptions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function listWorkers() {
  return db.select().from(users).where(eq(users.role, "worker")).orderBy(users.name);
}

export async function inviteWorker(email: string, name: string) {
  const [row] = await db
    .insert(users)
    .values({ email, name, role: "worker", status: "invited" })
    .onConflictDoNothing()
    .returning();
  return row;
}

export async function setWorkerStatus(userId: number, status: "active" | "inactive") {
  await db.update(users).set({ status }).where(eq(users.id, userId));
}

// Notification subscriptions go with the worker — on their own they'd block the
// delete. batch() is one transaction, so if the worker has entries and the
// delete fails, the subscriptions are kept too.
export async function deleteWorker(userId: number) {
  await db.batch([
    db.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, userId)),
    db.delete(users).where(eq(users.id, userId)),
  ]);
}
