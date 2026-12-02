"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Plus,
  RefreshCw,
  Save,
  X,
} from "lucide-react";
import {
  MiniCalendar,
  type CalendarDateSelection,
} from "@/components/MiniCalendar";
import {
  resolveTimeForWeekday,
  TimePresetPanel,
  type TimePresetConfig,
} from "@/components/TimePresetPanel";
import {
  buildDateKey,
  buildMonthDayKey,
  createCandidateId,
  createStructuredCandidate,
  formatCandidateLabel,
  getWeekdayBadgeClass,
  getWeekdayLabel,
  parseCandidateLine,
  sortCandidates,
  type CandidateDateItem,
} from "@/lib/date-candidates";
import { useI18n } from "@/lib/i18n";
import { recordRecentEvent } from "@/lib/recent-events";
import type { EventDetail } from "@/lib/types";

export function EditEventView({ initialEvent }: { initialEvent: EventDetail }) {
  const { locale, t } = useI18n();
  const router = useRouter();

  const [title, setTitle] = useState(initialEvent.title);
  const [memo, setMemo] = useState(initialEvent.memo);
  const [candidates, setCandidates] = useState<CandidateDateItem[]>(() =>
    initialEvent.dates.map((d) => {
      const parsed = parseCandidateLine(d.label, {
        dbId: d.id,
        id: `existing-${d.id}`,
      });
      return (
        parsed ?? {
          id: `existing-${d.id}`,
          dbId: d.id,
          rawLabel: d.label,
          time: "",
        }
      );
    })
  );
  const [timePresetConfig, setTimePresetConfig] = useState<TimePresetConfig>({
    autoByWeekday: false,
    fixedIndex: 0,
    weekdayIndex: 0,
    weekendIndex: 0,
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const presetSets = useMemo(
    () => ({
      fixed: t.timePresets,
      weekday: t.weekdayTimePresets,
      weekend: t.weekendTimePresets,
    }),
    [t.timePresets, t.weekdayTimePresets, t.weekendTimePresets]
  );

  const activePreset =
    t.timePresets[timePresetConfig.fixedIndex] ?? t.timePresets[0];
  const activeWeekdayPreset =
    t.weekdayTimePresets[timePresetConfig.weekdayIndex] ??
    t.weekdayTimePresets[0];
  const activeWeekendPreset =
    t.weekendTimePresets[timePresetConfig.weekendIndex] ??
    t.weekendTimePresets[0];

  const { selectedDateKeys, selectedMonthDays } = useMemo(() => {
    const exact = new Set<string>();
    const md = new Set<string>();
    for (const item of candidates) {
      if (item.dateKey) exact.add(item.dateKey);
      if (item.month !== undefined && item.day !== undefined) {
        md.add(buildMonthDayKey(item.month, item.day));
      }
    }
    return { selectedDateKeys: exact, selectedMonthDays: md };
  }, [candidates]);

  const handleAddBlankDate = () => {
    setCandidates((prev) => [
      ...prev,
      {
        id: createCandidateId("manual"),
        rawLabel: "",
        time: activePreset.value,
      },
    ]);
  };

  const handleToggleCalendarDate = (sel: CalendarDateSelection) => {
    const targetDateKey = buildDateKey(sel.year, sel.month, sel.day);
    const alreadySelected = candidates.some(
      (item) =>
        item.dateKey === targetDateKey ||
        (item.month === sel.month && item.day === sel.day)
    );

    if (alreadySelected) {
      setCandidates((prev) =>
        prev.filter(
          (item) =>
            item.dateKey !== targetDateKey &&
            !(item.month === sel.month && item.day === sel.day)
        )
      );
    } else {
      const resolvedTime = resolveTimeForWeekday(
        sel.weekday,
        timePresetConfig,
        presetSets
      );
      const nextItem = createStructuredCandidate({
        year: sel.year,
        month: sel.month,
        day: sel.day,
        time: resolvedTime,
      });
      setCandidates((prev) => sortCandidates([...prev, nextItem]));
    }
    setError(null);
  };

  const handleRemoveDate = (id: string) => {
    setCandidates((prev) => prev.filter((item) => item.id !== id));
  };

  const handleTimeChange = (id: string, time: string) => {
    setCandidates((prev) =>
      prev.map((item) => (item.id === id ? { ...item, time } : item))
    );
  };

  const handleRawLabelChange = (id: string, rawLabel: string) => {
    setCandidates((prev) =>
      prev.map((item) => (item.id === id ? { ...item, rawLabel } : item))
    );
  };

  const handleApplyTimeToAll = () => {
    setCandidates((prev) =>
      prev.map((item) => ({
        ...item,
        time: resolveTimeForWeekday(item.weekday, timePresetConfig, presetSets),
      }))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanedTitle = title.trim();
    const cleanedDates = candidates
      .map((item) => ({
        id: item.dbId,
        label: formatCandidateLabel(item, locale).trim(),
      }))
      .filter((d) => d.label.length > 0);

    if (!cleanedTitle) {
      setError(t.validationTitleRequired);
      return;
    }
    if (cleanedDates.length === 0) {
      setError(t.validationDatesRequired);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/events/${initialEvent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: cleanedTitle,
          memo: memo.trim(),
          dates: cleanedDates,
        }),
      });
      const data = (await res.json()) as {
        event?: EventDetail;
        error?: string;
      };
      if (!res.ok || !data.event) {
        setError(data.error || t.genericError);
        setSaving(false);
        return;
      }

      recordRecentEvent(initialEvent.id, cleanedTitle);
      router.push(`/e/${initialEvent.id}`);
      router.refresh();
    } catch {
      setError(t.genericError);
      setSaving(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 py-7 pb-16 sm:py-9">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="mb-5">
          <Link
            href={`/e/${initialEvent.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-200/50 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.backToEvent}</span>
          </Link>
        </div>

        <header className="mb-6">
          <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            {t.editEventPageTitle}
          </h1>
        </header>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Card 1: Event Details */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-green-600 text-xs font-bold text-white shadow-xs">
                1
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                  {t.step1Title}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {t.step1Subtitle}
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="edit-title"
                  className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-700"
                >
                  <span>{t.eventTitleLabel}</span>
                  <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[11px] font-bold text-rose-600">
                    {t.requiredBadge}
                  </span>
                </label>
                <input
                  id="edit-title"
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 transition-all outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-memo"
                  className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700"
                >
                  <span>{t.memoLabel}</span>
                  <span className="font-normal text-slate-400">
                    {t.memoOptional}
                  </span>
                </label>
                <input
                  id="edit-memo"
                  type="text"
                  maxLength={1000}
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  placeholder={t.memoPlaceholder}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 transition-all outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>
            </div>
          </section>

          {/* Card 2: Date Proposals */}
          <section className="overflow-hidden rounded-2xl border border-green-200/80 bg-white shadow-md shadow-green-600/5">
            <div className="h-1.5 w-full bg-gradient-to-r from-green-500 via-green-600 to-emerald-500" />
            <div className="p-5 sm:p-7">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-green-600 text-xs font-bold text-white shadow-xs">
                    2
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                        {t.existingDatesTitle}
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                          candidates.length > 0
                            ? "bg-green-600 text-white"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {t.selectedCountBadge(candidates.length)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {t.dateRemovalWarning}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddBlankDate}
                  className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-green-400 hover:bg-emerald-50 hover:text-green-700"
                >
                  <Plus className="h-3.5 w-3.5 text-green-600" />
                  <span>{t.addNewDateBtn}</span>
                </button>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="flex flex-col justify-between gap-4 lg:col-span-7">
                  <div className="space-y-3.5">
                    {/* Default Time Presets Grid Panel */}
                    <TimePresetPanel
                      config={timePresetConfig}
                      onChange={setTimePresetConfig}
                    />

                    {/* Structured Candidate Cards */}
                    {candidates.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/30 px-4 py-10 text-center">
                        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                          <Calendar className="h-5 w-5" />
                        </div>
                        <p className="text-sm font-bold text-slate-700">
                          {t.emptyDatesTitle}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {t.addDateFromCalendarHint}
                        </p>
                      </div>
                    ) : (
                      <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-0.5">
                        {candidates.map((item, idx) => {
                          const isStructured =
                            item.month !== undefined && item.day !== undefined;
                          const weekdayText =
                            item.weekday !== undefined
                              ? getWeekdayLabel(item.weekday, locale)
                              : "";

                          return (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 transition-all hover:border-slate-300 sm:px-4 sm:py-3"
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                <span className="w-4 shrink-0 text-xs font-semibold text-slate-400 tabular-nums">
                                  {idx + 1}
                                </span>

                                {isStructured ? (
                                  <>
                                    <span className="text-base font-bold text-slate-900 tabular-nums">
                                      {item.month}/{item.day}
                                    </span>
                                    {weekdayText && (
                                      <span
                                        className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-bold ${getWeekdayBadgeClass(item.weekday)}`}
                                      >
                                        {weekdayText}
                                      </span>
                                    )}
                                  </>
                                ) : (
                                  <input
                                    id={`edit-raw-${item.id}`}
                                    name={`edit-raw-${item.id}`}
                                    type="text"
                                    maxLength={100}
                                    value={item.rawLabel ?? ""}
                                    onChange={(e) =>
                                      handleRawLabelChange(
                                        item.id,
                                        e.target.value
                                      )
                                    }
                                    placeholder="12/24(木)"
                                    className="min-w-0 flex-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-sm font-semibold text-slate-900 outline-none focus:border-green-500 focus:bg-white"
                                  />
                                )}
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                                <label className="flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 focus-within:border-green-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-green-500/15">
                                  <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                  <input
                                    id={`edit-time-${item.id}`}
                                    name={`edit-time-${item.id}`}
                                    type="text"
                                    maxLength={40}
                                    value={item.time}
                                    onChange={(e) =>
                                      handleTimeChange(item.id, e.target.value)
                                    }
                                    placeholder={t.customTimePlaceholder}
                                    className="w-20 bg-transparent text-xs font-semibold text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400 sm:w-24 sm:text-sm"
                                  />
                                </label>

                                <button
                                  type="button"
                                  onClick={() => handleRemoveDate(item.id)}
                                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-500"
                                  aria-label="Remove date"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      disabled={candidates.length === 0}
                      onClick={handleApplyTimeToAll}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>
                        {timePresetConfig.autoByWeekday
                          ? t.applyAutoTimeToAll(
                              activeWeekdayPreset.label,
                              activeWeekendPreset.label
                            )
                          : t.applyTimeToAll(activePreset.label)}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <MiniCalendar
                    onToggleDate={handleToggleCalendarDate}
                    selectedDateKeys={selectedDateKeys}
                    selectedMonthDays={selectedMonthDays}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Card 3: Save Bar */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
              >
                {error}
              </div>
            )}

            <div className="flex flex-col-reverse items-stretch justify-end gap-2.5 sm:flex-row sm:items-center">
              <Link
                href={`/e/${initialEvent.id}`}
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
              >
                {t.cancel}
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-green-600 px-7 py-3 text-sm font-bold text-white shadow-lg shadow-green-600/25 transition-all hover:bg-green-700 active:scale-[0.98] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                <span>{saving ? t.saving : t.saveEventChanges}</span>
              </button>
            </div>
          </section>
        </form>
      </div>
    </div>
  );
}
