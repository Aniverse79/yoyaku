"use client";

import { Clock, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export interface TimePresetConfig {
  autoByWeekday: boolean;
  fixedIndex: number;
  weekdayIndex: number;
  weekendIndex: number;
}

interface TimePresetPanelProps {
  config: TimePresetConfig;
  onChange: (next: TimePresetConfig) => void;
}

export function resolveTimeForWeekday(
  weekday: number | undefined,
  config: TimePresetConfig,
  presets: {
    fixed: { label: string; value: string }[];
    weekday: { label: string; value: string }[];
    weekend: { label: string; value: string }[];
  }
): string {
  if (!config.autoByWeekday) {
    return (presets.fixed[config.fixedIndex] ?? presets.fixed[0]).value;
  }
  const isWeekend = weekday === 0 || weekday === 6;
  if (isWeekend) {
    return (presets.weekend[config.weekendIndex] ?? presets.weekend[0]).value;
  }
  return (presets.weekday[config.weekdayIndex] ?? presets.weekday[0]).value;
}

export function TimePresetPanel({ config, onChange }: TimePresetPanelProps) {
  const { t } = useI18n();

  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
      {/* Header row with Auto-by-Weekday toggle */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
          <Clock className="h-3.5 w-3.5 text-green-600" />
          <span>{t.defaultTimeLabel}</span>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={config.autoByWeekday}
          onClick={() =>
            onChange({ ...config, autoByWeekday: !config.autoByWeekday })
          }
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-all active:scale-95 ${
            config.autoByWeekday
              ? "border-green-600 bg-green-600 text-white shadow-xs shadow-green-600/20"
              : "border-slate-200 bg-white text-slate-600 hover:border-green-400 hover:text-green-700"
          }`}
        >
          <Sparkles className="h-3 w-3" />
          <span>{t.autoWeekdayToggle}</span>
          <span
            className={`ml-0.5 inline-flex h-3.5 w-6 items-center rounded-full p-0.5 transition-colors ${
              config.autoByWeekday ? "bg-white/30" : "bg-slate-200"
            }`}
          >
            <span
              className={`h-2.5 w-2.5 rounded-full bg-white shadow-2xs transition-transform ${
                config.autoByWeekday ? "translate-x-2.5" : "translate-x-0"
              }`}
            />
          </span>
        </button>
      </div>

      {/* Mode A: Fixed 3x2 Grid */}
      {!config.autoByWeekday ? (
        <div className="grid grid-cols-3 gap-2">
          {t.timePresets.map((preset, idx) => {
            const active = config.fixedIndex === idx;
            return (
              <button
                key={`${preset.label}-${idx}`}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ ...config, fixedIndex: idx })}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-all active:scale-[0.98] ${
                  active
                    ? "border-green-600 bg-green-600 text-white shadow-sm shadow-green-600/20"
                    : "border-slate-200/90 bg-white text-slate-800 hover:border-green-400 hover:bg-emerald-50/30"
                }`}
              >
                <span className="text-xs font-bold tracking-tight tabular-nums sm:text-[13px]">
                  {preset.label}
                </span>
                {preset.sublabel && (
                  <span
                    className={`mt-0.5 text-[10px] font-medium ${
                      active ? "text-emerald-100" : "text-slate-400"
                    }`}
                  >
                    {preset.sublabel}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        /* Mode B: Weekday / Weekend Auto 2-Column Grid */
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {/* Weekday Card */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                <span className="h-2 w-2 rounded-full bg-slate-400" />
                <span>{t.weekdayGroupLabel}</span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {t.weekdayTimePresets.map((preset, idx) => {
                const active = config.weekdayIndex === idx;
                return (
                  <button
                    key={`wd-${preset.label}-${idx}`}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ ...config, weekdayIndex: idx })}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border px-2 py-1.5 text-center transition-all active:scale-95 ${
                      active
                        ? "border-green-600 bg-green-600 font-bold text-white shadow-2xs"
                        : "border-slate-200 bg-slate-50/70 font-semibold text-slate-700 hover:border-green-400 hover:bg-white"
                    }`}
                  >
                    <span className="text-xs tabular-nums">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weekend Card */}
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/25 p-2.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                <span className="h-2 w-2 rounded-full bg-blue-500" />
                <span className="-ml-1 h-2 w-2 rounded-full bg-rose-500" />
                <span>{t.weekendGroupLabel}</span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {t.weekendTimePresets.map((preset, idx) => {
                const active = config.weekendIndex === idx;
                return (
                  <button
                    key={`we-${preset.label}-${idx}`}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ ...config, weekendIndex: idx })}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border px-2 py-1.5 text-center transition-all active:scale-95 ${
                      active
                        ? "border-green-600 bg-green-600 font-bold text-white shadow-2xs"
                        : "border-slate-200 bg-white font-semibold text-slate-700 hover:border-green-400"
                    }`}
                  >
                    <span className="text-xs leading-tight tabular-nums">
                      {preset.label}
                    </span>
                    {preset.sublabel && (
                      <span
                        className={`text-[9px] font-medium ${
                          active ? "text-emerald-100" : "text-slate-400"
                        }`}
                      >
                        {preset.sublabel}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
