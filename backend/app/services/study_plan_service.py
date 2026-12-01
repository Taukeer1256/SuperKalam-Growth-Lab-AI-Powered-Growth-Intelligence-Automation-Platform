"""Personalized 7-day and 30-day UPSC study plan generator with Ollama & deterministic fallback."""

from typing import Any, Dict, List

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.security import sanitize_text_input
from app.models.models import StudyPlan
from app.schemas.study_plan import StudyPlanGenerateRequest, StudyPlanUpdateRequest
from app.services.ai_service import AIService


class StudyPlanService:
    """Generates, stores, updates, and retrieves personalized UPSC study schedules."""

    def __init__(self, db: Session):
        self.db = db
        self.ai = AIService()

    def list_plans(self) -> List[StudyPlan]:
        return list(self.db.scalars(select(StudyPlan).order_by(desc(StudyPlan.created_at))).all())

    def get_plan(self, plan_id: int) -> StudyPlan | None:
        return self.db.scalar(select(StudyPlan).where(StudyPlan.id == plan_id))

    def update_plan(self, plan_id: int, req: StudyPlanUpdateRequest) -> StudyPlan | None:
        plan = self.get_plan(plan_id)
        if not plan:
            return None
        for k, v in req.model_dump(exclude_unset=True).items():
            setattr(plan, k, v)
        self.db.commit()
        self.db.refresh(plan)
        return plan

    def generate_plan(self, req: StudyPlanGenerateRequest) -> StudyPlan:
        weak = [sanitize_text_input(t, 80) for t in req.weak_topics if t.strip()] or ["Economy", "Environment"]
        prefs = [sanitize_text_input(s, 80) for s in req.preferred_subjects if s.strip()] or ["Indian Polity", "History"]
        days = req.plan_duration_days

        system_prompt = (
            "You are an ethical UPSC study mentor. Generate realistic, sustainable daily study plans with mandatory breaks "
            "and revision buffers. Respond strictly as JSON with keys: title, weekly_objectives (list of 3 strings), "
            "milestones (list of 3 strings), and schedule (list of day objects with day:int, focus:string, "
            "blocks:list of {time, task, type})."
        )
        user_prompt = (
            f"Create a {days}-day UPSC study plan.\n"
            f"Preparation Level: {req.preparation_level}\n"
            f"Available Hours/Day: {req.daily_hours}\n"
            f"Target Exam: {req.target_exam}\n"
            f"Preferred Subjects: {', '.join(prefs)}\n"
            f"Weak Topics to Prioritize: {', '.join(weak)}\n"
            f"Diagnostic Score: {req.assessment_score if req.assessment_score is not None else 'Not provided'}\n"
            "Keep schedule realistic with short breaks and active recall practice quizzes."
        )

        ai_json, mode, _ = self.ai.chat_json(system_prompt, user_prompt)
        if ai_json and isinstance(ai_json.get("schedule"), list) and len(ai_json["schedule"]) >= min(days, 3):
            title = sanitize_text_input(str(ai_json.get("title") or f"{days}-Day Personalized UPSC Plan"), 190)
            objectives = [sanitize_text_input(str(o), 200) for o in (ai_json.get("weekly_objectives") or [])[:5]]
            milestones = [sanitize_text_input(str(m), 200) for m in (ai_json.get("milestones") or [])[:6]]
            schedule = ai_json["schedule"][:days]
        else:
            mode = "template_demo_fallback"
            title, objectives, milestones, schedule = self._build_deterministic_plan(
                days=days,
                level=req.preparation_level,
                hours=req.daily_hours,
                prefs=prefs,
                weak=weak,
                exam=req.target_exam,
                score=req.assessment_score,
            )

        plan = StudyPlan(
            title=title,
            plan_duration_days=days,
            preparation_level=req.preparation_level,
            daily_hours=req.daily_hours,
            target_exam=req.target_exam,
            preferred_subjects=prefs,
            weak_topics=weak,
            assessment_score=req.assessment_score,
            weekly_objectives=objectives,
            milestones=milestones,
            schedule=schedule,
            generation_mode=mode,
        )
        self.db.add(plan)
        self.db.commit()
        self.db.refresh(plan)
        return plan

    def _build_deterministic_plan(
        self,
        days: int,
        level: str,
        hours: float,
        prefs: List[str],
        weak: List[str],
        exam: str,
        score: float | None,
    ):
        score_tag = f" (Calibrated from {score:.0f}% Assessment)" if score is not None else ""
        title = f"{days}-Day {level} {exam} Plan{score_tag}"
        objectives = [
            f"Dedicate ~45% of high-focus morning hours to priority weak areas ({', '.join(weak[:2])}).",
            f"Maintain momentum in strong/preferred subjects ({', '.join(prefs[:2])}) with active-recall MCQs.",
            "Protect sustainable cognitive bandwidth using scheduled 15-20 min breaks and every-7th-day consolidation.",
        ]
        milestones = [
            f"Day {min(3, days)}: Complete foundational notes + 30 MCQs on {weak[0]}.",
            f"Day {min(7, days)}: Finish Week-1 cumulative error-log revision & 50-MCQ timed checkpoint.",
        ]
        if days == 30:
            milestones.extend(
                [
                    "Day 14: Mid-cycle Prelims + Mains synthesis sprint across Polity, Economy & Environment.",
                    "Day 21: Complete 2nd spaced-repetition pass on weak topics + current affairs integration.",
                    "Day 30: Full-length simulated diagnostic review and next-month calibration.",
                ]
            )

        all_topics = weak + [p for p in prefs if p not in weak]
        schedule: List[Dict[str, Any]] = []
        core_min = int(round(hours * 60))
        block1 = max(45, int(core_min * 0.38))
        block2 = max(40, int(core_min * 0.30))
        quiz_min = max(30, int(core_min * 0.18))
        rev_min = max(20, core_min - block1 - block2 - quiz_min)

        for d in range(1, days + 1):
            is_consolidation = d % 7 == 0
            weak_topic = weak[(d - 1) % len(weak)]
            pref_topic = all_topics[(d) % len(all_topics)]

            if is_consolidation:
                focus = f"Week {d // 7} Consolidation, Mock & Rest Buffer"
                blocks = [
                    {
                        "time": f"Slot 1 ({block1} min)",
                        "task": f"Timed mixed revision quiz covering {', '.join(all_topics[:3])}",
                        "type": "Practice Quiz",
                    },
                    {
                        "time": "Break (20 min)",
                        "task": "Screen-free rest, hydration & light stretching",
                        "type": "Break",
                    },
                    {
                        "time": f"Slot 2 ({block2} min)",
                        "task": "Deep error-log review & updating spaced-repetition flashcards",
                        "type": "Revision",
                    },
                    {
                        "time": f"Slot 3 ({quiz_min + rev_min} min)",
                        "task": "Light current-affairs digest + weekly reflection & planning buffer",
                        "type": "Reflection",
                    },
                ]
            else:
                focus = f"{weak_topic} (Priority) + {pref_topic}"
                blocks = [
                    {
                        "time": f"Slot 1 ({block1} min)",
                        "task": f"{weak_topic}: Concept clarity + NCERT/standard source active notes ({level})",
                        "type": "Weak-Area Focus",
                    },
                    {
                        "time": "Break (15 min)",
                        "task": "Rest & step away from desk",
                        "type": "Break",
                    },
                    {
                        "time": f"Slot 2 ({block2} min)",
                        "task": f"{pref_topic}: Syllabus integration + previous year question mapping",
                        "type": "Deep Study",
                    },
                    {
                        "time": f"Slot 3 ({quiz_min} min)",
                        "task": f"20-25 MCQs on {weak_topic} & daily current affairs recall",
                        "type": "Practice Quiz",
                    },
                    {
                        "time": f"Slot 4 ({rev_min} min)",
                        "task": "Same-day active recall summary & error notebook update",
                        "type": "Revision",
                    },
                ]

            schedule.append({"day": d, "focus": focus, "blocks": blocks})

        return title, objectives, milestones, schedule
