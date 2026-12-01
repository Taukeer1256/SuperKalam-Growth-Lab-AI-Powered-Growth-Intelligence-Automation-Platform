"""FastAPI application entrypoint for SuperKalam Growth Lab."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import (
    ab_test,
    analytics,
    assessment,
    competitors,
    content,
    copilot,
    experiments,
    reports,
    study_plan,
    system,
    voice,
)
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.core.rate_limit import SecurityAndRateLimitMiddleware
from scripts.seed import seed_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db, reset=False)
    finally:
        db.close()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        description=(
            "Independent proof-of-work Growth Intelligence & Automation Platform for UPSC EdTech workflows. "
            "All demonstration datasets are synthetic and clearly labeled."
        ),
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(SecurityAndRateLimitMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_origin_regex=settings.CORS_ORIGIN_REGEX or None,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )

    app.include_router(system.router)
    app.include_router(analytics.router)
    app.include_router(experiments.router)
    app.include_router(content.router)
    app.include_router(assessment.router)
    app.include_router(study_plan.router)
    app.include_router(ab_test.router)
    app.include_router(copilot.router)
    app.include_router(competitors.router)
    app.include_router(reports.router)
    app.include_router(voice.router)

    return app


app = create_app()
