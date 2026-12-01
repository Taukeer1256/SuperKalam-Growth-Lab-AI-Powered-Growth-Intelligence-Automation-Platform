"""UPSC Readiness Assessment service: balanced sampling, scoring, and diagnostic feedback."""

import random
import uuid
from collections import defaultdict
from datetime import datetime
from typing import Dict, List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import AnalyticsEvent, Assessment, AssessmentResult, QuizQuestion
from app.schemas.assessment import (
    AssessmentAnswerDetail,
    AssessmentQuestionPublic,
    AssessmentResultResponse,
    AssessmentStartRequest,
    AssessmentStartResponse,
    AssessmentSubmitRequest,
    TopicScoreBreakdown,
)

ASSESSMENT_DISCLAIMER = (
    "Independent educational readiness diagnostic for self-assessment only. "
    "Does NOT predict actual UPSC Civil Services Examination scores or ranks."
)


class AssessmentService:
    """Handles balanced UPSC assessment creation, scoring, and local demonstration funnel telemetry."""

    def __init__(self, db: Session):
        self.db = db

    def start_assessment(self, req: AssessmentStartRequest) -> AssessmentStartResponse:
        all_questions = list(self.db.scalars(select(QuizQuestion)).all())
        by_topic: Dict[str, List[QuizQuestion]] = defaultdict(list)
        for q in all_questions:
            by_topic[q.topic].append(q)

        topics = sorted(by_topic.keys())
        per_topic = max(1, req.question_count // max(1, len(topics)))
        selected: List[QuizQuestion] = []

        for topic in topics:
            pool = list(by_topic[topic])
            random.shuffle(pool)
            selected.extend(pool[:per_topic])

        # Top up evenly if question_count is not divisible by topic count
        selected_ids = {q.id for q in selected}
        remaining = [q for q in all_questions if q.id not in selected_ids]
        random.shuffle(remaining)
        while len(selected) < min(req.question_count, len(all_questions)) and remaining:
            selected.append(remaining.pop())

        token = f"assess-{uuid.uuid4().hex[:12]}"
        assessment = Assessment(
            assessment_token=token,
            session_key=req.session_key,
            target_exam=req.target_exam,
            question_ids=[q.id for q in selected],
            status="started",
        )
        self.db.add(assessment)

        # Log local anonymous demonstration event
        self.db.add(
            AnalyticsEvent(
                user_pseudo_id=req.session_key or token,
                event_name="assessment_started",
                event_category="assessment_funnel",
                channel_slug="direct",
                occurred_at=datetime.utcnow(),
                properties={"question_count": len(selected), "target_exam": req.target_exam},
                is_synthetic=False,
            )
        )
        self.db.commit()

        public_questions = [
            AssessmentQuestionPublic(
                id=q.id,
                topic=q.topic,
                difficulty=q.difficulty,
                question_text=q.question_text,
                options=q.options,
            )
            for q in selected
        ]

        return AssessmentStartResponse(
            assessment_token=token,
            target_exam=req.target_exam,
            total_questions=len(public_questions),
            questions=public_questions,
            methodology_note=(
                "Balanced multi-subject sample across 7 UPSC syllabus areas (Polity, History, Geography, "
                "Economy, Environment, Science & Tech, and Current Affairs). Topic scores identify revision priorities."
            ),
            disclaimer=ASSESSMENT_DISCLAIMER,
        )

    def submit_assessment(self, req: AssessmentSubmitRequest) -> Optional[AssessmentResultResponse]:
        assessment = self.db.scalar(
            select(Assessment).where(Assessment.assessment_token == req.assessment_token)
        )
        if not assessment:
            return None

        # Return cached result if already submitted
        if assessment.result:
            r = assessment.result
            return AssessmentResultResponse(
                assessment_token=assessment.assessment_token,
                target_exam=assessment.target_exam,
                total_questions=r.total_questions,
                correct_count=r.correct_count,
                score_percentage=r.score_percentage,
                topic_breakdown=[TopicScoreBreakdown(**t) for t in r.topic_breakdown],
                strengths=r.strengths,
                improvement_areas=r.improvement_areas,
                recommendations=r.recommendations,
                answers_detail=[AssessmentAnswerDetail(**a) for a in r.answers_detail],
                disclaimer=ASSESSMENT_DISCLAIMER,
                completed_at=assessment.completed_at or datetime.utcnow(),
            )

        questions = list(
            self.db.scalars(select(QuizQuestion).where(QuizQuestion.id.in_(assessment.question_ids))).all()
        )
        q_map = {q.id: q for q in questions}
        ans_map = {a.question_id: a.selected_index for a in req.answers}

        topic_stats: Dict[str, Dict[str, int]] = defaultdict(lambda: {"attempted": 0, "correct": 0, "total": 0})
        answers_detail: List[AssessmentAnswerDetail] = []
        correct_total = 0

        for qid in assessment.question_ids:
            q = q_map.get(qid)
            if not q:
                continue
            selected_idx = ans_map.get(qid, -1)
            is_correct = selected_idx == q.correct_index
            topic_stats[q.topic]["total"] += 1
            if selected_idx >= 0:
                topic_stats[q.topic]["attempted"] += 1
            if is_correct:
                correct_total += 1
                topic_stats[q.topic]["correct"] += 1

            answers_detail.append(
                AssessmentAnswerDetail(
                    question_id=q.id,
                    topic=q.topic,
                    question_text=q.question_text,
                    options=q.options,
                    selected_index=selected_idx,
                    correct_index=q.correct_index,
                    is_correct=is_correct,
                    explanation=q.explanation,
                    source_note=q.source_note,
                )
            )

        total_q = len(answers_detail)
        score_pct = round((correct_total / total_q) * 100.0, 1) if total_q else 0.0

        breakdown: List[TopicScoreBreakdown] = []
        strengths: List[str] = []
        improvements: List[str] = []

        for topic, st in sorted(topic_stats.items()):
            acc = round((st["correct"] / st["total"]) * 100.0, 1) if st["total"] else 0.0
            status = "Strong" if acc >= 75.0 else ("Developing" if acc >= 50.0 else "Needs Focus")
            breakdown.append(
                TopicScoreBreakdown(
                    topic=topic,
                    attempted=st["attempted"],
                    correct=st["correct"],
                    total=st["total"],
                    accuracy_pct=acc,
                    status=status,
                )
            )
            if acc >= 75.0:
                strengths.append(f"{topic} ({acc:.0f}% accuracy)")
            elif acc < 60.0:
                improvements.append(f"{topic} ({acc:.0f}% accuracy)")

        if not strengths and breakdown:
            top_topic = max(breakdown, key=lambda b: b.accuracy_pct)
            strengths.append(f"{top_topic.topic} ({top_topic.accuracy_pct:.0f}% relative best)")
        if not improvements and breakdown:
            low_topic = min(breakdown, key=lambda b: b.accuracy_pct)
            improvements.append(f"{low_topic.topic} ({low_topic.accuracy_pct:.0f}% — deepen revision)")

        recs = [
            f"Prioritize active-recall revision in {', '.join([i.split(' (')[0] for i in improvements[:2]])}.",
            "Review every incorrect answer explanation below and log conceptual traps in an error notebook.",
            "Generate a tailored 7-day study schedule directly from these diagnostic weak areas.",
        ]

        completed_ts = datetime.utcnow()
        assessment.status = "completed"
        assessment.completed_at = completed_ts

        res_row = AssessmentResult(
            assessment_id=assessment.id,
            total_questions=total_q,
            correct_count=correct_total,
            score_percentage=score_pct,
            topic_breakdown=[b.model_dump() for b in breakdown],
            strengths=strengths,
            improvement_areas=improvements,
            recommendations=recs,
            answers_detail=[a.model_dump() for a in answers_detail],
        )
        self.db.add(res_row)
        self.db.add(
            AnalyticsEvent(
                user_pseudo_id=assessment.session_key or assessment.assessment_token,
                event_name="assessment_completed",
                event_category="assessment_funnel",
                channel_slug="direct",
                occurred_at=completed_ts,
                properties={"score_percentage": score_pct, "total_questions": total_q},
                is_synthetic=False,
            )
        )
        self.db.commit()

        return AssessmentResultResponse(
            assessment_token=assessment.assessment_token,
            target_exam=assessment.target_exam,
            total_questions=total_q,
            correct_count=correct_total,
            score_percentage=score_pct,
            topic_breakdown=breakdown,
            strengths=strengths,
            improvement_areas=improvements,
            recommendations=recs,
            answers_detail=answers_detail,
            disclaimer=ASSESSMENT_DISCLAIMER,
            completed_at=completed_ts,
        )
