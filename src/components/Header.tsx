"use client";

import Link from "next/link";
import { CalendarCheck2, Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

const LOCALE_OPTIONS: Array<{ code: Locale; label: string }> = [
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
  { code: "en", label: "EN" },
];

export function Header() {
  const { locale, setLocale, t } = useI18n();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="group flex items-center gap-2.5 text-slate-800 transition-opacity hover:opacity-90"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3fa435] text-white shadow-xs transition-transform group-hover:scale-105">
            <CalendarCheck2 className="h-4.5 w-4.5" strokeWidth={2.2} />
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold tracking-tight text-slate-800">
              {t.appName}
            </span>
            <span className="hidden text-xs font-medium text-slate-400 sm:inline">
              {t.tagline}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <div
            className="flex items-center rounded-full border border-slate-200 bg-slate-50 p-0.5 text-xs"
            role="group"
            aria-label="Language switcher"
          >
            {LOCALE_OPTIONS.map((opt) => {
              const active = locale === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLocale(opt.code)}
                  className={`cursor-pointer rounded-full px-2.5 py-1 font-medium transition-colors ${
                    active
                      ? "bg-[#3fa435] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#3fa435] hover:text-[#338a2a] sm:text-sm"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.newEventBtn}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
