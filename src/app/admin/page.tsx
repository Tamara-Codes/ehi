import { requireAdmin } from "@/lib/auth-guards";
import { getSitesForCalendarMonth, getEntriesForDay } from "@/lib/services/admin.service";
import { ImageGallery } from "@/components/ImageGallery";
import { MonthCalendar } from "@/components/MonthCalendar";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export default async function AdminEntriesPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; date?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;

  const now = new Date();
  const [year, month] = params.month
    ? params.month.split("-").map(Number)
    : [now.getFullYear(), now.getMonth() + 1];

  const selectedDate =
    params.date ?? `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  const [sitesByDate, entries] = await Promise.all([
    getSitesForCalendarMonth(year, month),
    getEntriesForDay(selectedDate),
  ]);

  const dayLabel = new Date(selectedDate).toLocaleDateString("hr-HR", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  });

  return (
    <div className="flex flex-col gap-6">
      <MonthCalendar
        year={year}
        month={month}
        selectedDate={selectedDate}
        sitesByDate={sitesByDate}
      />

      <div>
        <h2 className="mb-3 text-sm font-semibold text-muted uppercase">
          {dayLabel} · {entries.length} {entries.length === 1 ? "unos" : "unosa"}
        </h2>

        {entries.length === 0 && (
          <p className="text-sm text-muted">Nema unosa za odabrani dan.</p>
        )}

        <div className="flex flex-col gap-4">
          {entries.map((entry) => (
            <div key={entry.id} className="card">
              <div className="flex items-center justify-between text-sm text-muted">
                <span className="font-medium text-foreground">
                  {entry.workerName} <span className="font-normal text-muted">· {entry.siteName}</span>
                </span>
              </div>
              <p className="mt-2 text-sm">{entry.description}</p>

              <div className="mt-3">
                {entry.materialOnSite ? (
                  <Tag label="Materijal na gradilištu" />
                ) : (
                  <NoteLine label="Nedostaje materijal" note={entry.materialMissingNote} tone="warn" />
                )}
              </div>

              {(entry.hasExtraPaidWork || entry.hasProblems || entry.needsOrder) && (
                <div className="mt-3 flex flex-col gap-2">
                  {entry.hasExtraPaidWork && (
                    <NoteLine label="Dodatni radovi za naplatu" note={entry.extraPaidWorkNote} />
                  )}
                  {entry.hasProblems && (
                    <NoteLine label="Problemi ili zastoji" note={entry.problemsNote} tone="warn" />
                  )}
                  {entry.needsOrder && (
                    <NoteLine label="Treba naručiti" note={entry.orderNote} tone="warn" />
                  )}
                </div>
              )}

              {entry.media.length > 0 && <ImageGallery media={entry.media} />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Tag({ label, tone = "default" }: { label: string; tone?: "default" | "warn" }) {
  return <span className={tone === "warn" ? "tag-warn" : "tag"}>{label}</span>;
}

function NoteLine({
  label,
  note,
  tone = "default",
}: {
  label: string;
  note: string | null;
  tone?: "default" | "warn";
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Tag label={label} tone={tone} />
      {note && <span className="text-sm text-foreground">{note}</span>}
    </div>
  );
}
