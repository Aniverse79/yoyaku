"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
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

/** Splits "12/24(木) 19:00~" into two clean stacked lines for column headers */
function formatDateHeaderLines(label: string): [string, string | null] {
  const idx = label.indexOf(" ");
  if (idx > 0 && idx < label.length - 1) {
    return [label.slice(0, idx), label.slice(idx + 1)];
  }
  return [label, null];
}

function StatusSymbol({ status }: { status?: AttendanceStatus }) {
  if (status === "ok") {
    return (
      <span
        className="inline-flex items-center justify-center text-[#1ca64c]"
        aria-label="Available"
      >
        <Check className="h-6 w-6" strokeWidth={3.4} />
      </span>
    );
  }
  if (status === "maybe") {
    return (
      <span
        className="inline-flex items-center justify-center text-2xl leading-none font-extrabold text-[#a7ccb2]"
        aria-label="Maybe"
      >
        ?
      </span>
    );
  }
  if (status === "ng") {
    return (
      <span
        className="inline-flex items-center justify-center text-[#dcdfe0]"
        aria-label="Unavailable"
      >
        <X className="h-6 w-6" strokeWidth={3.4} />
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
    <div className="min-h-[calc(100vh-3.5rem)] bg-white pb-28 sm:pb-20">
      {/* Top event summary section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
          {/* Just created banner */}
          {showCreatedBanner && (
            <div className="animate-fade-slide mb-5 rounded-xl border border-[#36a12d]/35 bg-[#eef8ec] p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#246b1e] sm:text-base">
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
                  className="flex-1 rounded-lg border border-[#36a12d]/30 bg-white px-3 py-2 font-mono text-xs text-slate-700 outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#36a12d] px-4 py-2 text-xs font-bold text-white transition-all hover:bg-[#2d8725] active:scale-[0.98] sm:text-sm"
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
          <div className="flex flex-col justify-between gap-3.5 sm:flex-row sm:items-start">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                {event.title}
              </h1>
              <div className="mt-2 flex items-center gap-1.5 text-sm text-slate-500">
                <Users className="h-4 w-4 text-slate-400" />
                <span>{t.respondentsCount(event.participants.length)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-all hover:border-[#36a12d] hover:text-[#287821] active:scale-[0.98] sm:px-3.5 sm:py-2 sm:text-sm"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-[#36a12d]" />
                ) : (
                  <Copy className="h-4 w-4 text-slate-400" />
                )}
                <span>{copied ? t.copied : t.copyLink}</span>
              </button>

              <Link
                href={`/e/${event.id}/edit`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] sm:px-3.5 sm:py-2 sm:text-sm"
              >
                <Pencil className="h-3.5 w-3.5 text-slate-400" />
                <span>{t.editEvent}</span>
              </Link>
            </div>
          </div>

          {event.memo && (
            <div className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-600 sm:text-base">
              {event.memo}
            </div>
          )}

          {/* Confirmed Schedule Banner */}
          {confirmedDate && (
            <div className="animate-pop mt-5 overflow-hidden rounded-2xl border border-[#36a12d]/40 bg-gradient-to-br from-[#eef9f0] via-white to-[#f2fbf3] p-4 shadow-xs sm:p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#36a12d] px-2.5 py-0.5 text-xs font-bold text-white shadow-2xs">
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
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#36a12d] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-all hover:bg-[#2d8725] hover:shadow-sm active:scale-[0.98] sm:text-sm"
                  >
                    <CalendarPlus className="h-4 w-4" />
                    <span>{t.addToGoogleCalendar}</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                  </a>

                  <button
                    type="button"
                    onClick={handleDownloadIcs}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#36a12d]/35 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#236a1c] transition-all hover:bg-[#eef8ec] active:scale-[0.98] sm:text-sm"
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
      <section className="mx-auto max-w-5xl px-4 pt-6 sm:px-6 sm:pt-7">
        {/* Heading + Switch rows and columns button */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-slate-800 sm:text-xl">
            {t.dateProposalsHeading}
          </h2>

          <button
            type="button"
            onClick={() =>
              setLayoutMode((prev) =>
                prev === "attendeeRows" ? "dateRows" : "attendeeRows"
              )
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-[#f0f1f0] px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-[#e5e7e6] active:scale-[0.98] sm:text-sm"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-slate-500" />
            <span>{t.switchRowsCols}</span>
          </button>
        </div>

        <p className="mb-4 text-xs text-slate-500 sm:text-sm">
          • {t.clickNameHint}
        </p>

        {/* Matrix Table */}
        <div className="overflow-hidden border border-slate-200 bg-white">
          <div className="table-scroll overflow-x-auto">
            {layoutMode === "attendeeRows" ? (
              /* MODE 1 (DEFAULT): Attendees in rows, Dates in columns, Comment on the right */
              <table className="w-full border-collapse text-center text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#f4f5f4]">
                    <th className="sticky left-0 z-10 min-w-[96px] border-r border-slate-200 bg-[#f4f5f4] px-3 py-3 font-bold text-slate-700 sm:min-w-[120px]">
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
                      const [line1, line2] = formatDateHeaderLines(date.label);
                      const colHeaderBg = isConfirmed
                        ? "bg-[#e3f6e6]"
                        : "bg-[#f4f5f4]";

                      return (
                        <th
                          key={date.id}
                          className={`min-w-[84px] border-r border-slate-200 px-2.5 py-2.5 align-middle font-bold text-slate-700 sm:min-w-[106px] ${colHeaderBg}`}
                        >
                          <div className="flex flex-col items-center gap-1">
                            <div className="leading-snug text-xs sm:text-sm">
                              <div>{line1}</div>
                              {line2 && (
                                <div className="font-semibold text-slate-600">
                                  {line2}
                                </div>
                              )}
                            </div>

                            {event.participants.length > 0 && (
                              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                                <span className="text-[#1ca64c]">
                                  ✓{stat.ok}
                                </span>
                                <span className="text-[#7ca889]">
                                  ?{stat.maybe}
                                </span>
                                <span className="text-slate-400">
                                  ×{stat.ng}
                                </span>
                              </div>
                            )}

                            {isConfirmed ? (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#36a12d] px-2 py-0.5 text-[10px] font-bold text-white">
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
                                className="cursor-pointer rounded border border-slate-300/80 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 transition-colors hover:border-[#36a12d] hover:bg-[#eef8ec] hover:text-[#236f1c] disabled:opacity-40"
                              >
                                {t.confirmThisDate}
                              </button>
                            )}
                          </div>
                        </th>
                      );
                    })}
                    <th className="min-w-[130px] bg-[#f4f5f4] px-3 py-3 font-bold text-slate-700 sm:min-w-[180px]">
                      {t.commentRow}
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {event.participants.map((p) => (
                    <tr
                      key={p.id}
                      className="border-b border-slate-200 last:border-b-0"
                    >
                      <td className="sticky left-0 z-10 border-r border-slate-200 bg-[#f7f8f7] px-3 py-3.5 font-bold">
                        <button
                          type="button"
                          onClick={() => openEditForm(p)}
                          title={t.editFormTitle(p.name)}
                          className="w-full cursor-pointer break-words text-[#9a6b2f] underline-offset-2 transition-colors hover:text-[#6f4b1d] hover:underline"
                        >
                          {p.name}
                        </button>
                      </td>
                      {event.dates.map((date) => {
                        const stat = dateStats.get(date.id);
                        const isConfirmed = date.id === event.confirmedDateId;
                        const cellBg = isConfirmed
                          ? "bg-[#e3f6e6]"
                          : stat?.isBest
                            ? "bg-[#eef9f0]"
                            : "bg-white";
                        return (
                          <td
                            key={`${p.id}-${date.id}`}
                            className={`border-r border-slate-200 px-2.5 py-3.5 ${cellBg}`}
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
                  <tr className="border-b border-slate-200 bg-[#f4f5f4]">
                    <th className="sticky left-0 z-10 min-w-[175px] border-r border-slate-200 bg-[#f4f5f4] px-4 py-3 text-left font-bold text-slate-700 sm:min-w-[205px]">
                      {t.scheduleColumn}
                    </th>
                    <th className="w-12 border-r border-slate-200 px-2 py-3 font-bold text-slate-700">
                      ✓
                    </th>
                    <th className="w-12 border-r border-slate-200 px-2 py-3 font-bold text-slate-700">
                      ?
                    </th>
                    <th className="w-12 border-r border-slate-200 px-2 py-3 font-bold text-slate-700">
                      X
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
                              ? "shadow-[inset_4px_0_0_0_#36a12d]"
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
                                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#36a12d] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                    <CheckCircle2 className="h-2.5 w-2.5" />
                                    <span>{t.confirmedBadge}</span>
                                  </span>
                                ) : (
                                  stat.isBest && (
                                    <span className="rounded-full bg-[#36a12d]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#247a1c]">
                                      {t.bestDateBadge}
                                    </span>
                                  )
                                )}
                              </div>

                              {event.participants.length > 0 && (
                                <div className="mt-1.5 h-1 w-full max-w-[110px] overflow-hidden rounded-full bg-slate-200/70">
                                  <div
                                    className="h-full rounded-full bg-[#36a12d] transition-all duration-300"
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
                                className="shrink-0 cursor-pointer rounded border border-slate-200 bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-slate-500 transition-all hover:border-[#36a12d] hover:bg-[#eef8ec] hover:text-[#236f1c] disabled:opacity-40"
                              >
                                {t.confirmThisDate}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="border-r border-slate-200 px-2 py-3.5 font-semibold text-slate-700">
                          {stat.ok}
                        </td>
                        <td className="border-r border-slate-200 px-2 py-3.5 font-medium text-slate-600">
                          {stat.maybe}
                        </td>
                        <td className="border-r border-slate-200 px-2 py-3.5 font-medium text-slate-600">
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

                  <tr className="bg-white">
                    <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-4 py-3.5 text-left font-bold text-slate-700">
                      {t.commentRow}
                    </td>
                    <td className="border-r border-slate-200 px-2 py-3.5" />
                    <td className="border-r border-slate-200 px-2 py-3.5" />
                    <td className="border-r border-slate-200 px-2 py-3.5" />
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
            )}
          </div>

          {event.participants.length === 0 && (
            <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-5 text-center text-xs text-slate-500 sm:text-sm">
              {t.noResponsesYet}
            </div>
          )}
        </div>

        {/* Clean centered Download the table strip (just like Chouseisan mobile view) */}
        <div className="mt-5 border-y border-slate-200 py-3.5 text-center">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex cursor-pointer items-center justify-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-[#287821]"
          >
            <Download className="h-4 w-4 text-slate-400" />
            <span>{t.downloadTable}</span>
          </button>
        </div>

        {/* Big circular Chouseisan-style green Add Attendance button */}
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={openAddForm}
            className="flex h-36 w-36 cursor-pointer flex-col items-center justify-center rounded-full bg-[#4ca635] text-center text-lg leading-tight font-bold text-white shadow-md ring-4 ring-[#4ca635]/15 transition-all hover:scale-[1.04] hover:bg-[#3d8d29] hover:shadow-lg active:scale-[0.97] sm:h-40 sm:w-40"
          >
            <span>{t.addAttendanceLine1}</span>
            <span>{t.addAttendanceLine2}</span>
          </button>
        </div>

        {/* Attendance Add / Edit Form */}
        {formOpen && (
          <div
            ref={formRef}
            className="animate-fade-slide mx-auto mt-9 max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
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
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 transition-colors outline-none focus:border-[#36a12d] focus:ring-2 focus:ring-[#36a12d]/15"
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
                                ? "border-[#36a12d] bg-[#36a12d] text-white shadow-xs"
                                : "border-slate-200 bg-white text-slate-500 hover:border-[#36a12d]/50 hover:text-[#287821]"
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
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 transition-colors outline-none focus:border-[#36a12d] focus:ring-2 focus:ring-[#36a12d]/15"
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
                    className="cursor-pointer rounded-lg bg-[#36a12d] px-6 py-2.5 text-sm font-bold text-white shadow-xs transition-all hover:bg-[#2d8725] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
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
                <Check className="h-4 w-4 text-[#36a12d]" />
              ) : (
                <Copy className="h-4 w-4 text-slate-500" />
              )}
              <span>{copied ? t.copied : t.copyLink}</span>
            </button>
            <button
              type="button"
              onClick={openAddForm}
              className="flex-1 cursor-pointer rounded-xl bg-[#36a12d] px-4 py-2.5 text-sm font-bold text-white shadow-xs active:scale-[0.98]"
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
