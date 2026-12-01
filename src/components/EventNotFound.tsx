"use client";

import Link from "next/link";
import { CalendarX2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export function EventNotFound() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center bg-[#f6f7f6] px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
          <CalendarX2 className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-800">
          {t.eventNotFoundTitle}
        </h1>
        <p className="mt-2 text-sm text-slate-500">{t.eventNotFoundDesc}</p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center justify-center rounded-full bg-[#3fa435] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#338a2a]"
        >
          {t.goHome}
        </Link>
      </div>
    </div>
  );
}
