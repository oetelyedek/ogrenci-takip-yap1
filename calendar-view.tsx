import { useState } from "react";
import { X } from "lucide-react";
import {
  DAY_HOURS,
  DAYS,
  hourKey,
  iso,
  listStudents,
  range,
  timeOf,
  tl,
  weekdayMon0,
  type Student,
} from "@/lib/model";
import { useTracker } from "@/lib/store";
import { Button, Card, CardTitle, Empty, fieldClass } from "@/components/ui";
import { cn } from "@/lib/cn";

export function CalendarView() {
  const students = useTracker((s) => s.students);
  const off = useTracker((s) => s.off);
  const sel = useTracker((s) => s.sel);
  const shift = useTracker((s) => s.shift);
  const setSel = useTracker((s) => s.setSel);
  const setStatus = useTracker((s) => s.setStatus);
  const clearLesson = useTracker((s) => s.clearLesson);
  const addLesson = useTracker((s) => s.addLesson);
  const setTab = useTracker((s) => s.setTab);
  const [openHour, setOpenHour] = useState<string | null>(null);
  const list = listStudents(students);
  const days = range("month", off);
  const today = iso(new Date());
  const lead = weekdayMon0(iso(days[0]!));
  const title = days[0]!.toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
  const heading = new Date(sel + "T00:00:00").toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    weekday: "long",
  });

  const scheduled = list
    .map(([id, s]) => ({ id, s, t: timeOf(s, sel) }))
    .filter((x): x is { id: string; s: Student; t: string } => x.t !== null)
    .sort((a, b) => a.t.localeCompare(b.t));
  const free = list.filter(([, s]) => timeOf(s, sel) === null);
  const groups = new Map<string, typeof scheduled>();
  for (const item of scheduled) {
    const key = hourKey(item.t);
    const bucket = groups.get(key) ?? [];
    bucket.push(item);
    groups.set(key, bucket);
  }
  const groupKeys = [...groups.keys()].sort();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Button className="w-11 px-0" aria-label="Önceki" onClick={() => { setOpenHour(null); shift(-1); }}>
          ‹
        </Button>
        <div className="flex-1 text-center text-base font-semibold capitalize">{title}</div>
        <Button className="w-11 px-0" aria-label="Sonraki" onClick={() => { setOpenHour(null); shift(1); }}>
          ›
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {DAYS.map((d) => (
          <div key={d} className="pb-1 text-center text-xs font-semibold text-muted">
            {d}
          </div>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={"pad-" + i} />
        ))}
        {days.map((day) => {
          const key = iso(day);
          const count = list.filter(([, s]) => timeOf(s, key) !== null).length;
          const selected = key === sel;
          const isToday = key === today;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={selected}
              aria-label={
                day.toLocaleDateString("tr-TR", { day: "numeric", month: "long" }) +
                (count ? `, ${count} ders` : "")
              }
              onClick={() => {
                setSel(key);
                setOpenHour(null);
              }}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center gap-1 rounded-control border text-sm font-semibold",
                selected
                  ? "border-accent bg-accent text-accent-foreground"
                  : isToday
                    ? "border-accent bg-surface text-foreground"
                    : "border-line bg-surface text-foreground",
              )}
            >
              <span className="text-base leading-none">{day.getDate()}</span>
              <span
                className={cn(
                  "h-4 text-xs font-semibold leading-none tabular-nums",
                  selected ? "text-accent-foreground" : "text-accent",
                )}
              >
                {count > 0 ? count : ""}
              </span>
            </button>
          );
        })}
      </div>

      <h2 className="text-lg font-semibold capitalize">{heading}</h2>

      {list.length === 0 ? (
        <Empty
          title="Henüz öğrenci yok"
          body="Takvime ders yazmak için önce bir öğrenci ekleyin. Günler, saat ve ücret oradan gelir."
          action={
            <Button tone="primary" className="w-full" onClick={() => setTab("students")}>
              Öğrenci ekle
            </Button>
          }
        />
      ) : (
        <>
          {groupKeys.length === 0 ? (
            <p className="text-sm text-muted">Bu gün için ders yok.</p>
          ) : (
            groupKeys.map((hour) => (
              <Card key={hour || "none"}>
                <CardTitle>{hour ? hour + ":00" : "Saatsiz"}</CardTitle>
                <ul className="flex flex-col gap-3">
                  {groups.get(hour)!.map(({ id, s, t }) => (
                    <li key={id} className="flex flex-col gap-2">
                      <div>
                        <div className="font-semibold">{s.name}</div>
                        <div className="text-sm text-muted">
                          {t || "Saat yok"}
                          {s.att[sel] === 1 && s.type === "ders" ? " · " + tl(s.fee) : ""}
                        </div>
                      </div>
                      <div className="grid grid-cols-[1fr_1fr_1fr_2.75rem] gap-1">
                        <Status
                          active={s.att[sel] === 1}
                          tone="ok"
                          onClick={() => setStatus(id, sel, 1)}
                        >
                          Geldi
                        </Status>
                        <Status
                          active={s.att[sel] === 0}
                          tone="miss"
                          onClick={() => setStatus(id, sel, 0)}
                        >
                          Gelmedi
                        </Status>
                        <Status
                          active={s.att[sel] === 2}
                          tone="accent"
                          onClick={() => setStatus(id, sel, 2)}
                        >
                          Anlık
                        </Status>
                        <RemoveLesson onConfirm={() => clearLesson(id, sel)} />
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            ))
          )}

          {free.length > 0 ? (
            <Card>
              <CardTitle>Saate ekle</CardTitle>
              <p className="mb-2 text-sm text-muted">
                Bu günde olmayan öğrenciyi bir saate yazın. İsterseniz her hafta tekrarlansın.
              </p>
              <div className="grid grid-cols-7 gap-1">
                {DAY_HOURS.map((hour) => (
                  <button
                    key={hour}
                    type="button"
                    aria-pressed={openHour === hour}
                    className={cn(
                      "h-11 rounded-control border text-sm font-semibold",
                      openHour === hour
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-line bg-background text-foreground",
                    )}
                    onClick={() => setOpenHour(openHour === hour ? null : hour)}
                  >
                    {hour}
                  </button>
                ))}
              </div>
              {openHour ? (
                <form
                  key={openHour}
                  className="mt-3 flex flex-col gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const data = new FormData(form);
                    const id = String(data.get("student") ?? "");
                    const time = String(data.get("time") ?? "");
                    const weekly = data.get("weekly") === "on";
                    if (!id || !time) return;
                    addLesson(id, sel, time, weekly);
                    setOpenHour(null);
                  }}
                >
                  <select name="student" aria-label="Öğrenci" className={fieldClass} required>
                    {free.map(([id, s]) => (
                      <option key={id} value={id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    name="time"
                    type="time"
                    aria-label="Ders saati"
                    className={fieldClass}
                    defaultValue={openHour + ":00"}
                    required
                  />
                  <label className="flex items-center gap-2 text-sm font-semibold">
                    <input name="weekly" type="checkbox" />
                    Her hafta tekrarla
                  </label>
                  <Button tone="primary" type="submit" className="w-full">
                    Takvime yaz
                  </Button>
                </form>
              ) : null}
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}

function Status({
  active,
  tone,
  children,
  onClick,
}: {
  active: boolean;
  tone: "ok" | "miss" | "accent";
  children: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-11 rounded-control border text-sm font-semibold",
        active && tone === "ok" && "border-transparent bg-ok-soft text-ok",
        active && tone === "miss" && "border-transparent bg-miss-soft text-miss",
        active && tone === "accent" && "border-accent bg-accent text-accent-foreground",
        !active && "border-line bg-background text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function RemoveLesson({ onConfirm }: { onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      aria-label={armed ? "Dersi silmeyi onayla" : "Dersi kaldır"}
      onClick={() => {
        if (!armed) {
          setArmed(true);
          return;
        }
        onConfirm();
      }}
      onBlur={() => setArmed(false)}
      className={cn(
        "flex h-11 items-center justify-center rounded-control border text-sm font-semibold",
        armed
          ? "border-transparent bg-miss-soft text-miss"
          : "border-line bg-background text-foreground",
      )}
    >
      {armed ? "Sil?" : <X className="size-4" aria-hidden="true" />}
    </button>
  );
}
