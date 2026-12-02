"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  CalendarCheck2,
  CalendarPlus,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  ExternalLink,
  Pencil,
  Sparkles,
  Trash2,
  Triangle,
  Users,
  X,
} from "lucide-react";
import {
  buildGoogleCalendarUrl,
  buildIcsContent,
} from "@/lib/calendar-export";
import {
  getWeekdayBadgeClass,
  parseDisplayDateParts,
} from "@/lib/date-candidates";
import { useI18n } from "@/lib/i18n";
import { recordRecentEvent } from "@/lib/recent-events";
import type {
  AttendanceStatus,
  EventDetail,
  ParticipantItem,
} from "@/lib/types";

interface EventViewProps {
  initialEvent: EventDetail;
  justCreated?: boolean;
}

function escapeCsvCell(value: string): string {
  const str = value.replace(/\r?\n/g, " ");
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function StatusSymbol({ status }: { status?: AttendanceStatus }) {
  if (status === "ok") {
    return (
      <span
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50/70 text-emerald-600"
        aria-label="Available"
      >
        <Circle className="h-4 w-4" strokeWidth={2.9} />
      </span>
    );
  }
  if (status === "maybe") {
    return (
      <span
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50/70 text-amber-500"
        aria-label="Maybe"
      >
        <Triangle className="h-4 w-4" strokeWidth={2.6} />
      </span>
    );
  }
  if (status === "ng") {
    return (
      <span
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400"
        aria-label="Unavailable"
      >
        <X className="h-4 w-4" strokeWidth={2.9} />
      </span>
    );
  }
  return <span className="text-sm text-slate-300">—</span>;
}

function FormattedDateLabel({
  label,
  stacked = false,
}: {
  label: string;
  stacked?: boolean;
}) {
  const parts = parseDisplayDateParts(label);

  if (!parts.isStructured) {
    if (stacked && parts.timePart) {
      return (
        <div className="flex flex-col items-center leading-snug">
          <span className="font-bold text-slate-900">{parts.datePart}</span>
          <span className="text-xs font-semibold text-slate-500">
            {parts.timePart}
          </span>
        </div>
      );
    }
    return <span className="font-bold text-slate-900">{label}</span>;
  }

  if (stacked) {
    return (
      <div className="flex flex-col items-center gap-1 leading-snug">
        <div className="flex items-center gap-1">
          <span className="font-bold text-slate-900 tabular-nums">
            {parts.datePart}
          </span>
          {parts.weekdayText && (
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10px] leading-none font-bold ${getWeekdayBadgeClass(parts.weekdayIndex)}`}
            >
              {parts.weekdayText}
            </span>
          )}
        </div>
        {parts.timePart && (
          <span className="text-xs font-semibold text-slate-500 tabular-nums">
            {parts.timePart}
          </span>
        )}
      </div>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className="font-bold text-slate-900 tabular-nums">
        {parts.datePart}
      </span>
      {parts.weekdayText && (
        <span
          className={`rounded-md px-1.5 py-0.5 text-[11px] leading-none font-bold ${getWeekdayBadgeClass(parts.weekdayIndex)}`}
        >
          {parts.weekdayText}
        </span>
      )}
      {parts.timePart && (
        <span className="text-xs font-semibold text-slate-600 tabular-nums sm:text-sm">
          {parts.timePart}
        </span>
      )}
    </span>
  );
}

export function EventView({ initialEvent, justCreated = false }: EventViewProps) {
  const { t } = useI18n();
  const [event, setEvent] = useState<EventDetail>(initialEvent);
  const [showCreatedBanner, setShowCreatedBanner] = useState(justCreated);
  const [shareUrl, setShareUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmingDateId, setConfirmingDateId] = useState<number | null>(null);

  // Default to Attendee-rows / Date-columns / Comment-right layout (matches mobile Chouseisan view)
  const [layoutMode, setLayoutMode] = useState<"attendeeRows" | "dateRows">(
    "attendeeRows"
  );

  // Toast notification state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Attendance form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingParticipant, setEditingParticipant] =
    useState<ParticipantItem | null>(null);
  const [name, setName] = useState("");
  const [comment, setComment] = useState("");
  const [responses, setResponses] = useState<Record<number, AttendanceStatus>>(
    {}
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const formRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  useEffect(() => {
    setShareUrl(`${window.location.origin}/e/${event.id}`);
    recordRecentEvent(event.id, event.title);
  }, [event.id, event.title]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const dateStats = useMemo(() => {
    const stats = event.dates.map((date) => {
      let ok = 0;
      let maybe = 0;
      let ng = 0;
      for (const p of event.participants) {
        const st = p.responses[date.id];
        if (st === "ok") ok += 1;
        else if (st === "maybe") maybe += 1;
        else if (st === "ng") ng += 1;
      }
      const score = ok * 1000 + maybe;
      return { dateId: date.id, ok, maybe, ng, score };
    });

    const maxScore = stats.reduce((max, s) => (s.score > max ? s.score : max), 0);
    const statMap = new Map<
      number,
      { ok: number; maybe: number; ng: number; isBest: boolean; okRatio: number }
    >();
    const total = event.participants.length;
    for (const s of stats) {
      statMap.set(s.dateId, {
        ok: s.ok,
        maybe: s.maybe,
        ng: s.ng,
        isBest: total > 0 && maxScore > 0 && s.score === maxScore,
        okRatio: total > 0 ? Math.round((s.ok / total) * 100) : 0,
      });
    }
    return statMap;
  }, [event.dates, event.participants]);

  const confirmedDate = useMemo(
    () => event.dates.find((d) => d.id === event.confirmedDateId) ?? null,
    [event.dates, event.confirmedDateId]
  );

  const confirmedGoogleCalUrl = useMemo(() => {
    if (!confirmedDate) return "";
    return buildGoogleCalendarUrl({
      title: event.title,
      dateLabel: confirmedDate.label,
      memo: event.memo,
      eventUrl: shareUrl,
    });
  }, [confirmedDate, event.title, event.memo, shareUrl]);

  const handleCopyUrl = async () => {
    const urlToCopy = shareUrl || `${window.location.origin}/e/${event.id}`;
    try {
      await navigator.clipboard.writeText(urlToCopy);
    } catch {
      const input = document.createElement("input");
      input.value = urlToCopy;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
    }
    setCopied(true);
    showToast(t.toastLinkCopied);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConfirmDate = async (dateId: number | null, label?: string) => {
    if (dateId !== null && label) {
      const confirmed = window.confirm(t.confirmDateConfirmDialog(label));
      if (!confirmed) return;
    }

    setConfirmingDateId(dateId ?? -1);
    try {
      const res = await fetch(`/api/events/${event.id}/confirm`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmedDateId: dateId }),
      });
      const data = (await res.json()) as {
        event?: EventDetail;
        error?: string;
      };
      if (!res.ok || !data.event) {
        showToast(data.error || t.genericError);
        return;
      }
      setEvent(data.event);
      if (dateId !== null && label) {
        showToast(t.toastDateConfirmed(label));
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        showToast(t.toastConfirmationCleared);
      }
    } catch {
      showToast(t.genericError);
    } finally {
      setConfirmingDateId(null);
    }
  };

  const handleDownloadIcs = () => {
    if (!confirmedDate) return;
    const content = buildIcsContent({
      title: event.title,
      dateLabel: confirmedDate.label,
      memo: event.memo,
      eventUrl: shareUrl,
    });
    const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const safeTitle = event.title.replace(/[\\/:*?"<>|]/g, "_").slice(0, 40);
    link.download = `${safeTitle || "event"}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const openAddForm = () => {
    const defaultResponses: Record<number, AttendanceStatus> = {};
    for (const d of event.dates) {
      defaultResponses[d.id] = "ok";
    }
    setEditingParticipant(null);
    setName("");
    setComment("");
    setResponses(defaultResponses);
    setFormError(null);
    setFormOpen(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
  };

  const openEditForm = (participant: ParticipantItem) => {
    const prefilled: Record<number, AttendanceStatus> = {};
    for (const d of event.dates) {
      prefilled[d.id] = participant.responses[d.id] ?? "maybe";
    }
    setEditingParticipant(participant);
    setName(participant.name);
    setComment(participant.comment);
    setResponses(prefilled);
    setFormError(null);
    setFormOpen(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
  };

  const setAllStatus = (status: AttendanceStatus) => {
    const next: Record<number, AttendanceStatus> = {};
    for (const d of event.dates) {
      next[d.id] = status;
    }
    setResponses(next);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError(t.validationNameRequired);
      return;
    }

    setSaving(true);
    try {
      const isEditing = Boolean(editingParticipant);
      const endpoint = editingParticipant
        ? `/api/events/${event.id}/participants/${editingParticipant.id}`
        : `/api/events/${event.id}/participants`;
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          comment: comment.trim(),
          responses,
        }),
      });

      const data = (await res.json()) as {
        event?: EventDetail;
        error?: string;
      };
      if (!res.ok || !data.event) {
        setFormError(data.error || t.genericError);
        setSaving(false);
        return;
      }

      setEvent(data.event);
      setFormOpen(false);
      setEditingParticipant(null);
      setSaving(false);
      showToast(isEditing ? t.toastAttendanceUpdated : t.toastAttendanceAdded);
    } catch {
      setFormError(t.genericError);
      setSaving(false);
    }
  };

  const handleDeleteParticipant = async () => {
    if (!editingParticipant) return;
    const confirmed = window.confirm(t.deleteConfirm(editingParticipant.name));
    if (!confirmed) return;

    setDeleting(true);
    try {
      const res = await fetch(
        `/api/events/${event.id}/participants/${editingParticipant.id}`,
        { method: "DELETE" }
      );
      const data = (await res.json()) as {
        event?: EventDetail;
        error?: string;
      };
      if (!res.ok || !data.event) {
        setFormError(data.error || t.genericError);
        setDeleting(false);
        return;
      }

      setEvent(data.event);
      setFormOpen(false);
      setEditingParticipant(null);
      setDeleting(false);
      showToast(t.toastAttendanceDeleted);
    } catch {
      setFormError(t.genericError);
      setDeleting(false);
    }
  };

  const handleDownloadCsv = () => {
    const symbolForCsv = (st?: AttendanceStatus) => {
      if (st === "ok") return "○";
      if (st === "maybe") return "△";
      if (st === "ng") return "×";
      return "-";
    };

    const headerRow = [
      t.attendeeColumn,
      ...event.dates.map((d) =>
        d.id === event.confirmedDateId ? `★ ${d.label}` : d.label
      ),
      t.commentRow,
    ];

    const participantRows = event.participants.map((p) => [
      p.name,
      ...event.dates.map((d) => symbolForCsv(p.responses[d.id])),
      p.comment,
    ]);

    const summaryRow = [
      t.totalRow,
      ...event.dates.map((d) => {
        const st = dateStats.get(d.id) ?? { ok: 0, maybe: 0, ng: 0 };
        return `○${st.ok} △${st.maybe} ×${st.ng}`;
      }),
      "",
    ];

    const lines = [headerRow, ...participantRows, summaryRow].map((row) =>
      row.map(escapeCsvCell).join(",")
    );

    const csvContent = `\uFEFF${lines.join("\r\n")}`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const safeTitle = event.title.replace(/[\\/:*?"<>|]/g, "_").slice(0, 40);
    link.download = `${safeTitle || "schedule"}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const confirmedStat = confirmedDate
    ? dateStats.get(confirmedDate.id)
    : undefined;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 pt-6 pb-28 sm:pt-8 sm:pb-20">
      <div className="mx-auto max-w-4xl space-y-6 px-4 sm:px-6">
        {/* Just created banner */}
        {showCreatedBanner && (
          <div className="animate-fade-slide overflow-hidden rounded-2xl border border-green-200/90 bg-white shadow-sm">
            <div className="h-1 w-full bg-gradient-to-r from-green-500 via-green-600 to-emerald-500" />
            <div className="bg-emerald-50/40 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-emerald-900 sm:text-base">
                    {t.createdBannerTitle}
                  </h2>
                  <p className="mt-1 text-xs text-emerald-700/90 sm:text-sm">
                    {t.createdBannerDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreatedBanner(false)}
                  className="cursor-pointer rounded-lg p-1 text-emerald-700/60 transition-colors hover:bg-white/70 hover:text-emerald-900"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 font-mono text-xs text-slate-700 outline-none focus:border-green-500 sm:text-sm"
                />
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-green-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm shadow-green-600/20 transition-all hover:bg-green-700 active:scale-[0.98] sm:text-sm"
                >
                  {copied ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  <span>{copied ? t.copied : t.copyLink}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Top event summary card */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
                {event.title}
              </h1>
              <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                <Users className="h-3.5 w-3.5 text-green-600" />
                <span>{t.respondentsCount(event.participants.length)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-all hover:border-green-400 hover:bg-emerald-50 hover:text-green-700 active:scale-[0.98] sm:text-sm"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-green-600" />
                ) : (
                  <Copy className="h-4 w-4 text-slate-400" />
                )}
                <span>{copied ? t.copied : t.copyLink}</span>
              </button>

              <Link
                href={`/e/${event.id}/edit`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] sm:text-sm"
              >
                <Pencil className="h-3.5 w-3.5 text-slate-400" />
                <span>{t.editEvent}</span>
              </Link>
            </div>
          </div>

          {event.memo && (
            <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap text-slate-600">
              {event.memo}
            </div>
          )}

          {/* Confirmed Schedule Banner */}
          {confirmedDate && (
            <div className="animate-pop mt-5 overflow-hidden rounded-2xl border border-green-200 bg-gradient-to-br from-emerald-50/80 via-white to-green-50/70 p-4 shadow-xs sm:p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-600 px-2.5 py-0.5 text-xs font-bold text-white shadow-2xs">
                      <Sparkles className="h-3 w-3" />
                      <span>{t.confirmedBannerLabel}</span>
                    </span>
                    <button
                      type="button"
                      disabled={confirmingDateId !== null}
                      onClick={() => handleConfirmDate(null)}
                      className="cursor-pointer text-xs font-medium text-slate-400 underline-offset-2 transition-colors hover:text-slate-700 hover:underline disabled:opacity-50"
                    >
                      {t.unconfirmDate}
                    </button>
                  </div>

                  <p className="text-xl font-extrabold tracking-tight text-green-900 sm:text-2xl">
                    {confirmedDate.label}
                  </p>

                  {confirmedStat && event.participants.length > 0 && (
                    <p className="text-xs font-semibold text-emerald-700 sm:text-sm">
                      {t.confirmedAttendeesSummary(
                        confirmedStat.ok,
                        confirmedStat.maybe
                      )}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <a
                    href={confirmedGoogleCalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-green-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-green-600/20 transition-all hover:bg-green-700 active:scale-[0.98] sm:text-sm"
                  >
                    <CalendarPlus className="h-4 w-4" />
                    <span>{t.addToGoogleCalendar}</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                  </a>

                  <button
                    type="button"
                    onClick={handleDownloadIcs}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-green-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-green-800 transition-all hover:bg-emerald-50 active:scale-[0.98] sm:text-sm"
                  >
                    <CalendarCheck2 className="h-4 w-4" />
                    <span>{t.downloadIcs}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Date Proposals / Attendance Table Card */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="p-5 sm:p-7">
            {/* Heading + Switch rows and columns button */}
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
                {t.dateProposalsHeading}
              </h2>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setLayoutMode((prev) =>
                      prev === "attendeeRows" ? "dateRows" : "attendeeRows"
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 active:scale-[0.98]"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5 text-slate-500" />
                  <span>{t.switchRowsCols}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-green-400 hover:text-green-700 active:scale-[0.98]"
                >
                  <Download className="h-3.5 w-3.5 text-slate-400" />
                  <span className="hidden sm:inline">{t.downloadTable}</span>
                  <span className="sm:hidden">CSV</span>
                </button>
              </div>
            </div>

            <p className="mb-4 text-xs text-slate-500">
              {t.clickNameHint}
            </p>

            {/* Matrix Table */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="table-scroll overflow-x-auto">
                {layoutMode === "attendeeRows" ? (
                  /* MODE 1 (DEFAULT): Attendees in rows, Dates in columns, Comment on the right */
                  <table className="w-full border-collapse text-center text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50">
                        <th className="sticky left-0 z-10 min-w-[96px] border-r border-slate-200 bg-slate-50 px-3 py-3 text-xs font-bold text-slate-600 sm:min-w-[120px] sm:text-sm">
                          {t.attendeeColumn}
                        </th>
                        {event.dates.map((date) => {
                          const stat = dateStats.get(date.id) ?? {
                            ok: 0,
                            maybe: 0,
                            ng: 0,
                            isBest: false,
                            okRatio: 0,
                          };
                          const isConfirmed = date.id === event.confirmedDateId;
                          const colHeaderBg = isConfirmed
                            ? "bg-emerald-50"
                            : "bg-slate-50";

                          return (
                            <th
                              key={date.id}
                              className={`min-w-[92px] border-r border-slate-200 px-2.5 py-3 align-middle text-xs font-bold text-slate-700 sm:min-w-[114px] sm:text-sm ${colHeaderBg}`}
                            >
                              <div className="flex flex-col items-center gap-1.5">
                                <FormattedDateLabel label={date.label} stacked />

                                {event.participants.length > 0 && (
                                  <div className="flex items-center gap-1.5 text-[10px] font-bold tabular-nums">
                                    <span className="text-emerald-600">
                                      ◯{stat.ok}
                                    </span>
                                    <span className="text-amber-500">
                                      △{stat.maybe}
                                    </span>
                                    <span className="text-slate-400">
                                      ×{stat.ng}
                                    </span>
                                  </div>
                                )}

                                {isConfirmed ? (
                                  <span className="inline-flex items-center gap-0.5 rounded-full bg-green-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                    <CheckCircle2 className="h-2.5 w-2.5" />
                                    <span>{t.confirmedBadge}</span>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={confirmingDateId !== null}
                                    onClick={() =>
                                      handleConfirmDate(date.id, date.label)
                                    }
                                    className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 transition-colors hover:border-green-500 hover:bg-emerald-50 hover:text-green-700 disabled:opacity-40"
                                  >
                                    {t.confirmThisDate}
                                  </button>
                                )}
                              </div>
                            </th>
                          );
                        })}
                        <th className="min-w-[130px] bg-slate-50 px-3 py-3 text-xs font-bold text-slate-600 sm:min-w-[180px] sm:text-sm">
                          {t.commentRow}
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {event.participants.map((p) => (
                        <tr
                          key={p.id}
                          className="border-b border-slate-100 last:border-b-0"
                        >
                          <td className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50/70 px-3 py-3.5 font-bold">
                            <button
                              type="button"
                              onClick={() => openEditForm(p)}
                              title={t.editFormTitle(p.name)}
                              className="w-full cursor-pointer break-words text-slate-800 underline decoration-slate-300 underline-offset-2 transition-colors hover:text-green-700 hover:decoration-green-500"
                            >
                              {p.name}
                            </button>
                          </td>
                          {event.dates.map((date) => {
                            const stat = dateStats.get(date.id);
                            const isConfirmed =
                              date.id === event.confirmedDateId;
                            const cellBg = isConfirmed
                              ? "bg-emerald-50/70"
                              : stat?.isBest
                                ? "bg-emerald-50/35"
                                : "bg-white";
                            return (
                              <td
                                key={`${p.id}-${date.id}`}
                                className={`border-r border-slate-100 px-2.5 py-3 ${cellBg}`}
                              >
                                <StatusSymbol status={p.responses[date.id]} />
                              </td>
                            );
                          })}
                          <td className="bg-white px-3 py-3 text-center text-xs leading-relaxed break-words whitespace-pre-wrap text-slate-600">
                            {p.comment || ""}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  /* MODE 2 (TOGGLED): Dates in rows, Attendees in columns, Comment row at bottom */
                  <table className="w-full min-w-[540px] border-collapse text-center text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50">
                        <th className="sticky left-0 z-10 min-w-[185px] border-r border-slate-200 bg-slate-50 px-4 py-3 text-left text-xs font-bold text-slate-600 sm:min-w-[220px] sm:text-sm">
                          {t.scheduleColumn}
                        </th>
                        <th className="w-11 border-r border-slate-200 px-2 py-3 text-xs font-bold text-emerald-600">
                          ◯
                        </th>
                        <th className="w-11 border-r border-slate-200 px-2 py-3 text-xs font-bold text-amber-500">
                          △
                        </th>
                        <th className="w-11 border-r border-slate-200 px-2 py-3 text-xs font-bold text-slate-400">
                          ×
                        </th>
                        {event.participants.map((p) => (
                          <th
                            key={p.id}
                            className="min-w-[84px] max-w-[140px] border-r border-slate-200 px-3 py-3 font-bold last:border-r-0"
                          >
                            <button
                              type="button"
                              onClick={() => openEditForm(p)}
                              title={t.editFormTitle(p.name)}
                              className="w-full cursor-pointer truncate text-slate-800 underline decoration-slate-300 underline-offset-2 transition-colors hover:text-green-700 hover:decoration-green-500"
                            >
                              {p.name}
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {event.dates.map((date) => {
                        const stat = dateStats.get(date.id) ?? {
                          ok: 0,
                          maybe: 0,
                          ng: 0,
                          isBest: false,
                          okRatio: 0,
                        };
                        const isConfirmed = date.id === event.confirmedDateId;
                        const rowBg = isConfirmed
                          ? "bg-emerald-50/70"
                          : stat.isBest
                            ? "bg-emerald-50/35"
                            : "bg-white hover:bg-slate-50/50";
                        const stickyBg = isConfirmed
                          ? "bg-emerald-50"
                          : stat.isBest
                            ? "bg-emerald-50/40"
                            : "bg-white";

                        return (
                          <tr
                            key={date.id}
                            className={`group border-b border-slate-100 transition-colors ${rowBg}`}
                          >
                            <td
                              className={`sticky left-0 z-10 border-r border-slate-200 px-4 py-3 text-left ${stickyBg} ${
                                isConfirmed
                                  ? "shadow-[inset_4px_0_0_0_#16a34a]"
                                  : ""
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <FormattedDateLabel label={date.label} />
                                    {isConfirmed ? (
                                      <span className="inline-flex items-center gap-0.5 rounded-full bg-green-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                        <CheckCircle2 className="h-2.5 w-2.5" />
                                        <span>{t.confirmedBadge}</span>
                                      </span>
                                    ) : (
                                      stat.isBest && (
                                        <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                          {t.bestDateBadge}
                                        </span>
                                      )
                                    )}
                                  </div>

                                  {event.participants.length > 0 && (
                                    <div className="mt-1.5 h-1 w-full max-w-[110px] overflow-hidden rounded-full bg-slate-200/70">
                                      <div
                                        className="h-full rounded-full bg-green-600 transition-all duration-300"
                                        style={{ width: `${stat.okRatio}%` }}
                                      />
                                    </div>
                                  )}
                                </div>

                                {!isConfirmed && (
                                  <button
                                    type="button"
                                    disabled={confirmingDateId !== null}
                                    onClick={() =>
                                      handleConfirmDate(date.id, date.label)
                                    }
                                    className="shrink-0 cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-500 transition-all hover:border-green-500 hover:bg-emerald-50 hover:text-green-700 disabled:opacity-40"
                                  >
                                    {t.confirmThisDate}
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="border-r border-slate-100 px-2 py-3 font-bold text-emerald-700 tabular-nums">
                              {stat.ok}
                            </td>
                            <td className="border-r border-slate-100 px-2 py-3 font-semibold text-amber-600 tabular-nums">
                              {stat.maybe}
                            </td>
                            <td className="border-r border-slate-100 px-2 py-3 font-medium text-slate-400 tabular-nums">
                              {stat.ng}
                            </td>
                            {event.participants.map((p) => (
                              <td
                                key={`${date.id}-${p.id}`}
                                className="border-r border-slate-100 px-3 py-3 last:border-r-0"
                              >
                                <StatusSymbol status={p.responses[date.id]} />
                              </td>
                            ))}
                          </tr>
                        );
                      })}

                      <tr className="bg-white">
                        <td className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50/70 px-4 py-3.5 text-left text-xs font-bold text-slate-600 sm:text-sm">
                          {t.commentRow}
                        </td>
                        <td className="border-r border-slate-100 px-2 py-3.5" />
                        <td className="border-r border-slate-100 px-2 py-3.5" />
                        <td className="border-r border-slate-100 px-2 py-3.5" />
                        {event.participants.map((p) => (
                          <td
                            key={`comment-${p.id}`}
                            className="max-w-[150px] border-r border-slate-100 px-2.5 py-3 align-top text-xs leading-relaxed break-words whitespace-pre-wrap text-slate-600 last:border-r-0"
                          >
                            {p.comment || ""}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                )}
              </div>

              {event.participants.length === 0 && (
                <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-6 text-center text-xs text-slate-500 sm:text-sm">
                  {t.noResponsesYet}
                </div>
              )}
            </div>

            {/* Primary Add Attendance CTA */}
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={openAddForm}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-green-600 px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-green-600/25 transition-all hover:bg-green-700 active:scale-[0.98] sm:text-base"
              >
                <CalendarCheck2 className="h-5 w-5" />
                <span>{t.addFormTitle}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Attendance Add / Edit Form Card */}
        {formOpen && (
          <div
            ref={formRef}
            className="animate-fade-slide overflow-hidden rounded-2xl border border-green-200/80 bg-white shadow-md shadow-green-600/5"
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-green-500 via-green-600 to-emerald-500" />
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-7">
              <h3 className="text-base font-bold text-slate-900 sm:text-lg">
                {editingParticipant
                  ? t.editFormTitle(editingParticipant.name)
                  : t.addFormTitle}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingParticipant(null);
                }}
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close form"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleFormSubmit}
              className="space-y-6 p-5 sm:p-7"
            >
              {/* Name */}
              <div>
                <label
                  htmlFor="participant-name"
                  className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-700"
                >
                  <span>{t.nameLabel}</span>
                  <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[11px] font-bold text-rose-600">
                    {t.requiredBadge}
                  </span>
                </label>
                <input
                  id="participant-name"
                  type="text"
                  maxLength={40}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={t.namePlaceholder}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-900 transition-all outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>

              {/* Availability per date */}
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">
                    {t.availabilityLabel}
                  </span>
                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setAllStatus("ok")}
                      className="cursor-pointer rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 transition-colors hover:bg-emerald-100 active:scale-95"
                    >
                      {t.setAllOk}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllStatus("maybe")}
                      className="cursor-pointer rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-bold text-amber-700 transition-colors hover:bg-amber-100 active:scale-95"
                    >
                      {t.setAllMaybe}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllStatus("ng")}
                      className="cursor-pointer rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 font-bold text-slate-600 transition-colors hover:bg-slate-200 active:scale-95"
                    >
                      {t.setAllNg}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {event.dates.map((date) => {
                    const current = responses[date.id] ?? "maybe";
                    return (
                      <div
                        key={date.id}
                        className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-white px-4 py-3 sm:flex-row sm:items-center"
                      >
                        <FormattedDateLabel label={date.label} />
                        <div className="grid grid-cols-3 gap-2 sm:flex">
                          <button
                            type="button"
                            onClick={() =>
                              setResponses((prev) => ({
                                ...prev,
                                [date.id]: "ok",
                              }))
                            }
                            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold transition-all active:scale-95 ${
                              current === "ok"
                                ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                                : "border-emerald-200 bg-emerald-50/40 text-emerald-700 hover:bg-emerald-50"
                            }`}
                          >
                            <Circle className="h-3.5 w-3.5" strokeWidth={2.8} />
                            <span>{t.statusOk}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setResponses((prev) => ({
                                ...prev,
                                [date.id]: "maybe",
                              }))
                            }
                            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold transition-all active:scale-95 ${
                              current === "maybe"
                                ? "border-amber-500 bg-amber-500 text-white shadow-xs"
                                : "border-amber-200 bg-amber-50/40 text-amber-600 hover:bg-amber-50"
                            }`}
                          >
                            <Triangle
                              className="h-3.5 w-3.5"
                              strokeWidth={2.6}
                            />
                            <span>{t.statusMaybe}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setResponses((prev) => ({
                                ...prev,
                                [date.id]: "ng",
                              }))
                            }
                            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold transition-all active:scale-95 ${
                              current === "ng"
                                ? "border-slate-500 bg-slate-500 text-white shadow-xs"
                                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={2.8} />
                            <span>{t.statusNg}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Comment */}
              <div>
                <label
                  htmlFor="participant-comment"
                  className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700"
                >
                  <span>{t.commentLabel}</span>
                  <span className="font-normal text-slate-400">
                    {t.memoOptional}
                  </span>
                </label>
                <input
                  id="participant-comment"
                  type="text"
                  maxLength={300}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={t.commentPlaceholder}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-900 transition-all outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
                >
                  {formError}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col-reverse items-center justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row">
                <div>
                  {editingParticipant && (
                    <button
                      type="button"
                      disabled={deleting || saving}
                      onClick={handleDeleteParticipant}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t.deleteParticipant}</span>
                    </button>
                  )}
                </div>

                <div className="flex w-full items-center justify-end gap-2.5 sm:w-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setFormOpen(false);
                      setEditingParticipant(null);
                    }}
                    className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={saving || deleting}
                    className="cursor-pointer rounded-xl bg-green-600 px-6 py-2.5 text-sm font-bold text-white shadow-md shadow-green-600/20 transition-all hover:bg-green-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {saving
                      ? t.saving
                      : editingParticipant
                        ? t.saveChanges
                        : t.submitAttendance}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Mobile floating quick action bar (hidden when form is open) */}
      {!formOpen && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200/90 bg-white/95 px-4 py-3 backdrop-blur-md sm:hidden">
          <div className="mx-auto flex max-w-md items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 active:scale-95"
            >
              {copied ? (
                <Check className="h-4 w-4 text-green-600" />
              ) : (
                <Copy className="h-4 w-4 text-slate-500" />
              )}
              <span>{copied ? t.copied : t.copyLink}</span>
            </button>
            <button
              type="button"
              onClick={openAddForm}
              className="flex-1 cursor-pointer rounded-xl bg-green-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-green-600/20 active:scale-[0.98]"
            >
              {t.addFormTitle}
            </button>
          </div>
        </div>
      )}

      {/* Floating toast notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast fixed bottom-20 left-1/2 z-40 flex items-center gap-2 rounded-full bg-slate-900/95 px-4 py-2.5 text-xs font-semibold text-white shadow-lg backdrop-blur-xs sm:bottom-6 sm:text-sm"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="whitespace-nowrap">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
