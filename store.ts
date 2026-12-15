import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  iso,
  mergeDuplicates,
  normalize,
  timeOf,
  weekdayMon0,
  type AttStatus,
  type FeeType,
  type Period,
  type Student,
} from "@/lib/model";

export type TabId = "week" | "report" | "pay" | "students";
export type ThemeChoice = "system" | "light" | "dark";

type StudentInput = {
  id?: string;
  name: string;
  time: string;
  type: FeeType;
  fee: number;
  days: number[];
};

type TrackerState = {
  students: Record<string, Student>;
  tab: TabId;
  mode: Period;
  off: number;
  sel: string;
  editing: string | null;
  theme: ThemeChoice;
  setTab: (tab: TabId) => void;
  setMode: (mode: Period) => void;
  setSel: (sel: string) => void;
  shift: (delta: number) => void;
  toggleTheme: () => void;
  setStatus: (id: string, date: string, status: AttStatus) => void;
  clearLesson: (id: string, date: string) => void;
  addLesson: (id: string, date: string, time: string, weekly: boolean) => void;
  saveStudent: (input: StudentInput) => void;
  removeStudent: (id: string) => void;
  startEdit: (id: string) => void;
  cancelEdit: () => void;
  addPayment: (id: string, amount: number, date: string) => void;
  removePayment: (id: string, stamp: number) => void;
};

const memoryStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

function patchStudent(
  students: Record<string, Student>,
  id: string,
  recipe: (s: Student) => Student,
): Record<string, Student> | null {
  const current = students[id];
  if (!current) return null;
  return { ...students, [id]: recipe(normalize(current)) };
}

export const useTracker = create<TrackerState>()(
  persist(
    (set, get) => ({
      students: {},
      tab: "week",
      mode: "week",
      off: 0,
      sel: iso(new Date()),
      editing: null,
      theme: "system",
      setTab: (tab) =>
        set({
          tab,
          off: 0,
          editing: null,
          sel: iso(new Date()),
        }),
      setMode: (mode) => set({ mode, off: 0 }),
      setSel: (sel) => set({ sel }),
      shift: (delta) => {
        const off = get().off + delta;
        if (get().tab === "week") {
          const month = new Date();
          const anchor =
            off === 0
              ? iso(new Date())
              : iso(new Date(month.getFullYear(), month.getMonth() + off, 1));
          set({ off, sel: anchor });
        } else {
          set({ off });
        }
      },
      toggleTheme: () => {
        const theme = get().theme;
        const systemDark =
          typeof window !== "undefined" &&
          window.matchMedia("(prefers-color-scheme: dark)").matches;
        const effective = theme === "system" ? (systemDark ? "dark" : "light") : theme;
        set({ theme: effective === "dark" ? "light" : "dark" });
      },
      setStatus: (id, date, status) => {
        const next = patchStudent(get().students, id, (s) => {
          const att = { ...s.att };
          if (att[date] === status) {
            delete att[date];
            return { ...s, att };
          }
          const pinned = timeOf(s, date) ?? s.time ?? "";
          return { ...s, att: { ...att, [date]: status }, ex: { ...s.ex, [date]: pinned } };
        });
        if (next) set({ students: next });
      },
      clearLesson: (id, date) => {
        const next = patchStudent(get().students, id, (s) => {
          const att = { ...s.att };
          delete att[date];
          return { ...s, att, ex: { ...s.ex, [date]: null } };
        });
        if (next) set({ students: next });
      },
      addLesson: (id, date, time, weekly) => {
        const next = patchStudent(get().students, id, (s) => {
          if (weekly) {
            const w = weekdayMon0(date);
            const days = s.days.includes(w) ? s.days : [...s.days, w].sort((a, b) => a - b);
            const ex = { ...s.ex };
            delete ex[date];
            return { ...s, days, times: { ...s.times, [String(w)]: time }, ex };
          }
          return { ...s, ex: { ...s.ex, [date]: time } };
        });
        if (next) set({ students: next });
      },
      saveStudent: (input) => {
        const id = input.id ?? "s" + Date.now();
        const prev = get().students[id] ? normalize(get().students[id]) : null;
        const keepTimes = prev !== null && prev.time === input.time;
        const student: Student = {
          name: input.name.trim(),
          time: input.time,
          type: input.type,
          fee: input.fee,
          days: [...input.days].sort((a, b) => a - b),
          att: prev?.att ?? {},
          times: keepTimes ? { ...prev.times } : {},
          ex: prev?.ex ?? {},
          pay: prev?.pay ?? [],
        };
        set({
          students: mergeDuplicates({ ...get().students, [id]: student }),
          editing: null,
        });
      },
      removeStudent: (id) => {
        const students = { ...get().students };
        delete students[id];
        set({ students, editing: get().editing === id ? null : get().editing });
      },
      startEdit: (id) => set({ editing: id }),
      cancelEdit: () => set({ editing: null }),
      addPayment: (id, amount, date) => {
        const next = patchStudent(get().students, id, (s) => ({
          ...s,
          pay: [...s.pay, { t: Date.now(), d: date, n: amount }],
        }));
        if (next) set({ students: next });
      },
      removePayment: (id, stamp) => {
        const next = patchStudent(get().students, id, (s) => ({
          ...s,
          pay: s.pay.filter((p) => p.t !== stamp),
        }));
        if (next) set({ students: next });
      },
    }),
    {
      name: "ogrenci-takip",
      storage: createJSONStorage(() =>
        typeof window === "undefined" ? memoryStorage : localStorage,
      ),
      partialize: (s) => ({ students: s.students, theme: s.theme }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<TrackerState>;
        return { ...current, ...p, students: mergeDuplicates(p.students ?? current.students) };
      },
      skipHydration: true,
    },
  ),
);
