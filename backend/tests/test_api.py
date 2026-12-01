"""Comprehensive Pytest suite covering API endpoints, metrics, ICE, assessment, A/B math & AI fallback."""

from app.schemas.ab_test import ABTestRequest
from app.services.ab_test_service import ABTestService
from app.services.experiment_service import ExperimentService


def test_health_endpoint(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["demo_mode"] is True


def test_overview_metrics_calculated_and_synthetic(client):
    resp = client.get("/api/analytics/overview?period_days=30")
    assert resp.status_code == 200
    data = resp.json()
    assert data["is_synthetic_data"] is True
    assert "SYNTHETIC" in data["data_disclaimer"].upper()
    assert data["period_days"] == 30
    kpis = data["kpis"]
    expected_keys = [
        "total_visitors",
        "new_signups",
        "activated_users",
        "dau",
        "mau",
        "signup_conversion_rate",
        "activation_rate",
        "d1_retention",
        "d7_retention",
        "d30_retention",
        "cac",
        "ltv",
        "free_to_paid_conversion",
        "mrr",
        "churn_rate",
        "referral_conversion",
    ]
    for k in expected_keys:
        assert k in kpis
        assert kpis[k]["value"] >= 0

    # Verify conversion rate matches underlying visitors & signups
    visitors = kpis["total_visitors"]["value"]
    signups = kpis["new_signups"]["value"]
    expected_cvr = round((signups / visitors) * 100.0, 2)
    assert abs(kpis["signup_conversion_rate"]["value"] - expected_cvr) <= 0.05


def test_acquisition_funnel_retention_cohorts_revenue(client):
    acq = client.get("/api/analytics/acquisition?period_days=30")
    assert acq.status_code == 200
    assert len(acq.json()["channels"]) == 7

    funnel = client.get("/api/analytics/funnel?period_days=30")
    assert funnel.status_code == 200
    assert len(funnel.json()["stages"]) == 5
    assert funnel.json()["largest_bottleneck"]["stage"] in [
        "Acquisition",
        "Activation",
        "Retention",
        "Revenue",
        "Referral",
    ]

    sim = client.post(
        "/api/analytics/simulate",
        json={
            "traffic": 20000,
            "signup_rate_pct": 8.0,
            "activation_rate_pct": 60.0,
            "retention_rate_pct": 45.0,
            "paid_conversion_rate_pct": 12.0,
            "avg_subscription_value_inr": 1200.0,
            "referral_rate_pct": 8.0,
        },
    )
    assert sim.status_code == 200
    sim_body = sim.json()
    assert sim_body["is_projection"] is True
    assert sim_body["projected_stages"]["Signups"] == 1600
    assert sim_body["projected_mrr_inr"] > 0

    ret = client.get("/api/analytics/retention?period_days=30")
    assert ret.status_code == 200
    assert len(ret.json()["cohort_heatmap"]) >= 4

    cohorts = client.get("/api/analytics/cohorts")
    assert cohorts.status_code == 200

    rev = client.get("/api/analytics/revenue?period_days=30")
    assert rev.status_code == 200
    assert rev.json()["mrr_inr"] >= 0


def test_experiments_seeded_proposed_and_crud_ice_scoring(client):
    assert ExperimentService.calculate_ice(9, 8, 7) == 504

    resp = client.get("/api/experiments")
    assert resp.status_code == 200
    exps = resp.json()
    assert len(exps) >= 15
    assert all(e["status"] == "Proposed" for e in exps[:15])
    assert all(e["ice_score"] == e["impact_score"] * e["confidence_score"] * e["ease_score"] for e in exps)

    # Create
    created = client.post(
        "/api/experiments",
        json={
            "name": "UPSC Mains Micro-Feedback Teaser",
            "objective": "Show sample feedback loop before paywall",
            "problem_statement": "Free users do not see answer evaluation quality",
            "hypothesis": "Previewing 1 sample Mains review raises paid intent",
            "funnel_stage": "Revenue",
            "target_audience": "D7 retained learners",
            "primary_metric": "Free-to-Paid Conversion",
            "secondary_metrics": ["Pricing page CTR"],
            "impact_score": 8,
            "confidence_score": 7,
            "ease_score": 9,
            "estimated_cost": 1500,
            "owner": "Growth Intern",
            "status": "Proposed",
        },
    )
    assert created.status_code == 201
    exp_id = created.json()["id"]
    assert created.json()["ice_score"] == 504

    # Update
    updated = client.put(f"/api/experiments/{exp_id}", json={"impact_score": 10, "status": "Designing"})
    assert updated.status_code == 200
    assert updated.json()["ice_score"] == 630
    assert updated.json()["status"] == "Designing"

    # Delete
    deleted = client.delete(f"/api/experiments/{exp_id}")
    assert deleted.status_code == 204
    assert client.get(f"/api/experiments/{exp_id}").status_code == 404


def test_ab_testing_statistical_calculations_and_edge_cases(client):
    # Standard significant sample
    res = client.post(
        "/api/ab-test/calculate",
        json={
            "experiment_name": "Readiness Assessment CTA",
            "control_visitors": 2500,
            "control_conversions": 125,
            "variant_visitors": 2500,
            "variant_conversions": 185,
            "minimum_detectable_effect_pct": 20.0,
            "confidence_level_pct": 95.0,
            "statistical_power_pct": 80.0,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["control_rate_pct"] == 5.0
    assert body["variant_rate_pct"] == 7.4
    assert body["is_statistically_significant"] is True
    assert body["p_value"] < 0.01

    # Small sample warning
    small = ABTestService().evaluate(
        ABTestRequest(
            control_visitors=12,
            control_conversions=1,
            variant_visitors=14,
            variant_conversions=4,
        )
    )
    assert small.small_sample_warning is True
    assert small.fisher_exact_p_value is not None
    assert len(small.warnings) >= 1

    # Invalid conversions > visitors rejected by validation
    bad = client.post(
        "/api/ab-test/calculate",
        json={
            "control_visitors": 100,
            "control_conversions": 150,
            "variant_visitors": 100,
            "variant_conversions": 10,
        },
    )
    assert bad.status_code == 422


def test_assessment_start_score_and_event_tracking(client):
    start = client.post("/api/assessment/start", json={"target_exam": "UPSC CSE Prelims", "question_count": 14})
    assert start.status_code == 200
    s_data = start.json()
    assert len(s_data["questions"]) == 14
    token = s_data["assessment_token"]

    answers = [{"question_id": q["id"], "selected_index": 1} for q in s_data["questions"]]
    submit = client.post("/api/assessment/submit", json={"assessment_token": token, "answers": answers})
    assert submit.status_code == 200
    r_data = submit.json()
    assert r_data["total_questions"] == 14
    assert len(r_data["topic_breakdown"]) == 7
    assert "does not predict" in r_data["disclaimer"].lower()

    ev = client.post(
        "/api/events",
        json={"event_name": "cta_clicked", "event_category": "assessment_funnel", "properties": {"source": "test"}},
    )
    assert ev.status_code == 201


def test_content_generation_fallback_and_study_plan(client):
    ai_status = client.get("/api/ai/status")
    assert ai_status.status_code == 200
    assert ai_status.json()["active_mode"] in ("ollama_live", "rule_based_demo_fallback")

    gen = client.post(
        "/api/content/generate",
        json={
            "topic": "Ramsar Wetlands in India",
            "target_audience": "UPSC Prelims Aspirants",
            "content_format": "SEO blog draft",
            "language": "English",
            "save_draft": True,
        },
    )
    assert gen.status_code == 201
    c_body = gen.json()
    assert c_body["review_status"] == "pending_review"
    assert c_body["generation_mode"] in ("ollama_live", "template_demo_fallback")

    hist = client.get("/api/content/history")
    assert hist.status_code == 200
    assert len(hist.json()) >= 1

    plan = client.post(
        "/api/study-plan/generate",
        json={
            "preparation_level": "Beginner",
            "daily_hours": 5.0,
            "plan_duration_days": 7,
            "preferred_subjects": ["Indian Polity", "History"],
            "weak_topics": ["Economy"],
        },
    )
    assert plan.status_code == 201
    assert len(plan.json()["schedule"]) == 7


def test_copilot_competitors_reports_and_automations(client):
    chat = client.post(
        "/api/copilot/chat",
        json={"message": "Which acquisition channel performs best?", "period_days": 30},
    )
    assert chat.status_code == 200
    assert len(chat.json()["observations"]) >= 1
    assert len(chat.json()["suggested_actions"]) >= 1

    comps = client.get("/api/competitors")
    assert comps.status_code == 200
    assert len(comps.json()) == 6

    rep = client.post("/api/reports/generate", json={"report_type": "weekly", "period_days": 7})
    assert rep.status_code == 201
    rep_id = rep.json()["id"]
    exp_md = client.get(f"/api/reports/{rep_id}/export?format=markdown")
    assert exp_md.status_code == 200
    assert "SYNTHETIC DEMONSTRATION DATA" in exp_md.text

    auto = client.get("/api/automations")
    assert auto.status_code == 200
    assert len(auto.json()["workflows"]) == 5

    blocked = client.post(
        "/api/automations/trigger",
        json={"workflow_name": "Opt-in Study Reminder Engagement", "consent_verified": False},
    )
    assert blocked.status_code == 201
    assert blocked.json()["status"] == "blocked_no_consent"


def test_read_only_mode_blocks_admin_writes_allows_calculators(client, monkeypatch):
    from app.core.config import get_settings

    settings = get_settings()
    monkeypatch.setattr(settings, "READ_ONLY_MODE", True)

    # Admin write blocked
    blocked_exp = client.post(
        "/api/experiments",
        json={
            "name": "Blocked Write",
            "objective": "Test read only",
            "problem_statement": "Test",
            "hypothesis": "Test",
            "funnel_stage": "Acquisition",
            "target_audience": "All",
            "primary_metric": "CVR",
            "impact_score": 5,
            "confidence_score": 5,
            "ease_score": 5,
        },
    )
    assert blocked_exp.status_code == 403

    # Stateless A/B calculator remains allowed
    ok_ab = client.post(
        "/api/ab-test/calculate",
        json={
            "control_visitors": 1000,
            "control_conversions": 50,
            "variant_visitors": 1000,
            "variant_conversions": 70,
        },
    )
    assert ok_ab.status_code == 200
