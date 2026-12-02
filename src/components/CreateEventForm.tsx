"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlignLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  History,
  LayoutList,
  PencilLine,
  RefreshCw,
  Triangle,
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
  createStructuredCandidate,
  formatCandidateLabel,
  getWeekdayBadgeClass,
  getWeekdayLabel,
  parseCandidatesFromText,
  serializeCandidatesToText,
  sortCandidates,
  type CandidateDateItem,
} from "@/lib/date-candidates";
import { useI18n } from "@/lib/i18n";
import {
  clearRecentEvents,
  getRecentEvents,
  recordRecentEvent,
} from "@/lib/recent-events";
import type { AttendanceStatus, RecentEventEntry } from "@/lib/types";

type EditorMode = "cards" | "text";

export function CreateEventForm() {
  const { locale, t } = useI18n();
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [memo, setMemo] = useState("");

  // Structured candidate list + bidirectional bulk text mode
  const [candidates, setCandidates] = useState<CandidateDateItem[]>([]);
  const [editorMode, setEditorMode] = useState<EditorMode>("cards");
  const [bulkText, setBulkText] = useState("");

  // Default time preset config (fixed grid or auto by weekday/weekend)
  const [timePresetConfig, setTimePresetConfig] = useState<TimePresetConfig>({
    autoByWeekday: false,
    fixedIndex: 0,
    weekdayIndex: 0,
    weekendIndex: 0,
  });

  // Preview modal state
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewResponses, setPreviewResponses] = useState<
    Record<string, AttendanceStatus>
  >({});

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [recentEvents, setRecentEvents] = useState<RecentEventEntry[]>([]);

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

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2400);
  }, []);

  useEffect(() => {
    setRecentEvents(getRecentEvents());
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Close preview modal on Escape
  useEffect(() => {
    if (!previewOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewOpen]);

  // Active candidate list (always reflects live bulkText when in text mode)
  const activeCandidates = useMemo(() => {
    if (editorMode === "text") {
      return parseCandidatesFromText(bulkText);
    }
    return candidates;
  }, [editorMode, bulkText, candidates]);

  const serializedDates = useMemo(
    () =>
      activeCandidates
        .map((item) => formatCandidateLabel(item, locale).trim())
        .filter((line) => line.length > 0),
    [activeCandidates, locale]
  );

  // Selected calendar keys for bidirectional calendar highlighting
  const { selectedDateKeys, selectedMonthDays } = useMemo(() => {
    const exact = new Set<string>();
    const md = new Set<string>();
    for (const item of activeCandidates) {
      if (item.dateKey) exact.add(item.dateKey);
      if (item.month !== undefined && item.day !== undefined) {
        md.add(buildMonthDayKey(item.month, item.day));
      }
    }
    return { selectedDateKeys: exact, selectedMonthDays: md };
  }, [activeCandidates]);

  const handleSwitchMode = (nextMode: EditorMode) => {
    if (nextMode === editorMode) return;
    if (nextMode === "text") {
      setBulkText(serializeCandidatesToText(candidates, locale));
      setEditorMode("text");
    } else {
      const parsed = sortCandidates(parseCandidatesFromText(bulkText));
      setCandidates(parsed);
      setEditorMode("cards");
    }
  };

  const handleToggleCalendarDate = (sel: CalendarDateSelection) => {
    const targetDateKey = buildDateKey(sel.year, sel.month, sel.day);
    const targetMdKey = buildMonthDayKey(sel.month, sel.day);

    const currentList =
      editorMode === "text" ? parseCandidatesFromText(bulkText) : candidates;

    const alreadySelected = currentList.some(
      (item) =>
        item.dateKey === targetDateKey ||
        (item.month === sel.month &&
          item.day === sel.day &&
          (!item.year || item.year === sel.year)) ||
        (item.month !== undefined &&
          item.day !== undefined &&
          buildMonthDayKey(item.month, item.day) === targetMdKey)
    );

    let nextList: CandidateDateItem[];
    if (alreadySelected) {
      nextList = currentList.filter(
        (item) =>
          item.dateKey !== targetDateKey &&
          !(item.month === sel.month && item.day === sel.day)
      );
    } else {
      const resolvedTime = resolveTimeForWeekday(
        sel.weekday,
        timePresetConfig,
        presetSets
      );
      const newItem = createStructuredCandidate({
        year: sel.year,
        month: sel.month,
        day: sel.day,
        time: resolvedTime,
      });
      nextList = sortCandidates([...currentList, newItem]);
    }

    setCandidates(nextList);
    if (editorMode === "text") {
      setBulkText(serializeCandidatesToText(nextList, locale));
    }
    if (error) setError(null);
  };

  const handleUpdateCandidateTime = (id: string, nextTime: string) => {
    setCandidates((prev) =>
      prev.map((item) => (item.id === id ? { ...item, time: nextTime } : item))
    );
  };

  const handleUpdateCandidateRawLabel = (id: string, nextRawLabel: string) => {
    setCandidates((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, rawLabel: nextRawLabel } : item
      )
    );
  };

  const handleRemoveCandidate = (id: string) => {
    setCandidates((prev) => prev.filter((item) => item.id !== id));
  };

  const handleApplyTimeToAll = () => {
    const sourceList =
      editorMode === "text" ? parseCandidatesFromText(bulkText) : candidates;
    if (sourceList.length === 0) return;

    const updated = sourceList.map((item) => ({
      ...item,
      time: resolveTimeForWeekday(item.weekday, timePresetConfig, presetSets),
    }));
    setCandidates(updated);
    if (editorMode === "text") {
      setBulkText(serializeCandidatesToText(updated, locale));
    }
    showToast(
      timePresetConfig.autoByWeekday
        ? t.toastAppliedAutoTimeAll(
          activeWeekdayPreset.label,
          activeWeekendPreset.label
        )
        : t.toastAppliedTimeAll(activePreset.label)
    );
  };

  const handleClearAllDates = () => {
    if (activeCandidates.length === 0) return;
    setCandidates([]);
    setBulkText("");
    showToast(t.toastClearedDates);
  };

  const handleOpenPreview = () => {
    const defaults: Record<string, AttendanceStatus> = {};
    activeCandidates.forEach((item) => {
      defaults[item.id] = previewResponses[item.id] ?? "ok";
    });
    setPreviewResponses(defaults);
    setPreviewOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError(t.validationTitleRequired);
      return;
    }
    if (serializedDates.length === 0) {
      setError(t.validationDatesRequired);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          memo: memo.trim(),
          dates: serializedDates,
        }),
      });

      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        setError(data.error || t.genericError);
        setSubmitting(false);
        return;
      }

      recordRecentEvent(data.id, title.trim());
      router.push(`/e/${data.id}?created=1`);
    } catch {
      setError(t.genericError);
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 pt-7 pb-16 sm:pt-10">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        {/* Clean Left-Aligned Page Hero */}
        <header className="mb-7">
          <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            {t.heroTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            {t.heroSubtitle}
          </p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* STEP 1 CARD: Event Name & Memo */}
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
                  htmlFor="event-title"
                  className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-700"
                >
                  <span>{t.eventTitleLabel}</span>
                  <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[11px] font-bold text-rose-600">
                    {t.requiredBadge}
                  </span>
                </label>
                <input
                  id="event-title"
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={t.eventTitlePlaceholder}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 transition-all outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="event-memo"
                  className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700"
                >
                  <span>{t.memoLabel}</span>
                  <span className="font-normal text-slate-400">
                    {t.memoOptional}
                  </span>
                </label>
                <input
                  id="event-memo"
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

          {/* STEP 2 CARD: Date Candidates (Primary Highlighted Card) */}
          <section className="overflow-hidden rounded-2xl border border-green-200/80 bg-white shadow-md shadow-green-600/5">
            {/* Solid emerald/green top accent bar */}
            <div className="h-1.5 w-full bg-gradient-to-r from-green-500 via-green-600 to-emerald-500" />

            <div className="p-5 sm:p-7">
              {/* Step 2 Header + Mode Switcher */}
              <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-green-600 text-xs font-bold text-white shadow-xs">
                    2
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                        {t.step2Title}
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums transition-colors ${activeCandidates.length > 0
                          ? "bg-green-600 text-white"
                          : "bg-slate-100 text-slate-500"
                          }`}
                      >
                        {t.selectedCountBadge(activeCandidates.length)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {t.step2Subtitle}
                    </p>
                  </div>
                </div>

                {/* Segmented Mode Switcher */}
                <div
                  className="inline-flex self-start rounded-xl bg-slate-100 p-1 sm:shrink-0"
                  role="tablist"
                  aria-label="Date input mode"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editorMode === "cards"}
                    onClick={() => handleSwitchMode("cards")}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${editorMode === "cards"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                      }`}
                  >
                    <LayoutList className="h-3.5 w-3.5" />
                    <span>{t.modeCardView}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editorMode === "text"}
                    onClick={() => handleSwitchMode("text")}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${editorMode === "text"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                      }`}
                  >
                    <AlignLeft className="h-3.5 w-3.5" />
                    <span>{t.modeBulkText}</span>
                  </button>
                </div>
              </div>

              {/* Step 2 Body: Left Candidates + Right Bidirectional Calendar */}
              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Left Column */}
                <div className="flex flex-col justify-between gap-4 lg:col-span-7">
                  <div className="space-y-3.5">
                    {/* Default Time Presets Grid Panel */}
                    <TimePresetPanel
                      config={timePresetConfig}
                      onChange={setTimePresetConfig}
                    />

                    {/* Mode A: Structured Candidate Cards */}
                    {editorMode === "cards" ? (
                      candidates.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/30 px-4 py-12 text-center">
                          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                            <Calendar className="h-5 w-5" />
                          </div>
                          <p className="text-sm font-bold text-slate-700">
                            {t.emptyDatesTitle}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {t.emptyDatesDesc}
                          </p>
                        </div>
                      ) : (
                        <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-0.5">
                          {candidates.map((item, idx) => {
                            const isStructured =
                              item.month !== undefined &&
                              item.day !== undefined;
                            const weekdayText =
                              item.weekday !== undefined
                                ? getWeekdayLabel(item.weekday, locale)
                                : "";

                            return (
                              <div
                                key={item.id}
                                className="animate-fade-slide flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 transition-all hover:border-slate-300 sm:px-4 sm:py-3"
                              >
                                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                  <span className="w-4 shrink-0 text-xs font-semibold text-slate-400 tabular-nums">
                                    {idx + 1}
                                  </span>

                                  {isStructured ? (
                                    <>
                                      <span className="text-base font-bold tracking-tight text-slate-900 tabular-nums">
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
                                      id={`candidate-raw-${item.id}`}
                                      name={`candidate-raw-${item.id}`}
                                      type="text"
                                      value={item.rawLabel ?? ""}
                                      onChange={(e) =>
                                        handleUpdateCandidateRawLabel(
                                          item.id,
                                          e.target.value
                                        )
                                      }
                                      className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1 py-0.5 text-sm font-bold text-slate-900 outline-none focus:border-green-500 focus:bg-slate-50"
                                    />
                                  )}
                                </div>

                                <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                                  <label className="flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 transition-colors focus-within:border-green-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-green-500/15">
                                    <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                    <input
                                      id={`candidate-time-${item.id}`}
                                      name={`candidate-time-${item.id}`}
                                      type="text"
                                      value={item.time}
                                      onChange={(e) =>
                                        handleUpdateCandidateTime(
                                          item.id,
                                          e.target.value
                                        )
                                      }
                                      placeholder={t.customTimePlaceholder}
                                      aria-label={
                                        isStructured
                                          ? `${item.month}/${item.day} time`
                                          : "Candidate time"
                                      }
                                      className="w-20 bg-transparent text-xs font-semibold text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400 sm:w-24 sm:text-sm"
                                    />
                                  </label>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveCandidate(item.id)
                                    }
                                    aria-label="Remove candidate"
                                    className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-500"
                                  >
                                    <X className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )
                    ) : (
                      /* Mode B: Bulk Text Edit */
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 rounded-xl border border-amber-200/80 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
                          <PencilLine className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>{t.bulkTextBanner}</span>
                        </div>
                        <textarea
                          id="event-dates-bulk"
                          rows={8}
                          value={bulkText}
                          onChange={(e) => {
                            setBulkText(e.target.value);
                            if (error) setError(null);
                          }}
                          placeholder={t.datesPlaceholder}
                          className="min-h-[210px] w-full resize-y rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed font-medium text-slate-900 transition-all outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                        />
                      </div>
                    )}
                  </div>

                  {/* Footer Batch Actions Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      disabled={activeCandidates.length === 0}
                      onClick={handleApplyTimeToAll}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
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

                    <button
                      type="button"
                      disabled={activeCandidates.length === 0}
                      onClick={handleClearAllDates}
                      className="cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {t.clearDates}
                    </button>
                  </div>
                </div>

                {/* Right Column: Bidirectional Calendar */}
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

          {/* STEP 3 CARD: Preview & Create CTA */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7">
            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
              >
                {error}
              </div>
            )}

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-green-600 text-xs font-bold text-white shadow-xs">
                  3
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                    {t.step3Title}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {t.step3Subtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={handleOpenPreview}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-100 active:scale-[0.98]"
                >
                  <Eye className="h-4 w-4 text-slate-500" />
                  <span>{t.previewParticipantBtn}</span>
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-green-600 px-7 py-3 text-sm font-bold text-white shadow-lg shadow-green-600/25 transition-all hover:bg-green-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    {submitting ? t.creatingEventButton : t.createEventButton}
                  </span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
                </button>
              </div>
            </div>
          </section>
        </form>

        {/* Recent events list */}
        {recentEvents.length > 0 && (
          <section className="mt-8 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <History className="h-4 w-4 text-green-600" />
                <h2>{t.recentEventsTitle}</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearRecentEvents();
                  setRecentEvents([]);
                }}
                className="cursor-pointer text-xs font-medium text-slate-400 transition-colors hover:text-slate-600"
              >
                {t.clearRecent}
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {recentEvents.map((item) => (
                <Link
                  key={item.id}
                  href={`/e/${item.id}`}
                  className="group flex items-center justify-between rounded-xl border border-slate-200/80 px-4 py-3 text-sm transition-all hover:border-green-400/70 hover:bg-emerald-50/40"
                >
                  <span className="truncate font-semibold text-slate-700 group-hover:text-green-700">
                    {item.title}
                  </span>
                  <ArrowRight className="ml-2 h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-green-600" />
                </Link>
              ))}
            </div>
          </section>
        )}

        <footer className="mt-10 text-center text-xs text-slate-400">
          {t.footerNote}
        </footer>
      </div>

      {/* Participant Response Screen Preview Modal */}
      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="preview-modal-title"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="animate-pop w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                  {t.previewModalBadge}
                </span>
                <h3
                  id="preview-modal-title"
                  className="text-sm font-bold text-slate-900 sm:text-base"
                >
                  {t.previewModalTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label={t.closeModal}
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="max-h-[70vh] overflow-y-auto px-5 py-5 sm:px-6">
              <h4 className="text-lg font-extrabold tracking-tight text-slate-900">
                {title.trim() || t.previewEmptyTitle}
              </h4>

              {memo.trim() && (
                <div className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {memo.trim()}
                </div>
              )}

              <div className="mt-5">
                <p className="mb-2.5 text-xs font-bold text-slate-500">
                  {t.previewDatesHeading}
                </p>

                {activeCandidates.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-400">
                    {t.previewEmptyDates}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {activeCandidates.map((item) => {
                      const isStructured =
                        item.month !== undefined && item.day !== undefined;
                      const weekdayText =
                        item.weekday !== undefined
                          ? getWeekdayLabel(item.weekday, locale)
                          : "";
                      const status = previewResponses[item.id] ?? "ok";

                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3"
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            {isStructured ? (
                              <>
                                <span className="text-sm font-bold text-slate-900 tabular-nums">
                                  {item.month}/{item.day}
                                </span>
                                {weekdayText && (
                                  <span
                                    className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${getWeekdayBadgeClass(item.weekday)}`}
                                  >
                                    {weekdayText}
                                  </span>
                                )}
                                {item.time.trim() && (
                                  <span className="text-xs font-semibold text-slate-600 tabular-nums">
                                    {item.time.trim()}
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="truncate text-sm font-bold text-slate-900">
                                {formatCandidateLabel(item, locale)}
                              </span>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewResponses((prev) => ({
                                  ...prev,
                                  [item.id]: "ok",
                                }))
                              }
                              aria-label={t.statusOk}
                              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-all ${status === "ok"
                                ? "border-emerald-500 bg-emerald-500 text-white shadow-xs"
                                : "border-emerald-200 bg-emerald-50/50 text-emerald-600 hover:bg-emerald-100/70"
                                }`}
                            >
                              <Circle className="h-3.5 w-3.5" strokeWidth={2.8} />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewResponses((prev) => ({
                                  ...prev,
                                  [item.id]: "maybe",
                                }))
                              }
                              aria-label={t.statusMaybe}
                              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-all ${status === "maybe"
                                ? "border-amber-500 bg-amber-500 text-white shadow-xs"
                                : "border-amber-200 bg-amber-50/50 text-amber-500 hover:bg-amber-100/70"
                                }`}
                            >
                              <Triangle
                                className="h-3.5 w-3.5"
                                strokeWidth={2.6}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewResponses((prev) => ({
                                  ...prev,
                                  [item.id]: "ng",
                                }))
                              }
                              aria-label={t.statusNg}
                              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-all ${status === "ng"
                                ? "border-slate-500 bg-slate-500 text-white shadow-xs"
                                : "border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-200/70"
                                }`}
                            >
                              <X className="h-3.5 w-3.5" strokeWidth={2.8} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 px-5 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 sm:text-sm"
              >
                {t.closeModal}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast fixed bottom-6 left-1/2 z-50 flex items-center gap-2 rounded-full bg-slate-900/95 px-4 py-2.5 text-xs font-semibold text-white shadow-lg backdrop-blur-xs sm:text-sm"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="whitespace-nowrap">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
