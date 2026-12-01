from typing import List, Optional

from sqlalchemy import asc, desc, select
from sqlalchemy.orm import Session, selectinload

from app.models.models import Experiment


class ExperimentRepository:
    """Data-access layer for growth experiments and results."""

    def __init__(self, db: Session):
        self.db = db

    def list_experiments(
        self,
        funnel_stage: Optional[str] = None,
        status: Optional[str] = None,
        search: Optional[str] = None,
        sort_by: str = "ice_score",
        sort_order: str = "desc",
    ) -> List[Experiment]:
        stmt = select(Experiment).options(selectinload(Experiment.results))
        if funnel_stage and funnel_stage != "all":
            stmt = stmt.where(Experiment.funnel_stage == funnel_stage)
        if status and status != "all":
            stmt = stmt.where(Experiment.status == status)
        if search:
            like_pattern = f"%{search.strip()}%"
            stmt = stmt.where(
                Experiment.name.ilike(like_pattern)
                | Experiment.hypothesis.ilike(like_pattern)
                | Experiment.objective.ilike(like_pattern)
            )

        order_col = getattr(Experiment, sort_by, Experiment.ice_score)
        stmt = stmt.order_by(desc(order_col) if sort_order == "desc" else asc(order_col))
        return list(self.db.scalars(stmt).all())

    def get_by_id(self, experiment_id: int) -> Optional[Experiment]:
        stmt = (
            select(Experiment)
            .options(selectinload(Experiment.results))
            .where(Experiment.id == experiment_id)
        )
        return self.db.scalar(stmt)

    def create(self, experiment: Experiment) -> Experiment:
        self.db.add(experiment)
        self.db.commit()
        self.db.refresh(experiment)
        return self.get_by_id(experiment.id) or experiment

    def update(self, experiment: Experiment) -> Experiment:
        self.db.add(experiment)
        self.db.commit()
        self.db.refresh(experiment)
        return self.get_by_id(experiment.id) or experiment

    def delete(self, experiment: Experiment) -> None:
        self.db.delete(experiment)
        self.db.commit()
