"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck2,
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  HelpCircle,
  Pencil,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  buildGoogleCalendarUrl,
  buildIcsContent,
} from "@/lib/calendar-export";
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
        className="inline-flex items-center justify-center text-[#1aa34a]"
        aria-label="Available"
      >
        <Check className="h-6 w-6" strokeWidth={3.2} />
      </span>
    );
  }
  if (status === "maybe") {
    return (
      <span
        className="inline-flex items-center justify-center text-2xl font-extrabold text-[#93bfa1]"
        aria-label="Maybe"
      >
        ?
      </span>
    );
  }
  if (status === "ng") {
    return (
      <span
        className="inline-flex items-center justify-center text-[#d2d7d5]"
        aria-label="Unavailable"
      >
        <X className="h-6 w-6" strokeWidth={3.2} />
      </span>
    );
  }
  return <span className="text-sm text-slate-300">—</span>;
}

export function EventView({ initialEvent, justCreated = false }: EventViewProps) {
  const { t } = useI18n();
  const [event, setEvent] = useState<EventDetail>(initialEvent);
  const [showCreatedBanner, setShowCreatedBanner] = useState(justCreated);
  const [shareUrl, setShareUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmingDateId, setConfirmingDateId] = useState<number | null>(null);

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
    const headerRow = [
      t.scheduleColumn,
      "✓",
      "?",
      "X",
      ...event.participants.map((p) => p.name),
    ];

    const symbolForCsv = (st?: AttendanceStatus) => {
      if (st === "ok") return "○";
      if (st === "maybe") return "△";
      if (st === "ng") return "×";
      return "-";
    };

    const dateRows = event.dates.map((date) => {
      const st = dateStats.get(date.id) ?? { ok: 0, maybe: 0, ng: 0 };
      const prefix = date.id === event.confirmedDateId ? "★ " : "";
      return [
        `${prefix}${date.label}`,
        String(st.ok),
        String(st.maybe),
        String(st.ng),
        ...event.participants.map((p) => symbolForCsv(p.responses[date.id])),
      ];
    });

    const commentRow = [
      t.commentRow,
      "",
      "",
      "",
      ...event.participants.map((p) => p.comment),
    ];

    const lines = [headerRow, ...dateRows, commentRow].map((row) =>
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
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#f6f7f6] pb-28 sm:pb-20">
      {/* Top white event summary section */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-7 sm:px-6 sm:py-10">
          {/* Just created banner */}
          {showCreatedBanner && (
            <div className="animate-fade-slide mb-6 rounded-xl border border-[#3fa435]/35 bg-[#eef8ec] p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#276d20] sm:text-base">
                    {t.createdBannerTitle}
                  </h2>
                  <p className="mt-1 text-xs text-[#376b31] sm:text-sm">
                    {t.createdBannerDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreatedBanner(false)}
                  className="cursor-pointer rounded-md p-1 text-[#2f7d27]/60 hover:bg-white/60 hover:text-[#2f7d27]"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 rounded-lg border border-[#3fa435]/30 bg-white px-3 py-2 font-mono text-xs text-slate-700 outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#3fa435] px-4 py-2 text-xs font-bold text-white transition-all hover:bg-[#338a2a] active:scale-[0.98] sm:text-sm"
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
          )}

          {/* Event header */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                {event.title}
              </h1>
              <div className="mt-2.5 flex items-center gap-1.5 text-sm text-slate-500">
                <Users className="h-4 w-4 text-slate-400" />
                <span>{t.respondentsCount(event.participants.length)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-all hover:border-[#3fa435] hover:text-[#2e7d26] active:scale-[0.98] sm:text-sm"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-[#3fa435]" />
                ) : (
                  <Copy className="h-4 w-4 text-slate-400" />
                )}
                <span>{copied ? t.copied : t.copyLink}</span>
              </button>

              <Link
                href={`/e/${event.id}/edit`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] sm:text-sm"
              >
                <Pencil className="h-3.5 w-3.5 text-slate-400" />
                <span>{t.editEvent}</span>
              </Link>
            </div>
          </div>

          {event.memo && (
            <div className="mt-5 whitespace-pre-wrap text-sm leading-relaxed text-slate-600 sm:text-base">
              {event.memo}
            </div>
          )}

          {/* Confirmed Schedule Banner */}
          {confirmedDate && (
            <div className="animate-pop mt-6 overflow-hidden rounded-2xl border border-[#3fa435]/40 bg-gradient-to-br from-[#eef9f0] via-white to-[#f2fbf3] p-5 shadow-xs sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#3fa435] px-2.5 py-0.5 text-xs font-bold text-white shadow-2xs">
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

                  <p className="text-xl font-extrabold tracking-tight text-[#1e6817] sm:text-2xl">
                    {confirmedDate.label}
                  </p>

                  {confirmedStat && event.participants.length > 0 && (
                    <p className="text-xs font-medium text-[#36722f] sm:text-sm">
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
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3fa435] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-all hover:bg-[#338a2a] hover:shadow-sm active:scale-[0.98] sm:text-sm"
                  >
                    <CalendarPlus className="h-4 w-4" />
                    <span>{t.addToGoogleCalendar}</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                  </a>

                  <button
                    type="button"
                    onClick={handleDownloadIcs}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#3fa435]/35 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#236a1c] transition-all hover:bg-[#eef8ec] active:scale-[0.98] sm:text-sm"
                  >
                    <CalendarCheck2 className="h-4 w-4" />
                    <span>{t.downloadIcs}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Date Proposals / Attendance Table section */}
      <section className="mx-auto max-w-5xl px-4 pt-7 sm:px-6 sm:pt-8">
        <div className="mb-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-block h-5 w-1 rounded-xs bg-slate-600" />
              <h2 className="text-lg font-bold text-slate-700">
                {t.dateProposalsHeading}
              </h2>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 sm:text-sm">
              • {t.clickNameHint}
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 self-start rounded-lg border border-slate-300 bg-[#eceeed] px-3.5 py-2 text-xs font-medium text-slate-700 transition-all hover:bg-[#e1e4e2] active:scale-[0.98] sm:self-auto sm:text-sm"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            <span>{t.downloadTable}</span>
          </button>
        </div>

        {/* Mobile swipe hint */}
        {event.participants.length >= 3 && (
          <p className="mb-2 text-[11px] font-medium text-slate-400 sm:hidden">
            ← {t.scrollTableHint} →
          </p>
        )}

        {/* Matrix table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="table-scroll overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-center text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80">
                  <th className="sticky left-0 z-10 min-w-[175px] border-r border-slate-200 bg-slate-50 px-4 py-3 text-left font-bold text-slate-700 sm:min-w-[205px]">
                    {t.scheduleColumn}
                  </th>
                  <th className="w-14 border-r border-slate-200 px-2.5 py-3 font-bold text-slate-700 sm:w-16">
                    ✓
                  </th>
                  <th className="w-14 border-r border-slate-200 px-2.5 py-3 font-bold text-slate-700 sm:w-16">
                    ?
                  </th>
                  <th className="w-14 border-r border-slate-200 px-2.5 py-3 font-bold text-slate-700 sm:w-16">
                    X
                  </th>
                  {event.participants.map((p) => (
                    <th
                      key={p.id}
                      className="min-w-[88px] max-w-[140px] border-r border-slate-200 px-3 py-3 font-bold last:border-r-0"
                    >
                      <button
                        type="button"
                        onClick={() => openEditForm(p)}
                        title={t.editFormTitle(p.name)}
                        className="w-full cursor-pointer truncate text-[#9a6b2f] underline-offset-2 transition-colors hover:text-[#6f4b1d] hover:underline"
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
                    ? "bg-[#e3f6e6]"
                    : stat.isBest
                      ? "bg-[#eef9f0]"
                      : "bg-white hover:bg-slate-50/50";
                  const stickyBg = isConfirmed
                    ? "bg-[#e3f6e6]"
                    : stat.isBest
                      ? "bg-[#eef9f0]"
                      : "bg-white";

                  return (
                    <tr
                      key={date.id}
                      className={`group border-b border-slate-200 transition-colors ${rowBg}`}
                    >
                      <td
                        className={`sticky left-0 z-10 border-r border-slate-200 px-4 py-3 text-left font-bold text-slate-700 ${stickyBg} ${
                          isConfirmed
                            ? "shadow-[inset_4px_0_0_0_#3fa435]"
                            : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="leading-snug whitespace-pre-line">
                                {date.label}
                              </span>
                              {isConfirmed ? (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#3fa435] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  <CheckCircle2 className="h-2.5 w-2.5" />
                                  <span>{t.confirmedBadge}</span>
                                </span>
                              ) : (
                                stat.isBest && (
                                  <span className="rounded-full bg-[#3fa435]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#247a1c]">
                                    {t.bestDateBadge}
                                  </span>
                                )
                              )}
                            </div>

                            {/* Mini attendance ratio bar */}
                            {event.participants.length > 0 && (
                              <div className="mt-1.5 h-1 w-full max-w-[110px] overflow-hidden rounded-full bg-slate-200/70">
                                <div
                                  className="h-full rounded-full bg-[#3fa435] transition-all duration-300"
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
                              className="shrink-0 cursor-pointer rounded-md border border-slate-200 bg-white/90 px-2 py-1 text-[11px] font-semibold text-slate-500 transition-all hover:border-[#3fa435] hover:bg-[#eef8ec] hover:text-[#236f1c] sm:opacity-70 sm:group-hover:opacity-100 disabled:opacity-40"
                            >
                              {t.confirmThisDate}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="border-r border-slate-200 px-2.5 py-3.5 font-semibold text-slate-700">
                        {stat.ok}
                      </td>
                      <td className="border-r border-slate-200 px-2.5 py-3.5 font-medium text-slate-600">
                        {stat.maybe}
                      </td>
                      <td className="border-r border-slate-200 px-2.5 py-3.5 font-medium text-slate-600">
                        {stat.ng}
                      </td>
                      {event.participants.map((p) => (
                        <td
                          key={`${date.id}-${p.id}`}
                          className="border-r border-slate-200 px-3 py-3.5 last:border-r-0"
                        >
                          <StatusSymbol status={p.responses[date.id]} />
                        </td>
                      ))}
                    </tr>
                  );
                })}

                {/* Comment row */}
                <tr className="bg-white">
                  <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-4 py-3.5 text-left font-bold text-slate-700">
                    {t.commentRow}
                  </td>
                  <td className="border-r border-slate-200 px-2.5 py-3.5" />
                  <td className="border-r border-slate-200 px-2.5 py-3.5" />
                  <td className="border-r border-slate-200 px-2.5 py-3.5" />
                  {event.participants.map((p) => (
                    <td
                      key={`comment-${p.id}`}
                      className="max-w-[150px] border-r border-slate-200 px-2.5 py-3 align-top text-xs leading-relaxed break-words whitespace-pre-wrap text-slate-600 last:border-r-0"
                    >
                      {p.comment || ""}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          {event.participants.length === 0 && (
            <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-4 text-center text-xs text-slate-500 sm:text-sm">
              {t.noResponsesYet}
            </div>
          )}
        </div>

        {/* Big circular Chouseisan-style green Add Attendance button */}
        <div className="mt-9 flex justify-center">
          <button
            type="button"
            onClick={openAddForm}
            className="flex h-40 w-40 cursor-pointer flex-col items-center justify-center rounded-full bg-[#3fa435] text-center text-lg leading-tight font-bold text-white shadow-md ring-4 ring-[#3fa435]/15 transition-all hover:scale-[1.04] hover:bg-[#338a2a] hover:shadow-lg hover:ring-[#3fa435]/25 active:scale-[0.97]"
          >
            <span>{t.addAttendanceLine1}</span>
            <span>{t.addAttendanceLine2}</span>
          </button>
        </div>

        {/* Attendance Add / Edit Form */}
        {formOpen && (
          <div
            ref={formRef}
            className="animate-fade-slide mx-auto mt-10 max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
              <h3 className="text-base font-bold text-slate-800">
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
                className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                aria-label="Close form"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-6 p-5 sm:p-6">
              {/* Name */}
              <div>
                <label
                  htmlFor="participant-name"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  {t.nameLabel}
                  <span className="ml-1 text-rose-500">*</span>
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
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 transition-colors outline-none focus:border-[#3fa435] focus:ring-2 focus:ring-[#3fa435]/15"
                />
              </div>

              {/* Availability per date */}
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-700">
                    {t.availabilityLabel}
                  </span>
                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setAllStatus("ok")}
                      className="cursor-pointer rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 active:scale-95"
                    >
                      {t.setAllOk}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllStatus("maybe")}
                      className="cursor-pointer rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-700 transition-colors hover:bg-amber-100 active:scale-95"
                    >
                      {t.setAllMaybe}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllStatus("ng")}
                      className="cursor-pointer rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 font-semibold text-slate-600 transition-colors hover:bg-slate-200 active:scale-95"
                    >
                      {t.setAllNg}
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {event.dates.map((date) => {
                    const current = responses[date.id] ?? "maybe";
                    return (
                      <div
                        key={date.id}
                        className="flex flex-col justify-between gap-2.5 px-4 py-3 sm:flex-row sm:items-center"
                      >
                        <span className="text-sm font-semibold text-slate-700">
                          {date.label}
                        </span>
                        <div className="grid grid-cols-3 gap-2 sm:flex">
                          <button
                            type="button"
                            onClick={() =>
                              setResponses((prev) => ({
                                ...prev,
                                [date.id]: "ok",
                              }))
                            }
                            className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border px-3.5 py-2.5 text-xs font-bold transition-all active:scale-95 sm:py-2 ${
                              current === "ok"
                                ? "border-[#3fa435] bg-[#3fa435] text-white shadow-xs"
                                : "border-slate-200 bg-white text-slate-500 hover:border-[#3fa435]/50 hover:text-[#2e7d26]"
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={3} />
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
                            className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border px-3.5 py-2.5 text-xs font-bold transition-all active:scale-95 sm:py-2 ${
                              current === "maybe"
                                ? "border-amber-500 bg-amber-500 text-white shadow-xs"
                                : "border-slate-200 bg-white text-slate-500 hover:border-amber-400 hover:text-amber-600"
                            }`}
                          >
                            <HelpCircle className="h-3.5 w-3.5" />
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
                            className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border px-3.5 py-2.5 text-xs font-bold transition-all active:scale-95 sm:py-2 ${
                              current === "ng"
                                ? "border-slate-500 bg-slate-500 text-white shadow-xs"
                                : "border-slate-200 bg-white text-slate-500 hover:border-slate-400 hover:text-slate-700"
                            }`}
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={3} />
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
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  {t.commentLabel}{" "}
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
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 transition-colors outline-none focus:border-[#3fa435] focus:ring-2 focus:ring-[#3fa435]/15"
                />
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700"
                >
                  {formError}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col-reverse items-center justify-between gap-3 pt-2 sm:flex-row">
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

                <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setFormOpen(false);
                      setEditingParticipant(null);
                    }}
                    className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={saving || deleting}
                    className="cursor-pointer rounded-lg bg-[#3fa435] px-6 py-2.5 text-sm font-bold text-white shadow-xs transition-all hover:bg-[#338a2a] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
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
      </section>

      {/* Mobile floating quick action bar (hidden when form is open) */}
      {!formOpen && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200/90 bg-white/95 px-4 py-3 backdrop-blur-md sm:hidden">
          <div className="mx-auto flex max-w-md items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 active:scale-95"
            >
              {copied ? (
                <Check className="h-4 w-4 text-[#3fa435]" />
              ) : (
                <Copy className="h-4 w-4 text-slate-500" />
              )}
              <span>{copied ? t.copied : t.copyLink}</span>
            </button>
            <button
              type="button"
              onClick={openAddForm}
              className="flex-1 cursor-pointer rounded-xl bg-[#3fa435] px-4 py-2.5 text-sm font-bold text-white shadow-xs active:scale-[0.98]"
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
          className="animate-toast fixed bottom-20 left-1/2 z-40 flex items-center gap-2 rounded-full bg-slate-900/92 px-4 py-2.5 text-xs font-semibold text-white shadow-lg backdrop-blur-xs sm:bottom-6 sm:text-sm"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5ed653]" />
          <span className="whitespace-nowrap">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
