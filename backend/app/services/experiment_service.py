"""Growth experiment management and ICE scoring service."""

import csv
import io
from typing import List, Optional

from sqlalchemy.orm import Session

from app.models.models import Experiment
from app.repositories.experiments_repo import ExperimentRepository
from app.schemas.experiments import ExperimentCreate, ExperimentUpdate


class ExperimentService:
    """Manages growth experiments, ICE calculation (Impact x Confidence x Ease), and CSV export."""

    def __init__(self, db: Session):
        self.db = db
        self.repo = ExperimentRepository(db)

    @staticmethod
    def calculate_ice(impact: int, confidence: int, ease: int) -> int:
        return int(impact) * int(confidence) * int(ease)

    def list_experiments(
        self,
        funnel_stage: Optional[str] = None,
        status: Optional[str] = None,
        search: Optional[str] = None,
        sort_by: str = "ice_score",
        sort_order: str = "desc",
    ) -> List[Experiment]:
        return self.repo.list_experiments(
            funnel_stage=funnel_stage,
            status=status,
            search=search,
            sort_by=sort_by,
            sort_order=sort_order,
        )

    def get_experiment(self, experiment_id: int) -> Optional[Experiment]:
        return self.repo.get_by_id(experiment_id)

    def create_experiment(self, payload: ExperimentCreate) -> Experiment:
        ice = self.calculate_ice(payload.impact_score, payload.confidence_score, payload.ease_score)
        exp = Experiment(
            **payload.model_dump(),
            ice_score=ice,
            is_proposed_only=(payload.status == "Proposed"),
        )
        return self.repo.create(exp)

    def update_experiment(self, experiment_id: int, payload: ExperimentUpdate) -> Optional[Experiment]:
        exp = self.repo.get_by_id(experiment_id)
        if not exp:
            return None

        updates = payload.model_dump(exclude_unset=True)
        for field, value in updates.items():
            setattr(exp, field, value)

        exp.ice_score = self.calculate_ice(exp.impact_score, exp.confidence_score, exp.ease_score)
        if "status" in updates:
            exp.is_proposed_only = exp.status == "Proposed"

        return self.repo.update(exp)

    def delete_experiment(self, experiment_id: int) -> bool:
        exp = self.repo.get_by_id(experiment_id)
        if not exp:
            return False
        self.repo.delete(exp)
        return True

    def export_csv(self) -> str:
        experiments = self.list_experiments(sort_by="ice_score", sort_order="desc")
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(
            [
                "ID",
                "Name",
                "Funnel Stage",
                "Status",
                "Impact",
                "Confidence",
                "Ease",
                "ICE Score",
                "Primary Metric",
                "Estimated Cost (INR)",
                "Estimated Effort",
                "Owner",
                "Hypothesis",
                "Success Criteria",
            ]
        )
        for e in experiments:
            writer.writerow(
                [
                    e.id,
                    e.name,
                    e.funnel_stage,
                    e.status,
                    e.impact_score,
                    e.confidence_score,
                    e.ease_score,
                    e.ice_score,
                    e.primary_metric,
                    e.estimated_cost,
                    e.estimated_effort,
                    e.owner,
                    e.hypothesis,
                    e.success_criteria,
                ]
            )
        return buf.getvalue()
