"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarCheck2, Download, Loader2, Printer, Save, Sparkles, Volume2 } from "lucide-react";
import { LanguageSelector } from "@/components/voice/LanguageSelector";
import { useVoiceConfig } from "@/components/voice/useVoiceConfig";
import { VoiceAudioPlayer } from "@/components/voice/VoiceAudioPlayer";
import { useAppContext } from "@/components/providers";
import { SynthesizeResponse, TranslateResponse, apiFetch, getVoiceSessionId } from "@/lib/api";
import { downloadTextFile } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from "@/components/ui/primitives";
import { GenerationModeBadge, PageHeader } from "@/components/ui/StateBanners";

interface StudyBlock {
  time: string;
  task: string;
  type: string;
}

interface StudyDay {
  day: number;
  focus: string;
  blocks: StudyBlock[];
}

interface StudyPlanItem {
  id: number;
  title: string;
  plan_duration_days: number;
  preparation_level: string;
  daily_hours: number;
  target_exam: string;
  preferred_subjects: string[];
  weak_topics: string[];
  assessment_score: number | null;
  weekly_objectives: string[];
  milestones: string[];
  schedule: StudyDay[];
  generation_mode: string;
  created_at: string;
}

const ALL_SUBJECTS = [
  "Indian Polity",
  "History",
  "Geography",
  "Economy",
  "Environment",
  "Science and Technology",
  "Current Affairs",
];

function StudyPlanContent() {
  const searchParams = useSearchParams();
  const { toast } = useAppContext();
  const { languages } = useVoiceConfig();
  const [audioLang, setAudioLang] = useState("hi-IN");
  const [planAudio, setPlanAudio] = useState<{ tts: SynthesizeResponse; text: string } | null>(null);
  const [dayAudioByDay, setDayAudioByDay] = useState<Record<number, { tts: SynthesizeResponse; text: string }>>({});
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const [level, setLevel] = useState("Intermediate");
  const [dailyHours, setDailyHours] = useState(6);
  const [durationDays, setDurationDays] = useState<7 | 30>(7);
  const [targetExam, setTargetExam] = useState("UPSC CSE Prelims + Mains Integrated");
  const [preferredSubjects, setPreferredSubjects] = useState<string[]>(["Indian Polity", "Economy"]);
  const [weakTopics, setWeakTopics] = useState<string[]>(["Environment", "Science and Technology"]);
  const [assessmentScore, setAssessmentScore] = useState<string>("");

  const [plans, setPlans] = useState<StudyPlanItem[]>([]);
  const [activePlan, setActivePlan] = useState<StudyPlanItem | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const scoreParam = searchParams.get("score");
    const weakParam = searchParams.get("weak");
    if (scoreParam) setAssessmentScore(scoreParam);
    if (weakParam) {
      const parsed = weakParam.split(",").map((s) => s.trim()).filter(Boolean);
      if (parsed.length > 0) setWeakTopics(parsed);
    }
  }, [searchParams]);

  const loadPlans = useCallback(async () => {
    try {
      const res = await apiFetch<StudyPlanItem[]>("/api/study-plan");
      setPlans(res);
      if (res.length > 0 && !activePlan) setActivePlan(res[0]);
    } catch {
      // ignore
    }
  }, [activePlan]);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await apiFetch<StudyPlanItem>("/api/study-plan/generate", {
        method: "POST",
        body: JSON.stringify({
          preparation_level: level,
          daily_hours: dailyHours,
          plan_duration_days: durationDays,
          preferred_subjects: preferredSubjects,
          target_exam: targetExam,
          weak_topics: weakTopics,
          assessment_score: assessmentScore ? Number(assessmentScore) : null,
        }),
      });
      setActivePlan(res);
      setPlans((prev) => [res, ...prev]);
      toast({ title: `${durationDays}-day study plan generated` });
    } catch (err) {
      toast({
        title: "Plan generation error",
        description: err instanceof Error ? err.message : "Failed",
        variant: "error",
      });
    } finally {
      setGenerating(false);
    }
  };

  const updateDayFocus = (dayIdx: number, newFocus: string) => {
    if (!activePlan) return;
    const nextSchedule = activePlan.schedule.map((d, idx) =>
      idx === dayIdx ? { ...d, focus: newFocus } : d
    );
    setActivePlan({ ...activePlan, schedule: nextSchedule });
  };

  const savePlanEdits = async () => {
    if (!activePlan) return;
    setSaving(true);
    try {
      const updated = await apiFetch<StudyPlanItem>(`/api/study-plan/${activePlan.id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: activePlan.title,
          schedule: activePlan.schedule,
        }),
      });
      setActivePlan(updated);
      setPlans((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      toast({ title: "Study plan edits saved" });
    } catch (err) {
      toast({ title: "Save failed", description: String(err), variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  const exportMarkdown = () => {
    if (!activePlan) return;
    const lines = [
      `# ${activePlan.title}`,
      `Level: ${activePlan.preparation_level} | Daily Hours: ${activePlan.daily_hours} | Target: ${activePlan.target_exam}`,
      "",
      "## Weekly Objectives",
      ...activePlan.weekly_objectives.map((o) => `- ${o}`),
      "",
      "## Milestones",
      ...activePlan.milestones.map((m) => `- ${m}`),
      "",
      "## Daily Schedule",
      ...activePlan.schedule.flatMap((d) => [
        `### Day ${d.day}: ${d.focus}`,
        ...d.blocks.map((b) => `- **${b.time}** [${b.type}]: ${b.task}`),
        "",
      ]),
    ].join("\n");
    downloadTextFile(`study-plan-${activePlan.id}.md`, mdSafe(lines), "text/markdown");
  };

  const mdSafe = (s: string) => s;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Study plan generator"
        description="Build realistic 7-day or 30-day UPSC revision schedules with built-in breaks, quizzes, and editable timeblocks."
        actions={
          plans.length > 0 ? (
            <Select
              className="w-72"
              value={activePlan?.id ?? ""}
              onChange={(e) => {
                const found = plans.find((p) => p.id === Number(e.target.value));
                if (found) setActivePlan(found);
              }}
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  #{p.id} · {p.title}
                </option>
              ))}
            </Select>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarCheck2 className="h-4 w-4 text-primary" /> Configure Schedule
            </CardTitle>
            <CardDescription>Calibrated to hours/day and diagnostic weak topics</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleGenerate} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium">Duration</label>
                  <Select
                    value={durationDays}
                    onChange={(e) => setDurationDays(Number(e.target.value) as 7 | 30)}
                    className="mt-1"
                  >
                    <option value={7}>7-Day Sprint</option>
                    <option value={30}>30-Day Roadmap</option>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium">Prep Level</label>
                  <Select value={level} onChange={(e) => setLevel(e.target.value)} className="mt-1">
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Revision">Advanced Revision</option>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium">Hours / Day</label>
                  <Input
                    type="number"
                    min={1}
                    max={14}
                    step={0.5}
                    value={dailyHours}
                    onChange={(e) => setDailyHours(Number(e.target.value) || 4)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium">Assessment % (Optional)</label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="e.g. 64"
                    value={assessmentScore}
                    onChange={(e) => setAssessmentScore(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium">Target Exam</label>
                <Input value={targetExam} onChange={(e) => setTargetExam(e.target.value)} className="mt-1" />
              </div>

              <div>
                <label className="text-xs font-medium">Weak Topics to Prioritize</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {ALL_SUBJECTS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleItem(weakTopics, setWeakTopics, s)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                        weakTopics.includes(s)
                          ? "border-coral bg-pastel-coral font-medium text-[#C95238] dark:text-[#FF9276]"
                          : "text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-medium">Preferred / Strong Subjects</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {ALL_SUBJECTS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleItem(preferredSubjects, setPreferredSubjects, s)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                        preferredSubjects.includes(s)
                          ? "border-primary bg-primary/15 font-medium text-primary"
                          : "text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <Button type="submit" disabled={generating} className="w-full">
                <Sparkles className="h-4 w-4" />
                {generating ? "Generating Plan..." : `Generate ${durationDays}-Day Plan`}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8">
          {activePlan ? (
            <>
              <CardHeader className="border-b">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <GenerationModeBadge mode={activePlan.generation_mode} />
                    <Badge variant="secondary">{activePlan.daily_hours} hrs/day</Badge>
                    <Badge variant="outline">{activePlan.plan_duration_days} days</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5 no-print">
                    <Button size="sm" variant="outline" onClick={savePlanEdits} disabled={saving}>
                      <Save className="h-3.5 w-3.5" /> Save Edits
                    </Button>
                    <Button size="sm" variant="outline" onClick={exportMarkdown}>
                      <Download className="h-3.5 w-3.5" /> .MD
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => window.print()}>
                      <Printer className="h-3.5 w-3.5" /> Print
                    </Button>
                  </div>
                </div>
                <Input
                  value={activePlan.title}
                  onChange={(e) => setActivePlan({ ...activePlan, title: e.target.value })}
                  className="mt-2 font-semibold"
                />
              </CardHeader>

              <CardContent className="space-y-5 pt-4">
                <div className="rounded-xl border border-border bg-elevated p-3 space-y-2.5 text-xs no-print">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="w-64">
                      <LanguageSelector
                        id="study-plan-audio-lang"
                        label="Multilingual Study Plan Audio"
                        value={audioLang}
                        onChange={(v) => {
                          setAudioLang(v);
                          setPlanAudio(null);
                        }}
                        languages={languages}
                        disableUnsupportedTts
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={speakingKey === "summary"}
                      onClick={async () => {
                        setSpeakingKey("summary");
                        try {
                          const summaryEn = `${activePlan.title}. ${activePlan.weekly_objectives.slice(0, 2).join(". ")}. Day 1 focus: ${activePlan.schedule[0]?.focus || "Core NCERT review"}.`;
                          let finalScript = summaryEn;
                          if (audioLang !== "en-IN") {
                            const tr = await apiFetch<TranslateResponse>("/api/voice/translate", {
                              method: "POST",
                              body: JSON.stringify({
                                text: summaryEn,
                                source_language_code: "en-IN",
                                target_language_code: audioLang,
                                style: "conversational",
                                session_id: getVoiceSessionId(),
                              }),
                            });
                            finalScript = tr.translated_text || summaryEn;
                          }
                          const tts = await apiFetch<SynthesizeResponse>("/api/voice/synthesize", {
                            method: "POST",
                            body: JSON.stringify({
                              text: finalScript,
                              language_code: audioLang,
                              speaker: "rohan",
                              feature_area: "study_plan",
                              session_id: getVoiceSessionId(),
                            }),
                          });
                          setPlanAudio({ tts, text: finalScript });
                        } catch (err) {
                          toast({
                            title: "Study plan audio failed",
                            description: err instanceof Error ? err.message : "Error",
                            variant: "error",
                          });
                        } finally {
                          setSpeakingKey(null);
                        }
                      }}
                    >
                      {speakingKey === "summary" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" />
                      )}
                      <span>Listen to Plan Summary</span>
                    </Button>
                  </div>
                  {planAudio && (
                    <VoiceAudioPlayer
                      audioBase64={planAudio.tts.audio_base64}
                      mimeType={planAudio.tts.audio_mime_type}
                      fallbackText={planAudio.text}
                      languageCode={planAudio.tts.language_code}
                      providerMode={planAudio.tts.provider_mode}
                      durationSeconds={planAudio.tts.duration_seconds}
                      label={`Study Plan Overview (${audioLang})`}
                      featureArea="study_plan"
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
                  <div className="rounded-lg border border-border bg-elevated/50 p-3">
                    <div className="font-semibold text-foreground mb-1.5">Weekly objectives</div>
                    <ul className="space-y-1 text-muted-foreground">
                      {activePlan.weekly_objectives.map((o, i) => <li key={i}>• {o}</li>)}
                    </ul>
                  </div>
                  <div className="rounded-lg border border-border bg-elevated/50 p-3">
                    <div className="font-semibold text-foreground mb-1.5">Progress milestones</div>
                    <ul className="space-y-1 text-muted-foreground">
                      {activePlan.milestones.map((m, i) => <li key={i}>• {m}</li>)}
                    </ul>
                  </div>
                </div>

                <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                  {activePlan.schedule.map((dayObj, dIdx) => (
                    <div key={dayObj.day} className="rounded-lg border border-border bg-surface p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="default" className="tabular-nums">Day {dayObj.day}</Badge>
                        <Input
                          value={dayObj.focus}
                          onChange={(e) => updateDayFocus(dIdx, e.target.value)}
                          className="h-8 flex-1 text-xs font-medium"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="no-print"
                          disabled={speakingKey === `day-${dayObj.day}`}
                          onClick={async () => {
                            const key = `day-${dayObj.day}`;
                            setSpeakingKey(key);
                            try {
                              const daySummaryEn = `Day ${dayObj.day}: ${dayObj.focus}. ${dayObj.blocks.map((b) => `${b.time}: ${b.task}`).join(". ")}`;
                              let spoken = daySummaryEn;
                              if (audioLang !== "en-IN") {
                                const tr = await apiFetch<TranslateResponse>("/api/voice/translate", {
                                  method: "POST",
                                  body: JSON.stringify({
                                    text: daySummaryEn,
                                    source_language_code: "en-IN",
                                    target_language_code: audioLang,
                                    style: "conversational",
                                    session_id: getVoiceSessionId(),
                                  }),
                                });
                                spoken = tr.translated_text || daySummaryEn;
                              }
                              const tts = await apiFetch<SynthesizeResponse>("/api/voice/synthesize", {
                                method: "POST",
                                body: JSON.stringify({
                                  text: spoken,
                                  language_code: audioLang,
                                  speaker: "neha",
                                  feature_area: "study_plan_day",
                                  session_id: getVoiceSessionId(),
                                }),
                              });
                              setDayAudioByDay((p) => ({ ...p, [dayObj.day]: { tts, text: spoken } }));
                            } catch (err) {
                              toast({
                                title: `Day ${dayObj.day} narration failed`,
                                description: err instanceof Error ? err.message : "Error",
                                variant: "error",
                              });
                            } finally {
                              setSpeakingKey(null);
                            }
                          }}
                        >
                          {speakingKey === `day-${dayObj.day}` ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Volume2 className="h-3 w-3" />
                          )}
                          <span>Listen</span>
                        </Button>
                      </div>
                      {dayAudioByDay[dayObj.day] && (
                        <VoiceAudioPlayer
                          audioBase64={dayAudioByDay[dayObj.day].tts.audio_base64}
                          mimeType={dayAudioByDay[dayObj.day].tts.audio_mime_type}
                          fallbackText={dayAudioByDay[dayObj.day].text}
                          languageCode={dayAudioByDay[dayObj.day].tts.language_code}
                          providerMode={dayAudioByDay[dayObj.day].tts.provider_mode}
                          durationSeconds={dayAudioByDay[dayObj.day].tts.duration_seconds}
                          compact
                          featureArea="study_plan_day"
                        />
                      )}
                      <div className="space-y-1.5">
                        {dayObj.blocks.map((blk, bIdx) => (
                          <div
                            key={bIdx}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-elevated/50 px-3 py-2 text-xs"
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono text-[11px] font-semibold tabular-nums text-primary">
                                {blk.time}
                              </span>
                              <span>{blk.task}</span>
                            </div>
                            <Badge variant={blk.type === "Break" ? "success" : "secondary"}>
                              {blk.type}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </>
          ) : (
            <CardContent className="py-16 text-center text-xs text-muted-foreground">
              Generate a 7-day or 30-day schedule using the form on the left.
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function StudyPlanPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-muted-foreground">Loading Study Plan Generator...</div>}>
      <StudyPlanContent />
    </Suspense>
  );
}
