"use client";

import Link from "next/link";
import { CalendarX2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export function EventNotFound() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
          <CalendarX2 className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
          {t.eventNotFoundTitle}
        </h1>
        <p className="mt-2 text-sm text-slate-500">{t.eventNotFoundDesc}</p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-green-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-green-600/25 transition-all hover:bg-green-700 active:scale-[0.98]"
        >
          {t.goHome}
        </Link>
      </div>
    </div>
  );
}
