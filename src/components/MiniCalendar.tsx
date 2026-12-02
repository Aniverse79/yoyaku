"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buildDateKey, buildMonthDayKey } from "@/lib/date-candidates";
import { useI18n } from "@/lib/i18n";

export interface CalendarDateSelection {
  year: number;
  /** 1-12 */
  month: number;
  /** 1-31 */
  day: number;
  /** 0=Sun ... 6=Sat */
  weekday: number;
}

interface MiniCalendarProps {
  onToggleDate: (date: CalendarDateSelection) => void;
  /** Exact "YYYY-MM-DD" keys currently selected */
  selectedDateKeys?: Set<string>;
  /** Fallback "M/D" keys currently selected (e.g. parsed from free text without year) */
  selectedMonthDays?: Set<string>;
}

export function MiniCalendar({
  onToggleDate,
  selectedDateKeys,
  selectedMonthDays,
}: MiniCalendarProps) {
  const { t } = useI18n();
  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const days = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ day: number | null; weekday: number }> = [];
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ day: null, weekday: i });
    }
    for (let d = 1; d <= totalDays; d += 1) {
      cells.push({ day: d, weekday: (startWeekday + d - 1) % 7 });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const isToday = (day: number) =>
    day === today.getDate() &&
    viewMonth === today.getMonth() &&
    viewYear === today.getFullYear();

  const isSelected = (day: number) => {
    const exactKey = buildDateKey(viewYear, viewMonth + 1, day);
    if (selectedDateKeys?.has(exactKey)) return true;
    const mdKey = buildMonthDayKey(viewMonth + 1, day);
    if (selectedMonthDays?.has(mdKey)) return true;
    return false;
  };

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200/70 bg-slate-50/70 p-4">
      <div>
        {/* Month navigation */}
        <div className="mb-3.5 flex items-center justify-between">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-2xs transition-all hover:border-slate-300 hover:text-slate-900 active:scale-95"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <span className="text-sm font-bold tracking-tight text-slate-900 tabular-nums">
            {t.monthFormat(viewYear, viewMonth)}
          </span>

          <button
            type="button"
            onClick={handleNextMonth}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-2xs transition-all hover:border-slate-300 hover:text-slate-900 active:scale-95"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Weekday headers */}
        <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-bold">
          {t.weekdays.map((wd, idx) => (
            <div
              key={wd}
              className={`py-1 ${idx === 0
                  ? "text-rose-500"
                  : idx === 6
                    ? "text-blue-500"
                    : "text-slate-500"
                }`}
            >
              {wd}
            </div>
          ))}
        </div>

        {/* Calendar day grid */}
        <div className="grid grid-cols-7 gap-1.5">
          {days.map((cell, idx) => {
            if (cell.day === null) {
              return <div key={`empty-${idx}`} className="aspect-square" />;
            }

            const selected = isSelected(cell.day);
            const todayFlag = isToday(cell.day);

            return (
              <button
                key={`day-${viewYear}-${viewMonth}-${cell.day}`}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  onToggleDate({
                    year: viewYear,
                    month: viewMonth + 1,
                    day: cell.day as number,
                    weekday: cell.weekday,
                  })
                }
                className={`flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl text-sm tabular-nums transition-all active:scale-95 ${selected
                    ? "bg-green-600 font-bold text-white shadow-md shadow-green-600/25 ring-2 ring-green-200 hover:bg-green-700"
                    : todayFlag
                      ? "border border-green-500/60 bg-white font-bold text-green-700 hover:border-green-500 hover:bg-emerald-50/60"
                      : cell.weekday === 0
                        ? "border border-slate-200/70 bg-white font-semibold text-rose-500 hover:border-green-400 hover:bg-rose-50/40"
                        : cell.weekday === 6
                          ? "border border-slate-200/70 bg-white font-semibold text-blue-500 hover:border-green-400 hover:bg-blue-50/40"
                          : "border border-slate-200/70 bg-white font-semibold text-slate-700 hover:border-green-400 hover:bg-emerald-50/40"
                  }`}
              >
                <span className="leading-none">{cell.day}</span>
                {selected && (
                  <span className="mt-1 h-1 w-1 rounded-full bg-white" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Legend footer */}
      <div className="mt-4 flex items-center justify-between border-t border-slate-200/80 pt-3 text-[11px]">
        <div className="flex items-center gap-3 text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-green-600" />
            <span>{t.calendarLegendSelected}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px] border border-slate-300 bg-white" />
            <span>{t.calendarLegendUnselected}</span>
          </span>
        </div>
        <span className="text-slate-400">{t.calendarTapHint}</span>
      </div>
    </div>
  );
}
