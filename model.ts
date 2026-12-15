export const DAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"] as const;

export type AttStatus = 0 | 1 | 2;
export type FeeType = "ders" | "aylik";
export type Period = "week" | "month";

export type Payment = { t: number; d: string; n: number };

export type Student = {
  name: string;
  time: string;
  type: FeeType;
  fee: number;
  days: number[];
  att: Record<string, AttStatus>;
  times: Record<string, string>;
  ex: Record<string, string | null>;
  pay: Payment[];
};

export function iso(d: Date): string {
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

export function tl(n: number): string {
  return n.toLocaleString("tr-TR") + " ₺";
}

export function dayLabel(d: Date): string {
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}

export function weekdayMon0(key: string): number {
  return (new Date(key + "T00:00:00").getDay() + 6) % 7;
}

export function normalize(raw: Partial<Student> | undefined): Student {
  const days = Array.isArray(raw?.days)
    ? raw.days.filter((d): d is number => typeof d === "number" && d >= 0 && d <= 6)
    : [];
  const pay = Array.isArray(raw?.pay)
    ? raw.pay.filter(
        (p): p is Payment =>
          !!p && typeof p.t === "number" && typeof p.d === "string" && typeof p.n === "number",
      )
    : [];
  return {
    name: typeof raw?.name === "string" ? raw.name : "",
    time: typeof raw?.time === "string" ? raw.time : "",
    type: raw?.type === "aylik" ? "aylik" : "ders",
    fee: typeof raw?.fee === "number" && Number.isFinite(raw.fee) ? raw.fee : 0,
    days,
    att: raw?.att && typeof raw.att === "object" ? { ...raw.att } : {},
    times: raw?.times && typeof raw.times === "object" ? { ...raw.times } : {},
    ex: raw?.ex && typeof raw.ex === "object" ? { ...raw.ex } : {},
    pay,
  };
}

export function listStudents(students: Record<string, Student>): [string, Student][] {
  return Object.entries(students)
    .map(([id, s]) => [id, normalize(s)] as [string, Student])
    .sort((a, b) => a[1].name.localeCompare(b[1].name, "tr"));
}

export function range(mode: Period, off: number, now = new Date()): Date[] {
  let start: Date;
  let len: number;
  if (mode === "week") {
    start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - ((now.getDay() + 6) % 7) + off * 7,
    );
    len = 7;
  } else {
    start = new Date(now.getFullYear(), now.getMonth() + off, 1);
    len = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  }
  return Array.from(
    { length: len },
    (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
  );
}

export function periodTitle(days: Date[], mode: Period): string {
  if (mode === "week") return dayLabel(days[0]!) + " – " + dayLabel(days[6]!);
  return days[0]!.toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
}

export function timeOf(s: Student, key: string): string | null {
  if (Object.prototype.hasOwnProperty.call(s.ex, key)) return s.ex[key] ?? null;
  const w = weekdayMon0(key);
  if (s.days.includes(w)) return s.times[String(w)] ?? s.time ?? "";
  if (Object.prototype.hasOwnProperty.call(s.att, key)) return s.time || "";
  return null;
}

export function calc(s: Student, days: Date[], mode: Period) {
  const came = days.filter((x) => {
    const v = s.att[iso(x)];
    return v === 1 || v === 2;
  });
  const miss = days.filter((x) => s.att[iso(x)] === 0);
  const fee =
    s.type === "ders"
      ? came.filter((x) => s.att[iso(x)] === 1).length * s.fee
      : mode === "month"
        ? s.fee
        : null;
  return { came, miss, fee };
}

export function paid(s: Student): number {
  return s.pay.reduce((t, p) => t + p.n, 0);
}

export function due(id: string, s: Student, now = new Date()): number {
  if (s.type === "ders") {
    return Object.values(s.att).filter((v) => v === 1).length * s.fee;
  }
  const created = iso(new Date(Number(id.slice(1))));
  const first = [created, ...Object.keys(s.att)].sort()[0] ?? created;
  const months =
    (now.getFullYear() - Number(first.slice(0, 4))) * 12 +
    now.getMonth() +
    2 -
    Number(first.slice(5, 7));
  return Math.max(1, months) * s.fee;
}

export function nowFee(s: Student, mode: Period, now = new Date()): number | null {
  return calc(s, range(mode, 0, now), mode).fee;
}

export function hourKey(time: string): string {
  return time.slice(0, 2);
}

export const DAY_HOURS = Array.from({ length: 14 }, (_, i) => String(i + 8).padStart(2, "0"));

export function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr");
}

/** Aynı adlı öğrenci kayıtlarını tek öğrencide birleştirir (en eski kayıt esas alınır). */
export function mergeDuplicates(students: Record<string, Student>): Record<string, Student> {
  const ids = Object.keys(students).sort();
  const primaryOf = new Map<string, string>();
  const out: Record<string, Student> = {};
  let changed = false;
  for (const id of ids) {
    const s = normalize(students[id]);
    const key = nameKey(s.name);
    const pid = key ? primaryOf.get(key) : undefined;
    if (!pid) {
      if (key) primaryOf.set(key, id);
      out[id] = s;
      continue;
    }
    changed = true;
    const p = out[pid]!;
    const days = [...p.days];
    const times = { ...p.times };
    for (const w of s.days) {
      if (!days.includes(w)) {
        days.push(w);
        times[String(w)] = s.times[String(w)] ?? s.time;
      }
    }
    const att = { ...p.att };
    const ex = { ...p.ex };
    for (const [date, v] of Object.entries(s.att)) {
      if (!(date in att)) att[date] = v;
      if (!(date in ex)) ex[date] = timeOf(s, date);
    }
    for (const [date, v] of Object.entries(s.ex)) {
      if (!(date in ex)) ex[date] = v;
    }
    out[pid] = {
      ...p,
      days: days.sort((a, b) => a - b),
      times,
      att,
      ex,
      pay: [...p.pay, ...s.pay],
    };
  }
  return changed ? out : students;
}
