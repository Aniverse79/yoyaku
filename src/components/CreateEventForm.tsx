"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarPlus,
  History,
  Sparkles,
  Trash2,
} from "lucide-react";
import { MiniCalendar } from "@/components/MiniCalendar";
import { useI18n } from "@/lib/i18n";
import {
  clearRecentEvents,
  getRecentEvents,
  recordRecentEvent,
} from "@/lib/recent-events";
import type { RecentEventEntry } from "@/lib/types";

export function CreateEventForm() {
  const { t } = useI18n();
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [memo, setMemo] = useState("");
  const [datesText, setDatesText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [recentEvents, setRecentEvents] = useState<RecentEventEntry[]>([]);

  useEffect(() => {
    setRecentEvents(getRecentEvents());
  }, []);

  const parsedDates = useMemo(
    () =>
      datesText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0),
    [datesText]
  );

  const handleAppendDate = (formatted: string) => {
    setDatesText((prev) => {
      const trimmedEnd = prev.trimEnd();
      return trimmedEnd ? `${trimmedEnd}\n${formatted}` : formatted;
    });
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError(t.validationTitleRequired);
      return;
    }
    if (parsedDates.length === 0) {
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
          dates: parsedDates,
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
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#f6f7f6] pb-16">
      {/* Clean white hero strip */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-8 text-center sm:px-6 sm:py-10">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#eef8ec] px-3 py-1 text-xs font-semibold text-[#2f8427]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t.tagline}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
            {t.heroTitle}
          </h1>
          <p className="mx-auto mt-2.5 max-w-xl text-sm text-slate-500 sm:text-base">
            {t.heroSubtitle}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 pt-8 sm:px-6">
        <form
          onSubmit={handleSubmit}
          className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs"
        >
          {/* STEP 1 */}
          <div className="border-b border-slate-100 p-6 sm:p-8">
            <div className="mb-5 flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#3fa435] text-xs font-bold text-white">
                1
              </span>
              <h2 className="text-base font-bold text-slate-800">
                {t.step1Title}
              </h2>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="event-title"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  {t.eventTitleLabel}
                  <span className="ml-1 text-rose-500">*</span>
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
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 transition-colors outline-none placeholder:text-slate-400 focus:border-[#3fa435] focus:ring-2 focus:ring-[#3fa435]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="event-memo"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  {t.memoLabel}{" "}
                  <span className="font-normal text-slate-400">
                    {t.memoOptional}
                  </span>
                </label>
                <textarea
                  id="event-memo"
                  rows={3}
                  maxLength={1000}
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  placeholder={t.memoPlaceholder}
                  className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 transition-colors outline-none placeholder:text-slate-400 focus:border-[#3fa435] focus:ring-2 focus:ring-[#3fa435]/15"
                />
              </div>
            </div>
          </div>

          {/* STEP 2 */}
          <div className="border-b border-slate-100 p-6 sm:p-8">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#3fa435] text-xs font-bold text-white">
                  2
                </span>
                <h2 className="text-base font-bold text-slate-800">
                  {t.step2Title}
                </h2>
                {parsedDates.length > 0 && (
                  <span className="rounded-full bg-[#eef8ec] px-2 py-0.5 text-xs font-semibold text-[#2f8427]">
                    {parsedDates.length}
                  </span>
                )}
              </div>

              {datesText.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setDatesText("")}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-slate-400 transition-colors hover:text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t.clearDates}</span>
                </button>
              )}
            </div>
            <p className="mb-4 text-xs text-slate-500 sm:text-sm">
              {t.datesHint}
            </p>

            <div className="grid gap-5 md:grid-cols-2">
              <div className="flex flex-col">
                <textarea
                  id="event-dates"
                  rows={10}
                  value={datesText}
                  onChange={(e) => {
                    setDatesText(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={t.datesPlaceholder}
                  className="min-h-[260px] w-full flex-1 resize-y rounded-xl border border-slate-300 bg-white p-3.5 font-mono text-sm leading-relaxed text-slate-800 transition-colors outline-none placeholder:font-sans placeholder:text-slate-400 focus:border-[#3fa435] focus:ring-2 focus:ring-[#3fa435]/15"
                />
              </div>

              <MiniCalendar
                onSelectDate={handleAppendDate}
                existingLabels={parsedDates}
              />
            </div>
          </div>

          {/* STEP 3 */}
          <div className="bg-slate-50/50 p-6 sm:p-8">
            {error && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
              >
                {error}
              </div>
            )}

            <div className="flex flex-col items-center justify-center">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full max-w-sm cursor-pointer items-center justify-center gap-2 rounded-full bg-[#3fa435] px-8 py-4 text-base font-bold text-white shadow-sm transition-all hover:bg-[#338a2a] hover:shadow-md active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CalendarPlus className="h-5 w-5" />
                <span>
                  {submitting ? t.creatingEventButton : t.createEventButton}
                </span>
              </button>
            </div>
          </div>
        </form>

        {/* Recent events list */}
        {recentEvents.length > 0 && (
          <section className="mt-8 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
                <History className="h-4 w-4 text-[#3fa435]" />
                <h2>{t.recentEventsTitle}</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearRecentEvents();
                  setRecentEvents([]);
                }}
                className="cursor-pointer text-xs font-medium text-slate-400 hover:text-slate-600"
              >
                {t.clearRecent}
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {recentEvents.map((item) => (
                <Link
                  key={item.id}
                  href={`/e/${item.id}`}
                  className="group flex items-center justify-between rounded-xl border border-slate-200/80 px-4 py-3 text-sm transition-colors hover:border-[#3fa435]/60 hover:bg-[#eef8ec]/40"
                >
                  <span className="truncate font-medium text-slate-700 group-hover:text-[#2e7d26]">
                    {item.title}
                  </span>
                  <ArrowRight className="ml-2 h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-[#3fa435]" />
                </Link>
              ))}
            </div>
          </section>
        )}

        <footer className="mt-10 text-center text-xs text-slate-400">
          {t.footerNote}
        </footer>
      </div>
    </div>
  );
}
