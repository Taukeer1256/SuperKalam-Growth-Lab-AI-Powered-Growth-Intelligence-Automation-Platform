"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Download, Pause, Play, Square, Volume2 } from "lucide-react";
import { Badge, Button } from "@/components/ui/primitives";
import { trackVoiceEvent } from "@/lib/api";
import { cn } from "@/lib/utils";

function base64ToBlobUrl(b64: string, mimeType: string): string {
  const binary = window.atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || "audio/wav" });
  return URL.createObjectURL(blob);
}

const SPEED_OPTIONS = [0.75, 1.0, 1.25, 1.5];

export function VoiceAudioPlayer({
  audioBase64,
  mimeType = "audio/wav",
  fallbackText,
  languageCode = "hi-IN",
  providerMode = "sarvam_live",
  durationSeconds = 0,
  label = "Generated Audio",
  compact = false,
  featureArea = "voice_player",
  className,
}: {
  audioBase64?: string | null;
  mimeType?: string;
  fallbackText?: string;
  languageCode?: string;
  providerMode?: string;
  durationSeconds?: number;
  label?: string;
  compact?: boolean;
  featureArea?: string;
  className?: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [browserSpeaking, setBrowserSpeaking] = useState(false);
  const [speed, setSpeed] = useState(1.0);
  const [currentTime, setCurrentTime] = useState(0);
  const [realDuration, setRealDuration] = useState(durationSeconds);

  const objectUrl = useMemo(() => {
    if (typeof window === "undefined" || !audioBase64) return null;
    try {
      return base64ToBlobUrl(audioBase64, mimeType);
    } catch {
      return null;
    }
  }, [audioBase64, mimeType]);

  useEffect(() => {
    setRealDuration(durationSeconds || 0);
    setPlaying(false);
    setCurrentTime(0);
    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [objectUrl, durationSeconds]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || !objectUrl) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      void el.play().then(() => {
        setPlaying(true);
        void trackVoiceEvent("voice_audio_played", {
          feature_area: featureArea,
          language_code: languageCode,
          speed,
        });
      });
    }
  };

  const stopAudio = () => {
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setPlaying(false);
    setCurrentTime(0);
  };

  const speakBrowserFallback = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !fallbackText) {
      return;
    }
    if (browserSpeaking) {
      window.speechSynthesis.cancel();
      setBrowserSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(fallbackText);
    utter.lang = languageCode;
    utter.rate = speed;
    utter.onend = () => setBrowserSpeaking(false);
    utter.onerror = () => setBrowserSpeaking(false);
    setBrowserSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  if (!objectUrl) {
    if (!fallbackText) return null;
    return (
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-elevated px-3 py-2 text-xs",
          className
        )}
      >
        <div className="flex items-center gap-2">
          <Volume2 className="h-3.5 w-3.5 text-coral" />
          <Badge variant="warning">
            {providerMode === "browser_fallback"
              ? "Browser Speech Fallback"
              : "Audio unavailable"}
          </Badge>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={speakBrowserFallback}
        >
          {browserSpeaking ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          <span>{browserSpeaking ? "Stop Browser Voice" : "Play Browser Fallback"}</span>
        </Button>
      </div>
    );
  }

  const pct = realDuration > 0 ? Math.min(100, (currentTime / realDuration) * 100) : 0;

  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-elevated px-3 py-2.5 space-y-2",
        className
      )}
    >
      <audio
        ref={audioRef}
        src={objectUrl}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setRealDuration(Number(d.toFixed(1)));
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
          void trackVoiceEvent("voice_audio_completed", {
            feature_area: featureArea,
            language_code: languageCode,
          });
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Button
            type="button"
            size="sm"
            variant="default"
            onClick={togglePlay}
            aria-label={playing ? `Pause ${label}` : `Play ${label}`}
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{playing ? "Pause" : compact ? "Listen" : "Play Audio"}</span>
          </Button>

          {playing && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={stopAudio}
              aria-label="Stop audio"
            >
              <Square className="h-3.5 w-3.5" />
            </Button>
          )}

          {!compact && (
            <span className="truncate text-xs font-medium text-foreground">{label}</span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-lg border border-border bg-surface p-0.5">
            {SPEED_OPTIONS.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setSpeed(rate)}
                className={cn(
                  "rounded-md px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums transition-colors",
                  speed === rate
                    ? "bg-[#39358B] text-white"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {rate}x
              </button>
            ))}
          </div>

          <a
            href={objectUrl}
            download={`growthlab-${languageCode}.wav`}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-border bg-surface px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground"
            aria-label="Download audio WAV"
          >
            <Download className="h-3 w-3" />
            {!compact && <span>WAV</span>}
          </a>
        </div>
      </div>

      {!compact && (
        <div className="flex items-center gap-2.5 text-[11px] text-muted-foreground tabular-nums">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
            <div
              className="h-full rounded-full bg-[#39358B] transition-all duration-150"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span>
            {currentTime.toFixed(1)}s / {realDuration.toFixed(1)}s
          </span>
        </div>
      )}
    </div>
  );
}
