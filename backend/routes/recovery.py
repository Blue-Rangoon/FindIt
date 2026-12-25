from flask import Blueprint, g
import store
from patterns.chain import claim_chain
from services.recovery_service import create_case
from utils import ApiError, ok, body, text, find, login_required, student_required

bp = Blueprint("recovery", __name__, url_prefix="/api/recovery-cases")

def is_finder(case):
    return case.get("finder_id") == g.user["id"] or any(
        store.responses[i]["finder_id"] == g.user["id"]
        for i in case.get("response_ids", []) if i in store.responses
    )

def case_view(case):
    is_admin = g.user["role"] == "admin"
    is_owner = case["owner_id"] == g.user["id"]
    if not is_admin and not is_owner and not is_finder(case):
        return {"id": case["id"], "status": case["status"]}

    history = [{
        "id": h.get("id", f"{case['id']}-{index}"),
        "status": h["status"],
        "label": h.get("event", "").replace("_", " ").title(),
        "description": h.get("note", ""),
        "actor": "Admin" if is_admin else "System",
        "created_at": h.get("at"),
    } for index, h in enumerate(case.get("history", []))]
    if not is_admin and not is_owner:
        return {
            "id": case["id"], "tracking_id": case.get("tracking_id", case["id"]),
            "report_id": case.get("lost_report_id") or case.get("found_report_id"),
            "response_id": (case.get("response_ids") or [None])[0],
            "status": case["status"], "created_at": case["created_at"],
            "updated_at": case.get("updated_at", case["created_at"]), "history": history,
        }

    view = {
        **case,
        "tracking_id": case.get("tracking_id", case["id"]),
        "report_id": case.get("lost_report_id") or case.get("found_report_id"),
        "response_id": (case.get("response_ids") or [None])[0],
        "claim_id": case["claims"][-1]["id"] if case.get("claims") else None,
        "assigned_admin_id": case.get("assigned_admin"),
        "admin_notes": case.get("admin_notes"),
        "history": history,
        "responses": [store.responses[i] for i in case.get("response_ids", []) if i in store.responses],
    }
    if not is_admin:
        view.pop("assigned_admin", None)
        view.pop("assigned_admin_id", None)
        view["responses"] = [{
            key: value for key, value in response.items()
            if key not in ("finder_id", "finderId")
        } for response in view["responses"]]
    return view

@bp.get("")
@login_required
def list_cases():
    return ok([case_view(c) for c in store.cases.values()
               if g.user["role"] == "admin" or c["owner_id"] == g.user["id"] or is_finder(c)])

@bp.post("")
@student_required
def open_case():
    data = body()
    lost_id = text(data, "lost_report_id", required=False) or None
    found_id = text(data, "found_report_id", required=False) or None
    if not (lost_id or found_id):
        raise ApiError("Provide lost_report_id and/or found_report_id")
    for rid, kind in ((lost_id, "LOST"), (found_id, "FOUND")):
        if rid:
            r = find(store.reports, rid, "Report")
            if r["type"] != kind or r["status"] != "ACTIVE":
                raise ApiError(f"{rid} must be an active {kind} report", 409)
    if lost_id and store.reports[lost_id]["owner_id"] != g.user["id"]:
        raise ApiError("The LOST report must be yours", 403)
    if found_id and store.reports[found_id]["owner_id"] == g.user["id"]:
        raise ApiError("You cannot claim an item you reported as found", 403)
    linked_ids = {rid for rid in (lost_id, found_id) if rid}
    mine = [c for c in store.cases.values()
            if c["status"] not in ("COLLECTED", "CANCELLED", "REJECTED")
            and c["owner_id"] == g.user["id"]
            and linked_ids.intersection((c["lost_report_id"], c["found_report_id"]))]
    if mine:
        raise ApiError(f"You already have an active case: {mine[0]['id']}", 409)
    return ok(case_view(create_case(g.user["id"], g.user, lost_id, found_id)), 201)

@bp.get("/<case_id>")
@login_required
def get_case(case_id):
    case = find(store.cases, case_id, "Case")
    if g.user["role"] != "admin" and case["owner_id"] != g.user["id"] and not is_finder(case):
        raise ApiError("Case not found", 404)
    return ok(case_view(case))

@bp.post("/<case_id>/claims")
@student_required
def submit_claim(case_id):
    case = find(store.cases, case_id, "Case")
    data = body()
    proof = text(data, "proof", required=False) or text(data, "description")
    claim = {
        "id": store.new_id("CLM"), "proof": proof,
        "evidence_url": text(data, "evidence", required=False, max_len=2048) or None,
        "claimant_id": g.user["id"], "status": "PENDING", "created_at": store.now(),
    }
    claim_chain.handle(case, g.user, claim)
    case["claims"].append(claim)
    store.audit(g.user["id"], "CLAIM_SUBMITTED", case_id)
    return ok(claim, 201)
