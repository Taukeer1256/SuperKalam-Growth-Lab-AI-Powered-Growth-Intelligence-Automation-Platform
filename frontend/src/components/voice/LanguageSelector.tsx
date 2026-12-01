"use client";

import React from "react";
import { Globe, Info } from "lucide-react";
import { Select } from "@/components/ui/primitives";
import { VoiceLanguageItem } from "@/lib/api";
import { cn } from "@/lib/utils";
import { DEFAULT_VOICE_LANGUAGES } from "./useVoiceConfig";

const QUICK_PILL_CODES = ["en-IN", "hi-IN", "ta-IN", "te-IN", "bn-IN", "mr-IN"];

export function LanguageSelector({
  value,
  onChange,
  languages = DEFAULT_VOICE_LANGUAGES,
  label,
  allowAutoDetect = false,
  disableUnsupportedTts = false,
  showQuickPills = false,
  id,
  className,
}: {
  value: string;
  onChange: (code: string) => void;
  languages?: VoiceLanguageItem[];
  label?: string;
  allowAutoDetect?: boolean;
  disableUnsupportedTts?: boolean;
  showQuickPills?: boolean;
  id?: string;
  className?: string;
}) {
  const selected = languages.find((l) => l.code === value);

  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <label
          htmlFor={id}
          className="flex items-center gap-1.5 text-xs font-medium text-foreground"
        >
          <Globe className="h-3.5 w-3.5 text-primary-accent" />
          <span>{label}</span>
        </label>
      )}

      {showQuickPills && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick language presets">
          {QUICK_PILL_CODES.map((code) => {
            const meta = languages.find((l) => l.code === code);
            if (!meta) return null;
            const disabled = disableUnsupportedTts && !meta.tts_supported;
            const active = value === code;
            return (
              <button
                key={code}
                type="button"
                disabled={disabled}
                onClick={() => onChange(code)}
                className={cn(
                  "rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors",
                  active
                    ? "border-[#39358B] bg-[#39358B] text-white"
                    : "border-border bg-elevated text-muted-foreground hover:bg-surface hover:text-foreground",
                  disabled && "cursor-not-allowed opacity-45"
                )}
              >
                {meta.native_name}
              </button>
            );
          })}
        </div>
      )}

      <Select
        id={id}
        aria-label={label || "Select language"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {allowAutoDetect && (
          <option value="unknown">Auto-Detect Speech (unknown)</option>
        )}
        {languages.map((lang) => {
          const disabled = disableUnsupportedTts && !lang.tts_supported;
          return (
            <option key={lang.code} value={lang.code} disabled={disabled}>
              {lang.name} · {lang.native_name} ({lang.code})
              {!lang.tts_supported ? " [STT & Translate only · no TTS]" : ""}
            </option>
          );
        })}
      </Select>

      {selected && !selected.tts_supported && (
        <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
          <Info className="mt-0.5 h-3 w-3 shrink-0 text-coral" />
          <span>{selected.tts_note}</span>
        </p>
      )}
    </div>
  );
}
