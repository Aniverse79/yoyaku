"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { useI18n } from "@/lib/i18n";

interface MiniCalendarProps {
  onSelectDate: (formattedLabel: string) => void;
  existingLabels?: string[];
}

export function MiniCalendar({
  onSelectDate,
  existingLabels = [],
}: MiniCalendarProps) {
  const { t } = useI18n();
  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [timeSuffix, setTimeSuffix] = useState("19:00~");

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

  const isAlreadyAdded = (day: number) => {
    const prefix = `${viewMonth + 1}/${day}`;
    return existingLabels.some(
      (line) =>
        line.startsWith(`${prefix}(`) ||
        line.startsWith(`${prefix} `) ||
        line === prefix
    );
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
          {t.calendarHelperTitle}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="cursor-pointer rounded-md p-1 text-slate-500 transition-colors hover:bg-white hover:text-slate-800"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[96px] text-center text-sm font-bold text-slate-700">
            {t.monthFormat(viewYear, viewMonth)}
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            className="cursor-pointer rounded-md p-1 text-slate-500 transition-colors hover:bg-white hover:text-slate-800"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="mb-1 grid grid-cols-7 text-center text-xs font-semibold">
        {t.weekdays.map((wd, idx) => (
          <div
            key={wd}
            className={`py-1 ${
              idx === 0
                ? "text-rose-500"
                : idx === 6
                  ? "text-sky-600"
                  : "text-slate-500"
            }`}
          >
            {wd}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-1">
        {days.map((cell, idx) => {
          if (cell.day === null) {
            return <div key={`empty-${idx}`} className="h-8" />;
          }
          const added = isAlreadyAdded(cell.day);
          const todayFlag = isToday(cell.day);
          return (
            <button
              key={`day-${viewYear}-${viewMonth}-${cell.day}`}
              type="button"
              onClick={() => {
                const formatted = t.formatCandidateDate(
                  viewMonth + 1,
                  cell.day as number,
                  cell.weekday,
                  timeSuffix
                );
                onSelectDate(formatted);
              }}
              className={`flex h-8 cursor-pointer items-center justify-center rounded-lg text-xs font-semibold transition-all active:scale-95 ${
                added
                  ? "bg-[#3fa435] text-white shadow-xs hover:bg-[#338a2a]"
                  : todayFlag
                    ? "border border-[#3fa435] bg-white text-[#2e7d26] hover:bg-[#eef8ec]"
                    : cell.weekday === 0
                      ? "bg-white text-rose-500 hover:bg-rose-50"
                      : cell.weekday === 6
                        ? "bg-white text-sky-600 hover:bg-sky-50"
                        : "bg-white text-slate-700 hover:bg-[#eef8ec] hover:text-[#2e7d26]"
              }`}
            >
              {cell.day}
            </button>
          );
        })}
      </div>

      {/* Time suffix helper */}
      <div className="mt-3.5 border-t border-slate-200/80 pt-3">
        <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <Clock className="h-3.5 w-3.5 text-slate-400" />
          <span>{t.defaultTimeLabel}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {t.timePresets.map((preset) => {
            const active = timeSuffix === preset.value;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => setTimeSuffix(preset.value)}
                className={`cursor-pointer rounded-md border px-2 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-[#3fa435] bg-[#eef8ec] text-[#2e7d26]"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
          <input
            type="text"
            value={timeSuffix}
            onChange={(e) => setTimeSuffix(e.target.value)}
            placeholder={t.customTimePlaceholder}
            className="min-w-[110px] flex-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none focus:border-[#3fa435]"
          />
        </div>
      </div>
    </div>
  );
}
