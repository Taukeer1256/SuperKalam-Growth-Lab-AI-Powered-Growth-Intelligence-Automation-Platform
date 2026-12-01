from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.reports import ReportGenerateRequest, ReportResponse
from app.services.report_service import ReportService

router = APIRouter(prefix="/api/reports", tags=["Growth Reports"])


@router.get("", response_model=List[ReportResponse])
def list_reports(db: Session = Depends(get_db)):
    return ReportService(db).list_reports()


@router.post("/generate", response_model=ReportResponse, status_code=status.HTTP_201_CREATED)
def generate_report(req: ReportGenerateRequest, db: Session = Depends(get_db)):
    return ReportService(db).generate_report(req)


@router.get("/{report_id}/export")
def export_report(
    report_id: int,
    format: str = Query(default="markdown", pattern="^(markdown|csv)$"),
    db: Session = Depends(get_db),
):
    svc = ReportService(db)
    report = svc.get_report(report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    if format == "csv":
        return PlainTextResponse(
            content=svc.export_report_csv(report),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=growth-report-{report.id}.csv"},
        )
    return PlainTextResponse(
        content=report.markdown_content,
        media_type="text/markdown",
        headers={"Content-Disposition": f"attachment; filename=growth-report-{report.id}.md"},
    )
