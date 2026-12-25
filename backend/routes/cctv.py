import re
from datetime import datetime
from flask import Blueprint, g, request
import store
from services.notification_service import notification_service
from utils import ApiError, ok, body, text, past_date, find, login_required, student_required, admin_required

bp = Blueprint("cctv", __name__, url_prefix="/api")

def clock(data, field):
    value = text(data, field, max_len=5)
    if not re.fullmatch(r"\d{2}:\d{2}", value):
        raise ApiError(f"'{field}' must be HH:MM")
    try:
        return datetime.strptime(value, "%H:%M").strftime("%H:%M")
    except ValueError:
        raise ApiError(f"'{field}' must be HH:MM")

@bp.post("/cctv-requests")
@student_required
def create():
    data = body()
    report_id = text(data, "report_id", required=False) or text(data, "reportId", required=False)
    if report_id:
        report = find(store.reports, report_id, "Report")
        if report["owner_id"] != g.user["id"] or report["type"] != "LOST" or report["status"] != "ACTIVE":
            raise ApiError("You need your own active LOST report", 403)
    time_range = text(data, "timeRange", required=False)
    if time_range:
        match = re.fullmatch(r"\s*(\d{2}:\d{2})\s*(?:-|–|—|to)\s*(\d{2}:\d{2})\s*", time_range, re.IGNORECASE)
        if not match:
            raise ApiError("'timeRange' must be HH:MM - HH:MM")
        data = {**data, "time_from": match.group(1), "time_to": match.group(2)}
    start, end = clock(data, "time_from"), clock(data, "time_to")
    if start >= end:
        raise ApiError("time_from must be before time_to")
    date_data = {**data, "incident_date": data.get("incident_date") or data.get("date")}
    incident_date = past_date(date_data, "incident_date")
    location = text(data, "location", max_len=200)
    reason = text(data, "reason")
    created_at = store.now()
    req = {"id": store.new_id("CCTV"), "report_id": report_id or None, "student_id": g.user["id"],
           "reference_id": store.new_id("CREF"), "location": location,
           "incident_date": incident_date, "date": incident_date,
           "time_from": start, "time_to": end, "time_range": f"{start} - {end}",
           "reason": reason, "student_name": g.user["name"], "admin_note": None,
           "status": "PENDING", "decisions": [], "additional_info": [], "created_at": created_at}
    store.cctv[req["id"]] = req
    return ok(req, 201)

@bp.get("/cctv-requests")
@login_required
def list_requests():
    return ok([r for r in store.cctv.values() if g.user["role"] == "admin" or r["student_id"] == g.user["id"]])

@bp.get("/cctv-requests/mine")
@student_required
def mine():
    return ok([r for r in store.cctv.values() if r["student_id"] == g.user["id"]])

@bp.patch("/cctv-requests/<request_id>")
@student_required
def add_info(request_id):
    req = find(store.cctv, request_id, "Request")
    if req["student_id"] != g.user["id"]:
        raise ApiError("Request not found", 404)
    if req["status"] != "INFO_REQUESTED":
        raise ApiError("No information was requested", 409)
    req["additional_info"].append(text(body(), "additional_info"))
    req["status"] = "PENDING"
    return ok(req)

@bp.patch("/admin/cctv-requests/<request_id>")
@admin_required
def review(request_id):
    req = find(store.cctv, request_id, "Request")
    data = body()
    status = text(data, "status").upper()
    status = {"MORE_INFO": "INFO_REQUESTED"}.get(status, status)
    if status not in ("APPROVED", "REJECTED", "INFO_REQUESTED"):
        raise ApiError("status must be APPROVED, REJECTED or INFO_REQUESTED")
    if req["status"] in ("APPROVED", "REJECTED"):
        raise ApiError("Request already decided", 409)
    note = text(data, "note", required=False)
    req["status"] = status
    req["admin_note"] = note
    req["admin_id"] = g.user["id"]
    req["reviewed_at"] = store.now()
    req["decisions"].append({"status": status, "note": note, "admin_id": g.user["id"], "at": store.now()})
    store.audit(g.user["id"], f"CCTV:{status}", request_id)
    notification_service.notify(
        req["student_id"], "CCTV_UPDATE", f"{request_id}: {status}. {note}".strip(),
        related_report_id=req.get("report_id"),
    )
    return ok(req)
