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
    <header className="sticky top-0 z-30 bg-[#36a12d] text-white shadow-xs">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="group flex items-center gap-2 text-white transition-opacity hover:opacity-95"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/18 text-white transition-transform group-hover:scale-105">
            <CalendarCheck2 className="h-4.5 w-4.5" strokeWidth={2.3} />
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-extrabold tracking-tight text-white">
              {t.appName}
            </span>
            <span className="hidden text-xs font-medium text-white/80 sm:inline">
              {t.tagline}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <div
            className="flex items-center rounded-full bg-black/15 p-0.5 text-xs"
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
                  className={`cursor-pointer rounded-full px-2.5 py-1 font-semibold transition-colors ${
                    active
                      ? "bg-white text-[#277b20] shadow-xs"
                      : "text-white/90 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#277b20] shadow-2xs transition-all hover:bg-[#f2fbf1] active:scale-95 sm:text-sm"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
            <span className="hidden sm:inline">{t.newEventBtn}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
