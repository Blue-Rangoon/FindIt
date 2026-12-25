from collections import Counter
from flask import Blueprint, request, g
import store
from patterns.factory import get_creator
from patterns.observer import recovery_events
from routes.reports import report_fields, public_report
from routes.auth import public_user
from routes.recovery import case_view
from services.matching import notify_matches
from services.recovery_service import transition, active_cases, CLOSED
from utils import ApiError, ok, body, text, find, admin_required

bp = Blueprint("admin", __name__, url_prefix="/api/admin")

def get_case(case_id):
    return find(store.cases, case_id, "Case")

@bp.get("/dashboard")
@admin_required
def dashboard():
    return ok({"students": sum(u["role"] == "student" for u in store.users.values()),
               "reports_by_type": Counter(r["type"] for r in store.reports.values()),
               "reports_by_status": Counter(r["status"] for r in store.reports.values()),
               "cases_by_status": Counter(c["status"] for c in store.cases.values()),
               "finder_responses": len(store.responses),
               "pending_claims": sum(cl["status"] == "PENDING" for c in store.cases.values() for cl in c["claims"]),
               "pending_cctv": sum(r["status"] == "PENDING" for r in store.cctv.values())})

@bp.get("/stats")
@admin_required
def stats():
    active_cases = [case for case in store.cases.values()
                    if case["status"] not in CLOSED]
    receivable = {"OPEN", "FINDER_RESPONDED", "AWAITING_DEPOSIT"}
    return ok({
        "total_students": sum(user["role"] == "student" for user in store.users.values()),
        "lost_reports": sum(report["type"] == "LOST" for report in store.reports.values()),
        "found_reports": sum(report["type"] == "FOUND" for report in store.reports.values()),
        "pending_responses": sum(
            response["status"] in ("PENDING", "CASE_CREATED")
            for response in store.responses.values()
        ),
        "open_cases": len(active_cases),
        "awaiting_receipt": sum(case["status"] in receivable for case in active_cases),
        "ready_for_collection": sum(case["status"] == "READY_FOR_COLLECTION" for case in active_cases),
        "pending_cctv": sum(item["status"] in ("PENDING", "INFO_REQUESTED") for item in store.cctv.values()),
    })

@bp.get("/students")
@admin_required
def students():
    return ok([public_user(user) for user in store.users.values() if user["role"] == "student"])

@bp.patch("/students/<user_id>")
@admin_required
def set_student_status(user_id):
    user = find(store.users, user_id, "Student")
    if user["role"] != "student":
        raise ApiError("Student not found", 404)
    status = text(body(), "status").upper()
    if status not in ("ACTIVE", "SUSPENDED"):
        raise ApiError("status must be ACTIVE or SUSPENDED")
    user["status"] = status
    store.audit(g.user["id"], f"STUDENT:{status}", user_id)
    return ok(public_user(user))

@bp.get("/reports")
@admin_required
def all_reports():
    return ok([public_report(r) for r in store.reports.values()])

@bp.patch("/reports/<report_id>")
@admin_required
def moderate(report_id):
    r = find(store.reports, report_id, "Report")
    status = text(body(), "status").upper()
    status = {"OPEN": "ACTIVE", "ARCHIVED": "REMOVED"}.get(status, status)
    if status not in ("ACTIVE", "CLOSED", "REMOVED"):
        raise ApiError("status must be ACTIVE, CLOSED or REMOVED")
    if status != "ACTIVE" and active_cases(report_id):
        raise ApiError("Resolve this report's active cases first", 409)
    r["status"] = status
    r["updated_at"] = store.now()
    store.audit(g.user["id"], f"REPORT:{status}", report_id)
    return ok(public_report(r))

@bp.get("/responses")
@admin_required
def finder_responses():
    return ok(list(store.responses.values()))

@bp.get("/recovery-cases")
@admin_required
def cases():
    status = request.args.get("status", "").upper()
    return ok([case_view(c) for c in store.cases.values() if not status or c["status"] == status])

@bp.get("/recovery-cases/<case_id>")
@admin_required
def get_recovery_case(case_id):
    return ok(case_view(get_case(case_id)))

@bp.patch("/recovery-cases/<case_id>/assign")
@admin_required
def assign(case_id):
    case = get_case(case_id)
    admin_id = text(body(), "admin_id", required=False) or g.user["id"]
    if store.users.get(admin_id, {}).get("role") != "admin":
        raise ApiError("admin_id must belong to an admin")
    case["assigned_admin"] = admin_id
    store.audit(g.user["id"], "ASSIGNED", case_id)
    return ok(case)

@bp.patch("/recovery-cases/<case_id>/status")
@admin_required
def change_status(case_id):
    case = get_case(case_id)
    status = text(body(), "status").upper()
    if status not in ("FINDER_RESPONDED", "AWAITING_DEPOSIT", "CANCELLED", "REJECTED"):
        raise ApiError("Use receive-item, claim decision or release-item for that status")
    transition(case, status, g.user)
    return ok(case)

@bp.post("/recovery-cases/<case_id>/receive")
@bp.post("/recovery-cases/<case_id>/receive-item")
@admin_required
def receive(case_id):
    case = get_case(case_id)
    checks = (request.get_json(silent=True) or {}).get("checks", [])
    if not isinstance(checks, list) or not all(isinstance(item, str) for item in checks):
        raise ApiError("'checks' must be a list of strings")
    details = f"Item for {case_id} received at the office"
    if checks:
        details += f". Checks confirmed: {'; '.join(checks)}"
    transition(case, "ITEM_RECEIVED", g.user, details, "ITEM_RECEIVED")
    return ok(case_view(case))

@bp.post("/recovery-cases/<case_id>/verify")
@admin_required
def verify(case_id):
    case = get_case(case_id)
    checks = (request.get_json(silent=True) or {}).get("checks", [])
    if not isinstance(checks, list) or not all(isinstance(item, str) for item in checks):
        raise ApiError("'checks' must be a list of strings")
    details = f"Item for {case_id} verified and ready for collection"
    if checks:
        details += f". Checks confirmed: {'; '.join(checks)}"
    transition(
        case, "READY_FOR_COLLECTION", g.user, details, "COLLECTION_READY",
    )
    return ok(case_view(case))

@bp.patch("/recovery-cases/<case_id>/claims/<claim_id>")
@admin_required
def decide_claim(case_id, claim_id):
    case = get_case(case_id)
    claim = next((c for c in case["claims"] if c["id"] == claim_id), None)
    if not claim or claim["status"] != "PENDING" or case["status"] in CLOSED:
        raise ApiError("No pending claim with that ID on an open case", 409)
    decision = text(body(), "decision").upper()
    if decision not in ("APPROVED", "REJECTED"):
        raise ApiError("decision must be APPROVED or REJECTED")
    if decision == "APPROVED":
        if case["status"] != "ITEM_RECEIVED":
            raise ApiError("The item must be received before approving a claim", 409)
        found = case["found_report_id"]
        if found and any(c["status"] == "READY_FOR_COLLECTION" for c in active_cases(found)):
            raise ApiError("Another claim on this item is already approved", 409)
    claim["status"] = decision
    claim["reviewed_by"] = g.user["id"]
    claim["reviewed_at"] = store.now()
    store.audit(g.user["id"], f"CLAIM:{decision}", case_id)
    recovery_events.publish("CLAIM_DECISION", case, [case["owner_id"]], f"Your claim on {case_id} was {decision}")
    if decision == "APPROVED":
        transition(case, "READY_FOR_COLLECTION", g.user, f"{case_id} is ready for collection", "COLLECTION_READY")
    return ok(case_view(case))

@bp.post("/recovery-cases/<case_id>/collect")
@bp.post("/recovery-cases/<case_id>/release-item")
@admin_required
def release(case_id):
    case = get_case(case_id)
    checks = (request.get_json(silent=True) or {}).get("checks", [])
    if not isinstance(checks, list) or not all(isinstance(item, str) for item in checks):
        raise ApiError("'checks' must be a list of strings")
    details = f"{case_id} completed: item collected"
    if checks:
        details += f". Checks confirmed: {'; '.join(checks)}"
    transition(case, "COLLECTED", g.user, details, "CASE_COMPLETED")
    for rid in filter(None, (case["lost_report_id"], case["found_report_id"])):
        store.reports[rid]["status"] = "CLOSED"
        store.reports[rid]["updated_at"] = store.now()
        for other in active_cases(rid):
            transition(other, "CANCELLED", g.user)
    return ok(case_view(case))

@bp.post("/recovery-cases/<case_id>/reject")
@admin_required
def reject_case(case_id):
    case = get_case(case_id)
    reason = text(body(), "reason")
    transition(case, "REJECTED", g.user, reason, "CASE_REJECTED")
    case["admin_notes"] = reason
    return ok(case_view(case))

@bp.post("/recovery-cases/<case_id>/notes")
@admin_required
def add_case_note(case_id):
    case = get_case(case_id)
    note = text(body(), "note")
    case["admin_notes"] = note
    case.setdefault("history", []).append({
        "event": "ADMIN_NOTE", "status": case["status"], "note": note, "at": store.now(),
    })
    store.audit(g.user["id"], "CASE_NOTE", case_id, note)
    return ok(case_view(case))

@bp.post("/office-items")
@bp.post("/found-items")
@admin_required
def office_item():
    report = get_creator("FOUND", office_held=True).create(g.user, report_fields(body()))
    notify_matches(report)
    return ok(public_report(report), 201)

@bp.get("/audit")
@bp.get("/audit-logs")
@admin_required
def audit():
    result = []
    for item in reversed(store.audit_log):
        actor = store.users.get(item.get("actor"), {})
        result.append({
            **item, "admin_id": actor.get("id") if actor.get("role") == "admin" else None,
            "admin_name": actor.get("name", "") if actor.get("role") == "admin" else "",
            "target": item.get("target"), "entity_id": item.get("target"),
            "description": item.get("description", item["action"]),
        })
    return ok(result)

@bp.get("/cctv-requests")
@admin_required
def cctv_requests():
    return ok(list(store.cctv.values()))
