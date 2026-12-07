import Link from "next/link";

const WEEKDAY_LABELS = ["P", "U", "S", "Č", "P", "S", "N"];
// A day with more sites than this shows the rest as "+N" — tapping the day
// lists every report anyway.
const MAX_LABELS = 3;

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function MonthCalendar({
  year,
  month,
  selectedDate,
  sitesByDate,
}: {
  year: number;
  month: number; // 1-12
  selectedDate: string;
  sitesByDate: Record<string, string[]>;
}) {
  // Calendar grid math. JS's Date.getDay() returns 0=Sunday..6=Saturday; our
  // grid wants Monday-first columns, so we shift it: 0=Monday..6=Sunday.
  const firstOfMonth = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstWeekday = (firstOfMonth.getDay() + 6) % 7;

  const cells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const prevMonth = new Date(year, month - 2, 1);
  const nextMonth = new Date(year, month, 1);
  const monthLabel = firstOfMonth.toLocaleDateString("hr-HR", {
    month: "long",
    year: "numeric",
  });

  return (
    // Wider than the other cards on a phone: every pixel of column width is
    // another bit of a site name that stays readable.
    <div className="card -mx-4 px-1.5 sm:mx-0 sm:px-4">
      <div className="mb-4 flex items-center justify-between px-2 sm:px-0">
        <Link
          href={`/admin?month=${prevMonth.getFullYear()}-${pad(prevMonth.getMonth() + 1)}&date=${selectedDate}`}
          aria-label="Prethodni mjesec"
          className="rounded-lg px-3 py-1 text-muted hover:bg-background hover:text-foreground"
        >
          ‹
        </Link>
        <h1 className="text-base font-semibold capitalize">{monthLabel}</h1>
        <Link
          href={`/admin?month=${nextMonth.getFullYear()}-${pad(nextMonth.getMonth() + 1)}&date=${selectedDate}`}
          aria-label="Sljedeći mjesec"
          className="rounded-lg px-3 py-1 text-muted hover:bg-background hover:text-foreground"
        >
          ›
        </Link>
      </div>

      <div className="grid grid-cols-7 gap-0.5 text-center">
        {WEEKDAY_LABELS.map((label, i) => (
          <div key={i} className="py-1 text-xs font-medium text-muted">
            {label}
          </div>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <div key={i} />;
          const dateStr = `${year}-${pad(month)}-${pad(day)}`;
          const siteNames = sitesByDate[dateStr] ?? [];
          const isSelected = dateStr === selectedDate;
          return (
            <Link
              key={i}
              href={`/admin?month=${year}-${pad(month)}&date=${dateStr}`}
              aria-current={isSelected ? "date" : undefined}
              // min-w-0 lets a grid column stay 1/7 wide however long the name is.
              className={`flex min-h-16 min-w-0 flex-col items-stretch gap-0.5 rounded-lg border p-0.5 transition-colors ${
                isSelected ? "border-foreground" : "border-transparent hover:bg-background"
              }`}
            >
              <span
                className={`mx-auto flex h-6 min-w-6 items-center justify-center rounded-full text-sm ${
                  isSelected ? "bg-foreground text-white" : ""
                }`}
              >
                {day}
              </span>
              {siteNames.slice(0, MAX_LABELS).map((name) => (
                <span
                  key={name}
                  title={name}
                  className="shrink-0 rounded bg-brand/20 px-0.5 py-px text-[10px] leading-tight font-medium"
                >
                  <span className="line-clamp-2 break-words">{name}</span>
                </span>
              ))}
              {siteNames.length > MAX_LABELS && (
                <span className="text-[10px] leading-tight text-muted">
                  +{siteNames.length - MAX_LABELS}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
