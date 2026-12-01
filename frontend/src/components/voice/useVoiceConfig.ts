"use client";

import { useCallback, useEffect, useState } from "react";
import {
  VoiceLanguageItem,
  VoiceLanguagesResponse,
  VoiceSpeakerOption,
  VoiceStatusResponse,
  apiFetch,
} from "@/lib/api";

export const DEFAULT_VOICE_LANGUAGES: VoiceLanguageItem[] = [
  { code: "en-IN", name: "English (India)", native_name: "English", region: "Pan-India", priority: true, stt_supported: true, tts_supported: true, translate_supported: true, code_mixed_supported: true, tts_note: "Full STT (saaras:v4), TTS (bulbul:v3), and translation support." },
  { code: "hi-IN", name: "Hindi", native_name: "हिन्दी", region: "North & Central India", priority: true, stt_supported: true, tts_supported: true, translate_supported: true, code_mixed_supported: true, tts_note: "Full STT, TTS, formal & Hinglish code-mixed support." },
  { code: "bn-IN", name: "Bengali", native_name: "বাংলা", region: "West Bengal & East India", priority: true, stt_supported: true, tts_supported: true, translate_supported: true, code_mixed_supported: true, tts_note: "Full STT (saaras:v4), TTS (bulbul:v3), and translation support." },
  { code: "ta-IN", name: "Tamil", native_name: "தமிழ்", region: "Tamil Nadu & Puducherry", priority: true, stt_supported: true, tts_supported: true, translate_supported: true, code_mixed_supported: true, tts_note: "Full STT (saaras:v4), TTS (bulbul:v3), and translation support." },
  { code: "te-IN", name: "Telugu", native_name: "తెలుగు", region: "Andhra Pradesh & Telangana", priority: true, stt_supported: true, tts_supported: true, translate_supported: true, code_mixed_supported: true, tts_note: "Full STT (saaras:v4), TTS (bulbul:v3), and translation support." },
  { code: "mr-IN", name: "Marathi", native_name: "मराठी", region: "Maharashtra & Goa", priority: true, stt_supported: true, tts_supported: true, translate_supported: true, code_mixed_supported: true, tts_note: "Full STT (saaras:v4), TTS (bulbul:v3), and translation support." },
  { code: "gu-IN", name: "Gujarati", native_name: "ગુજરાતી", region: "Gujarat", priority: true, stt_supported: true, tts_supported: true, translate_supported: true, code_mixed_supported: true, tts_note: "Full STT (saaras:v4), TTS (bulbul:v3), and translation support." },
  { code: "kn-IN", name: "Kannada", native_name: "ಕನ್ನಡ", region: "Karnataka", priority: true, stt_supported: true, tts_supported: true, translate_supported: true, code_mixed_supported: true, tts_note: "Full STT (saaras:v4), TTS (bulbul:v3), and translation support." },
  { code: "ml-IN", name: "Malayalam", native_name: "മലയാളം", region: "Kerala", priority: true, stt_supported: true, tts_supported: true, translate_supported: true, code_mixed_supported: true, tts_note: "Full STT (saaras:v4), TTS (bulbul:v3), and translation support." },
  { code: "pa-IN", name: "Punjabi", native_name: "ਪੰਜਾਬੀ", region: "Punjab & Chandigarh", priority: true, stt_supported: true, tts_supported: true, translate_supported: true, code_mixed_supported: true, tts_note: "Full STT (saaras:v4), TTS (bulbul:v3), and translation support." },
  { code: "od-IN", name: "Odia", native_name: "ଓଡ଼ିଆ", region: "Odisha", priority: true, stt_supported: true, tts_supported: true, translate_supported: true, code_mixed_supported: true, tts_note: "Full STT (saaras:v4), TTS (bulbul:v3), and translation support." },
  { code: "as-IN", name: "Assamese", native_name: "অসমীয়া", region: "Assam & Northeast", priority: false, stt_supported: true, tts_supported: false, translate_supported: true, code_mixed_supported: false, tts_note: "Transcription (saaras:v4) & formal translation supported; Bulbul TTS unavailable." },
  { code: "ur-IN", name: "Urdu", native_name: "اردو", region: "Pan-India", priority: false, stt_supported: true, tts_supported: false, translate_supported: true, code_mixed_supported: false, tts_note: "Transcription (saaras:v4) & formal translation supported; Bulbul TTS unavailable." },
  { code: "mai-IN", name: "Maithili", native_name: "मैथिली", region: "Bihar & Jharkhand", priority: false, stt_supported: true, tts_supported: false, translate_supported: true, code_mixed_supported: false, tts_note: "Transcription (saaras:v4) & formal translation supported; Bulbul TTS unavailable." },
];

export const DEFAULT_VOICE_SPEAKERS: VoiceSpeakerOption[] = [
  { id: "shubh", label: "Shubh", style: "Clear & balanced (Default)" },
  { id: "priya", label: "Priya", style: "Warm educational mentor" },
  { id: "aditya", label: "Aditya", style: "Crisp & articulate" },
  { id: "ritu", label: "Ritu", style: "Expressive explainer" },
  { id: "rohan", label: "Rohan", style: "Conversational study guide" },
  { id: "neha", label: "Neha", style: "Gentle revision coach" },
  { id: "rahul", label: "Rahul", style: "Formal briefing voice" },
  { id: "kavya", label: "Kavya", style: "Upbeat storytelling" },
  { id: "amit", label: "Amit", style: "Deep analytical tone" },
  { id: "ishita", label: "Ishita", style: "Clear Prelims narrator" },
  { id: "shreya", label: "Shreya", style: "Friendly campaign voice" },
  { id: "kabir", label: "Kabir", style: "Calm documentary style" },
];

export function useVoiceConfig() {
  const [status, setStatus] = useState<VoiceStatusResponse | null>(null);
  const [catalog, setCatalog] = useState<VoiceLanguagesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statusRes, langRes] = await Promise.all([
        apiFetch<VoiceStatusResponse>("/api/voice/status"),
        apiFetch<VoiceLanguagesResponse>("/api/voice/languages"),
      ]);
      setStatus(statusRes);
      setCatalog(langRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load voice configuration.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    status,
    languages: catalog?.languages || DEFAULT_VOICE_LANGUAGES,
    speakers: catalog?.speakers || DEFAULT_VOICE_SPEAKERS,
    limits: catalog?.limits,
    loading,
    error,
    refresh,
  };
}
