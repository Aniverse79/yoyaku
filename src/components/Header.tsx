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
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="group flex min-w-0 items-center gap-2.5 transition-opacity hover:opacity-90"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-600 text-white shadow-sm shadow-green-600/20 transition-transform group-hover:scale-105">
            <CalendarCheck2 className="h-4.5 w-4.5" strokeWidth={2.3} />
          </span>
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              {t.appName}
            </span>
            <span className="hidden rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 sm:inline-flex">
              {t.tagline}
            </span>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <div
            className="flex items-center rounded-xl bg-slate-100 p-1 text-xs"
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
                  className={`cursor-pointer rounded-lg px-2.5 py-1 font-semibold transition-all ${
                    active
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-100 active:scale-[0.98] sm:text-sm"
          >
            <Plus className="h-3.5 w-3.5 text-green-600" strokeWidth={2.6} />
            <span className="hidden sm:inline">{t.newEventBtn}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
