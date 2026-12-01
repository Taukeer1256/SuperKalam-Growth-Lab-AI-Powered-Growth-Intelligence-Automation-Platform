"""Competitor intelligence & rate-limited, cached Wikimedia public API research service."""

import time
from typing import Any, Dict, List, Optional
from urllib.parse import quote

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.core.security import sanitize_reference_for_prompt, sanitize_text_input
from app.models.models import ApplicationSetting, CompetitorResearch, ResearchSource
from app.schemas.research import CompetitorUpdateRequest, ResearchSourceCreate

ALLOWED_WIKIMEDIA_HOST = "en.wikipedia.org"
_WIKI_CACHE: Dict[str, tuple[float, List[Dict[str, str]]]] = {}
_LAST_WIKI_CALL_TS = 0.0
CACHE_TTL_SEC = 1800.0
MIN_INTERVAL_SEC = 1.0


class ResearchService:
    """Manages competitor research records and safe, cached Wikimedia educational lookups."""

    def __init__(self, db: Session):
        self.db = db
        self.settings = get_settings()

    def list_competitors(self) -> List[CompetitorResearch]:
        stmt = (
            select(CompetitorResearch)
            .options(selectinload(CompetitorResearch.sources))
            .order_by(CompetitorResearch.id.asc())
        )
        return list(self.db.scalars(stmt).all())

    def get_competitor(self, competitor_id: int) -> Optional[CompetitorResearch]:
        stmt = (
            select(CompetitorResearch)
            .options(selectinload(CompetitorResearch.sources))
            .where(CompetitorResearch.id == competitor_id)
        )
        return self.db.scalar(stmt)

    def update_competitor(self, competitor_id: int, req: CompetitorUpdateRequest) -> Optional[CompetitorResearch]:
        comp = self.get_competitor(competitor_id)
        if not comp:
            return None
        for k, v in req.model_dump(exclude_unset=True).items():
            if v is not None:
                setattr(comp, k, sanitize_text_input(v, 3000))
        self.db.commit()
        return self.get_competitor(competitor_id)

    def add_source(self, competitor_id: int, req: ResearchSourceCreate) -> Optional[ResearchSource]:
        comp = self.get_competitor(competitor_id)
        if not comp:
            return None
        src = ResearchSource(
            competitor_id=competitor_id,
            claim_topic=sanitize_text_input(req.claim_topic, 150),
            observation=sanitize_text_input(req.observation, 2000),
            source_url=sanitize_text_input(req.source_url, 500),
            research_date=req.research_date,
            verification_status=req.verification_status,
            confidence_or_limitation=sanitize_text_input(req.confidence_or_limitation, 1000),
        )
        self.db.add(src)
        self.db.commit()
        self.db.refresh(src)
        return src

    def _is_external_research_enabled(self) -> bool:
        setting = self.db.scalar(
            select(ApplicationSetting).where(ApplicationSetting.key == "enable_external_research")
        )
        if setting is not None:
            return setting.value.strip().lower() == "true"
        return self.settings.ENABLE_EXTERNAL_RESEARCH

    def fetch_wikimedia_context(self, topic: str) -> Dict[str, Any]:
        """
        Query authorized Wikimedia public API (en.wikipedia.org) with caching,
        rate limiting, proper attribution, and prompt-injection sanitization.
        """
        clean_topic = sanitize_text_input(topic, 120)
        if not clean_topic:
            return {"enabled": False, "results": [], "note": "Empty topic."}

        if not self._is_external_research_enabled():
            return {
                "enabled": False,
                "cached": False,
                "results": [],
                "note": "External Wikimedia research is disabled (ENABLE_EXTERNAL_RESEARCH=false). Enable it in Settings or supply local reference notes.",
            }

        now = time.monotonic()
        cache_key = clean_topic.lower()
        if cache_key in _WIKI_CACHE:
            ts, cached_res = _WIKI_CACHE[cache_key]
            if (now - ts) < CACHE_TTL_SEC:
                return {
                    "enabled": True,
                    "cached": True,
                    "results": cached_res,
                    "attribution": "Source: Wikipedia / Wikimedia REST & Action API (CC BY-SA). Verify UPSC syllabus relevance.",
                }

        global _LAST_WIKI_CALL_TS
        elapsed = now - _LAST_WIKI_CALL_TS
        if elapsed < MIN_INTERVAL_SEC:
            time.sleep(MIN_INTERVAL_SEC - elapsed)
        _LAST_WIKI_CALL_TS = time.monotonic()

        headers = {"User-Agent": "SuperKalamGrowthLab/1.0 (Independent Educational Portfolio Demo)"}
        results: List[Dict[str, str]] = []
        try:
            search_url = (
                f"https://{ALLOWED_WIKIMEDIA_HOST}/w/api.php"
                f"?action=query&list=search&srsearch={quote(clean_topic)}&srlimit=2&format=json"
            )
            with httpx.Client(timeout=6.0, headers=headers) as client:
                s_resp = client.get(search_url)
                s_resp.raise_for_status()
                hits = s_resp.json().get("query", {}).get("search", [])
                for hit in hits[:2]:
                    title = hit.get("title", "")
                    if not title:
                        continue
                    summary_url = f"https://{ALLOWED_WIKIMEDIA_HOST}/api/rest_v1/page/summary/{quote(title.replace(' ', '_'))}"
                    sum_resp = client.get(summary_url)
                    if sum_resp.status_code == 200:
                        s_json = sum_resp.json()
                        results.append(
                            {
                                "title": sanitize_reference_for_prompt(s_json.get("title", title), 150),
                                "extract": sanitize_reference_for_prompt(s_json.get("extract", ""), 600),
                                "url": s_json.get("content_urls", {}).get("desktop", {}).get(
                                    "page", f"https://{ALLOWED_WIKIMEDIA_HOST}/wiki/{quote(title.replace(' ', '_'))}"
                                ),
                            }
                        )
            _WIKI_CACHE[cache_key] = (time.monotonic(), results)
            return {
                "enabled": True,
                "cached": False,
                "results": results,
                "attribution": "Source: Wikipedia / Wikimedia REST API (CC BY-SA). Educational facts must be reviewed before publication.",
            }
        except Exception as exc:
            return {
                "enabled": True,
                "cached": False,
                "results": [],
                "note": f"Wikimedia lookup unavailable offline or timed out ({type(exc).__name__}). Continuing with local template/AI context.",
            }
