import { describe, it, expect, vi, beforeEach } from "vitest";
import { DrizzleQueryError } from "drizzle-orm/errors";
import { addSite, removeSite, removeWorker } from "./admin.service";
import {
  deleteSite,
  archiveSite,
  createSite,
  findActiveSiteByName,
  restoreSiteByName,
} from "@/lib/repositories/sites.repo";
import { deleteWorker } from "@/lib/repositories/users.repo";

vi.mock("@/lib/auth-guards", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/lib/repositories/sites.repo");
vi.mock("@/lib/repositories/users.repo");

// Shaped like what the app really receives: Drizzle's wrapper around the
// database error.
function databaseError(code: string) {
  return new DrizzleQueryError("delete", [], Object.assign(new Error("db"), { code }));
}

beforeEach(() => vi.resetAllMocks());

describe("removeSite", () => {
  it("deletes a site that has no reports", async () => {
    await removeSite(1);
    expect(deleteSite).toHaveBeenCalledWith(1);
    expect(archiveSite).not.toHaveBeenCalled();
  });

  it("archives a site that has reports", async () => {
    vi.mocked(deleteSite).mockRejectedValue(databaseError("23503"));
    await removeSite(1);
    expect(archiveSite).toHaveBeenCalledWith(1);
  });

  it("passes on any other database error without archiving", async () => {
    vi.mocked(deleteSite).mockRejectedValue(databaseError("08006"));
    await expect(removeSite(1)).rejects.toThrow("Failed query");
    expect(archiveSite).not.toHaveBeenCalled();
  });
});

describe("addSite", () => {
  const site = { id: 1, name: "Odra", archivedAt: null, createdAt: new Date() };

  it("doesn't duplicate a site that is already on the list", async () => {
    vi.mocked(findActiveSiteByName).mockResolvedValue(site);
    await addSite("Odra");
    expect(restoreSiteByName).not.toHaveBeenCalled();
    expect(createSite).not.toHaveBeenCalled();
  });

  it("restores a removed site instead of creating a new one", async () => {
    vi.mocked(restoreSiteByName).mockResolvedValue(site);
    await addSite("Odra");
    expect(createSite).not.toHaveBeenCalled();
  });

  it("creates a site that never existed", async () => {
    await addSite("Odra");
    expect(createSite).toHaveBeenCalledWith("Odra");
  });
});

describe("removeWorker", () => {
  it("explains in Croatian why a worker with reports can't be removed", async () => {
    vi.mocked(deleteWorker).mockRejectedValue(databaseError("23503"));
    await expect(removeWorker(1)).rejects.toThrow("deaktivirajte");
  });

  it("recognises the unwrapped error a failing batch throws", async () => {
    vi.mocked(deleteWorker).mockRejectedValue(Object.assign(new Error("db"), { code: "23503" }));
    await expect(removeWorker(1)).rejects.toThrow("deaktivirajte");
  });
});
