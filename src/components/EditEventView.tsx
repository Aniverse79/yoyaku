"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Save, Trash2 } from "lucide-react";
import { MiniCalendar } from "@/components/MiniCalendar";
import { useI18n } from "@/lib/i18n";
import { recordRecentEvent } from "@/lib/recent-events";
import type { EventDetail } from "@/lib/types";

interface EditableDate {
  key: string;
  id?: number;
  label: string;
}

export function EditEventView({ initialEvent }: { initialEvent: EventDetail }) {
  const { t } = useI18n();
  const router = useRouter();

  const [title, setTitle] = useState(initialEvent.title);
  const [memo, setMemo] = useState(initialEvent.memo);
  const [dates, setDates] = useState<EditableDate[]>(
    initialEvent.dates.map((d) => ({
      key: `existing-${d.id}`,
      id: d.id,
      label: d.label,
    }))
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleAddBlankDate = () => {
    setDates((prev) => [
      ...prev,
      { key: `new-${Date.now()}-${Math.random()}`, label: "" },
    ]);
  };

  const handleAddFromCalendar = (formatted: string) => {
    setDates((prev) => [
      ...prev,
      { key: `cal-${Date.now()}-${Math.random()}`, label: formatted },
    ]);
    setError(null);
  };

  const handleRemoveDate = (key: string) => {
    setDates((prev) => prev.filter((item) => item.key !== key));
  };

  const handleDateLabelChange = (key: string, label: string) => {
    setDates((prev) =>
      prev.map((item) => (item.key === key ? { ...item, label } : item))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanedTitle = title.trim();
    const cleanedDates = dates
      .map((d) => ({ id: d.id, label: d.label.trim() }))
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
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#f6f7f6] py-8 pb-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="mb-5 flex items-center justify-between">
          <Link
            href={`/e/${initialEvent.id}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition-colors hover:text-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.backToEvent}</span>
          </Link>
        </div>

        <form
          onSubmit={handleSubmit}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
        >
          <div className="border-b border-slate-100 px-6 py-5 sm:px-8">
            <h1 className="text-xl font-bold text-slate-800">
              {t.editEventPageTitle}
            </h1>
          </div>

          <div className="space-y-6 p-6 sm:p-8">
            <div>
              <label
                htmlFor="edit-title"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                {t.eventTitleLabel}
                <span className="ml-1 text-rose-500">*</span>
              </label>
              <input
                id="edit-title"
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-[#3fa435] focus:ring-2 focus:ring-[#3fa435]/15"
              />
            </div>

            <div>
              <label
                htmlFor="edit-memo"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                {t.memoLabel}
              </label>
              <textarea
                id="edit-memo"
                rows={3}
                maxLength={1000}
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                className="w-full resize-y rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-[#3fa435] focus:ring-2 focus:ring-[#3fa435]/15"
              />
            </div>

            <div className="border-t border-slate-100 pt-6">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-800">
                  {t.existingDatesTitle}
                </h2>
                <button
                  type="button"
                  onClick={handleAddBlankDate}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#3fa435] hover:text-[#2e7d26]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t.addNewDateBtn}</span>
                </button>
              </div>
              <p className="mb-4 text-xs text-slate-500">
                {t.dateRemovalWarning}
              </p>

              <div className="grid gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  {dates.map((item) => (
                    <div key={item.key} className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={100}
                        value={item.label}
                        onChange={(e) =>
                          handleDateLabelChange(item.key, e.target.value)
                        }
                        placeholder="12/24(목) 19:00~"
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#3fa435]"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveDate(item.key)}
                        className="cursor-pointer rounded-lg p-2 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Remove date"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div>
                  <p className="mb-2 text-xs text-slate-500">
                    {t.addDateFromCalendarHint}
                  </p>
                  <MiniCalendar
                    onSelectDate={handleAddFromCalendar}
                    existingLabels={dates.map((d) => d.label)}
                  />
                </div>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
              >
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-5">
              <Link
                href={`/e/${initialEvent.id}`}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                {t.cancel}
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#3fa435] px-6 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#338a2a] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                <span>{saving ? t.saving : t.saveEventChanges}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
