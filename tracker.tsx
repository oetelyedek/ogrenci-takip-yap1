import { useEffect, useState } from "react";
import { BarChart3, CalendarDays, Moon, Sun, Users, Wallet } from "lucide-react";
import { useTracker, type TabId } from "@/lib/store";
import { CalendarView } from "@/components/calendar-view";
import { ReportView } from "@/components/report-view";
import { PayView } from "@/components/pay-view";
import { StudentsView } from "@/components/students-view";
import { cn } from "@/lib/cn";

const TABS: { id: TabId; label: string; icon: typeof CalendarDays }[] = [
  { id: "week", label: "Takvim", icon: CalendarDays },
  { id: "report", label: "Rapor", icon: BarChart3 },
  { id: "pay", label: "Ödeme", icon: Wallet },
  { id: "students", label: "Öğrenciler", icon: Users },
];

export function Tracker() {
  const tab = useTracker((s) => s.tab);
  const setTab = useTracker((s) => s.setTab);
  const theme = useTracker((s) => s.theme);
  const toggleTheme = useTracker((s) => s.toggleTheme);
  const [dark, setDark] = useState(false);
  const today = new Date().toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    weekday: "long",
  });

  useEffect(() => {
    void useTracker.persist.rehydrate();
  }, []);

  useEffect(() => {
    // Telefonda internetsiz açılabilsin diye önbellek kaydı (önizleme çerçevesinde atlanır)
    if (!("serviceWorker" in navigator) || window.self !== window.top) return;
    const secure = location.protocol === "https:" || location.hostname === "localhost";
    if (!secure) return;
    void navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then(() => import("xlsx"))
      .catch(() => {});
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const compute = () => setDark(theme === "dark" || (theme === "system" && mq.matches));
    compute();
    mq.addEventListener("change", compute);
    return () => mq.removeEventListener("change", compute);
  }, [theme]);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="safe-top sticky top-0 z-20 border-b border-line bg-background">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-3 py-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Öğrenci Takip</h1>
            <p className="text-sm capitalize text-muted">{today}</p>
          </div>
          <button
            type="button"
            aria-label={dark ? "Aydınlık tema" : "Karanlık tema"}
            onClick={toggleTheme}
            className="flex size-11 items-center justify-center rounded-control border border-line bg-surface"
          >
            {dark ? <Sun className="size-5" aria-hidden="true" /> : <Moon className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl px-3 pt-3 pb-28">
        <div key={tab} className="view-in">
          {tab === "week" ? <CalendarView /> : null}
          {tab === "report" ? <ReportView /> : null}
          {tab === "pay" ? <PayView /> : null}
          {tab === "students" ? <StudentsView /> : null}
        </div>
      </main>

      <nav
        aria-label="Bölümler"
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-background"
      >
        <div className="mx-auto grid max-w-xl grid-cols-4">
          {TABS.map(({ id, label, icon: Icon }) => {
            const on = tab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={on ? "page" : undefined}
                onClick={() => setTab(id)}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold",
                  on ? "text-accent" : "text-muted",
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
