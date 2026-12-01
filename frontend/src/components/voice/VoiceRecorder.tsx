"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square, X } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { TranscribeResponse, apiUploadForm, getVoiceSessionId } from "@/lib/api";
import { cn } from "@/lib/utils";

function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return "";
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function VoiceRecorder({
  languageCode,
  mode = "transcribe",
  maxSeconds = 25,
  compact = false,
  disabled = false,
  sarvamAvailable = true,
  buttonLabel = "Speak",
  onTranscribed,
  onError,
}: {
  languageCode: string;
  mode?: "transcribe" | "translate" | "verbatim" | "translit" | "codemix";
  maxSeconds?: number;
  compact?: boolean;
  disabled?: boolean;
  sarvamAvailable?: boolean;
  buttonLabel?: string;
  onTranscribed: (result: TranscribeResponse) => void;
  onError?: (message: string) => void;
}) {
  const [state, setState] = useState<"idle" | "recording" | "uploading">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const animRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const cancelledRef = useRef(false);

  const cleanupMedia = useCallback(() => {
    if (animRef.current !== null) {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    recorderRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      cleanupMedia();
    };
  }, [cleanupMedia]);

  const drawFlatCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "rgba(156, 160, 178, 0.35)";
    const bars = 28;
    const step = width / bars;
    for (let i = 0; i < bars; i++) {
      ctx.fillRect(i * step + 2, height / 2 - 2, Math.max(3, step - 4), 4);
    }
  }, []);

  useEffect(() => {
    if (state === "idle" && !compact) {
      drawFlatCanvas();
    }
  }, [state, compact, drawFlatCanvas]);

  const reportError = (msg: string) => {
    setLocalError(msg);
    onError?.(msg);
  };

  const stopRecording = useCallback((cancel = false) => {
    cancelledRef.current = cancel;
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    } else {
      cleanupMedia();
      setState("idle");
    }
  }, [cleanupMedia]);

  const startRecording = async () => {
    setLocalError(null);
    if (!sarvamAvailable) {
      reportError("SARVAM_API_KEY is not active on the backend. Type your message below instead.");
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      reportError("Browser audio recording is unavailable here. Please upload a .wav/.mp3/.webm clip or enter text directly.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      cancelledRef.current = false;

      const mimeType = pickRecorderMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      // Live Web Audio analyser waveform (active only during live capture)
      if (!compact && typeof AudioContext !== "undefined") {
        const audioCtx = new AudioContext();
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const freq = new Uint8Array(analyser.frequencyBinCount);

        const renderFrame = () => {
          const canvas = canvasRef.current;
          if (!canvas || !audioCtxRef.current) return;
          const ctx = canvas.getContext("2d");
          if (!ctx) return;
          analyser.getByteFrequencyData(freq);
          const { width, height } = canvas;
          ctx.clearRect(0, 0, width, height);
          const bars = 28;
          const step = width / bars;
          for (let i = 0; i < bars; i++) {
            const val = freq[i % freq.length] / 255;
            const barH = Math.max(4, val * (height - 8));
            ctx.fillStyle = val > 0.45 ? "#FF9276" : "#39358B";
            ctx.fillRect(i * step + 2, (height - barH) / 2, Math.max(3, step - 4), barH);
          }
          animRef.current = requestAnimationFrame(renderFrame);
        };
        animRef.current = requestAnimationFrame(renderFrame);
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const wasCancelled = cancelledRef.current;
        const recordedMime = recorder.mimeType || mimeType || "audio/webm";
        const recordedChunks = [...chunksRef.current];
        cleanupMedia();

        if (wasCancelled || recordedChunks.length === 0) {
          setState("idle");
          setElapsed(0);
          return;
        }

        const ext = recordedMime.includes("mp4")
          ? "m4a"
          : recordedMime.includes("ogg")
          ? "ogg"
          : "webm";
        const blob = new Blob(recordedChunks, { type: recordedMime });
        if (blob.size < 120) {
          setState("idle");
          reportError("Recording was too short. Hold and speak cleanly for at least 1 second.");
          return;
        }

        setState("uploading");
        try {
          const form = new FormData();
          form.append("file", blob, `mic-recording.${ext}`);
          form.append("language_code", languageCode || "hi-IN");
          form.append("mode", mode);
          form.append("session_id", getVoiceSessionId());
          const result = await apiUploadForm<TranscribeResponse>("/api/voice/transcribe", form);
          if (result.warning && !result.transcript) {
            setLocalError(result.warning);
          }
          onTranscribed(result);
        } catch (err) {
          reportError(err instanceof Error ? err.message : "Transcription request failed.");
        } finally {
          setState("idle");
          setElapsed(0);
        }
      };

      recorder.start(250);
      setElapsed(0);
      setState("recording");

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAt) / 1000);
        setElapsed(secs);
        if (secs >= maxSeconds) {
          stopRecording(false);
        }
      }, 250);
    } catch (err) {
      cleanupMedia();
      setState("idle");
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        reportError("Microphone permission denied. Enable mic access in browser settings or type/upload audio instead.");
      } else {
        reportError("Microphone device could not be accessed. Use text input or audio upload instead.");
      }
    }
  };

  if (compact) {
    return (
      <div className="inline-flex flex-col gap-1">
        <div className="inline-flex items-center gap-1.5">
          {state === "recording" ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="coral"
                onClick={() => stopRecording(false)}
                aria-label="Stop recording"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop ({formatTimer(elapsed)})</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => stopRecording(true)}
                aria-label="Cancel recording"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={disabled || state === "uploading"}
              onClick={startRecording}
              aria-label={buttonLabel}
            >
              {state === "uploading" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Mic className="h-3.5 w-3.5 text-[#39358B] dark:text-[#938DFC]" />
              )}
              <span>{state === "uploading" ? "Transcribing..." : buttonLabel}</span>
            </Button>
          )}
        </div>
        {localError && <span className="text-[11px] text-destructive">{localError}</span>}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-elevated p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {state === "recording" ? (
            <button
              type="button"
              onClick={() => stopRecording(false)}
              aria-label="Stop voice recording"
              className="flex h-12 w-12 items-center justify-center rounded-full bg-coral text-white shadow-soft transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Square className="h-4 w-4 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              disabled={disabled || state === "uploading"}
              onClick={startRecording}
              aria-label="Start voice recording"
              className={cn(
                "flex h-12 w-12 items-center justify-center rounded-full bg-[#39358B] text-white shadow-soft transition-all hover:bg-[#302C78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              )}
            >
              {state === "uploading" ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Mic className="h-5 w-5" />
              )}
            </button>
          )}

          <div>
            <div className="text-sm font-medium text-foreground">
              {state === "recording"
                ? "Listening... click Stop when finished"
                : state === "uploading"
                ? "Transcribing via Sarvam saaras:v4..."
                : buttonLabel}
            </div>
            <div className="text-xs text-muted-foreground tabular-nums">
              {state === "recording"
                ? `${formatTimer(elapsed)} / ${formatTimer(maxSeconds)} max`
                : `Explicit mic capture only · Auto-stops at ${maxSeconds}s`}
            </div>
          </div>
        </div>

        {state === "recording" && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => stopRecording(true)}
          >
            <X className="h-3.5 w-3.5" /> Cancel
          </Button>
        )}
      </div>

      <canvas
        ref={canvasRef}
        width={420}
        height={44}
        aria-label={state === "recording" ? "Live microphone input waveform" : "Idle microphone indicator"}
        className="h-11 w-full rounded-xl bg-surface border border-border/80 px-2"
      />

      {localError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {localError}
        </div>
      )}
    </div>
  );
}
