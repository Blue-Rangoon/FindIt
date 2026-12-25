from flask import Blueprint, request, g
import store
from patterns.chain import claim_chain
from patterns.factory import get_creator
from patterns.observer import recovery_events
from services.matching import find_matches, notify_matches
from services.recovery_service import active_cases, create_case, transition
from utils import ApiError, ok, body, text, past_date, iso_date, images, find, login_required, student_required

bp = Blueprint("reports", __name__, url_prefix="/api/reports")
LIMITS = {"title": 120, "category": 50, "description": 1000, "location": 200}

def public_report(r):
    hidden = {"owner_id"}
    image_url = r.get("image_url") or r.get("imageUrl")
    if not image_url and r.get("images"):
        image_url = r["images"][0]
    result = {
        **{k: v for k, v in r.items() if k not in hidden},
        "tracking_id": r.get("tracking_id", r["id"]),
        "reporter_anonymous_id": r.get("anonymous_id"),
        "image_url": image_url,
        "origin": "OFFICE" if r.get("office_held") else "STUDENT",
        "responses_count": sum(1 for response in store.responses.values()
                               if response["report_id"] == r["id"]),
        "is_mine": r["owner_id"] == g.user["id"],
    }
    if r["owner_id"] == g.user["id"] or g.user["role"] == "admin":
        result["reporter_id"] = r["owner_id"]
    return result

def report_fields(data):
    date_data = {**data, "date": data.get("date") or data.get("incident_date")}
    fields = {k: text(data, k, max_len=n) for k, n in LIMITS.items()}
    image_url = data.get("imageUrl", data.get("image_url", ""))
    if not isinstance(image_url, str) or len(image_url) > 2048:
        raise ApiError("'imageUrl' must be a valid image URL")
    if image_url and not image_url.startswith(("http://", "https://", "/api/uploads/", "data:image/")):
        raise ApiError("'imageUrl' must be an HTTP URL or a FindIt upload")
    time = text(data, "time", required=False, max_len=5)
    if time:
        import re
        from datetime import datetime
        if not re.fullmatch(r"\d{2}:\d{2}", time):
            raise ApiError("'time' must be HH:MM")
        try:
            time = datetime.strptime(time, "%H:%M").strftime("%H:%M")
        except ValueError:
            raise ApiError("'time' must be HH:MM")
    return {
        **fields, "date": past_date(date_data, "date"), "time": time or None,
        "images": images(data), "image_url": image_url or None,
    }

def visible(report_id):
    r = find(store.reports, report_id, "Report")
    if r["status"] != "ACTIVE" and r["owner_id"] != g.user["id"] and g.user["role"] != "admin":
        raise ApiError("Report not found", 404)
    return r

def owned(report_id):
    r = visible(report_id)
    if r["owner_id"] != g.user["id"]:
        raise ApiError("You can only change your own reports", 403)
    if r["status"] != "ACTIVE":
        raise ApiError("Report is closed", 409)
    return r

@bp.post("")
@student_required
def create():
    data = body()
    try:
        creator = get_creator(text(data, "type").upper())
    except ValueError as e:
        raise ApiError(str(e))
    report = creator.create(g.user, report_fields(data))
    notify_matches(report)
    return ok(public_report(report), 201)

@bp.get("")
@login_required
def list_reports():
    q = request.args
    mine = q.get("mine") == "true"
    report_type = q.get("type", "").upper()
    if report_type == "ALL":
        report_type = ""
    if report_type and report_type not in ("LOST", "FOUND"):
        raise ApiError("type must be LOST or FOUND")
    date_from = iso_date(q["from"], "from") if q.get("from") else None
    date_to = iso_date(q["to"], "to") if q.get("to") else None
    if date_from and date_to and date_from > date_to:
        raise ApiError("'from' must be on or before 'to'")
    result = []
    for r in store.reports.values():
        if mine and r["owner_id"] != g.user["id"]:
            continue
        if not mine and r["status"] != "ACTIVE":
            continue
        if report_type and report_type != r["type"]:
            continue
        if q.get("category") and q["category"].lower() != r["category"].lower():
            continue
        if q.get("location", "").lower() not in r["location"].lower():
            continue
        search = q.get("q", q.get("search", "")).lower()
        if search not in f"{r['title']} {r['description']} {r['location']} {r.get('tracking_id', '')}".lower():
            continue
        if (date_from and r["date"] < date_from) or (date_to and r["date"] > date_to):
            continue
        result.append(public_report(r))
    return ok(sorted(result, key=lambda r: r["created_at"], reverse=q.get("sort") != "oldest"))

@bp.get("/mine")
@student_required
def mine():
    report_type = request.args.get("type", "").upper()
    if report_type and report_type not in ("LOST", "FOUND"):
        raise ApiError("type must be LOST or FOUND")
    result = [public_report(r) for r in store.reports.values()
              if r["owner_id"] == g.user["id"] and (not report_type or r["type"] == report_type)]
    return ok(sorted(result, key=lambda r: r["created_at"], reverse=True))

@bp.get("/<report_id>")
@login_required
def get_report(report_id):
    return ok(public_report(visible(report_id)))

@bp.get("/<report_id>/matches")
@login_required
def matches(report_id):
    r = visible(report_id)
    if g.user["role"] != "admin" and r["owner_id"] != g.user["id"]:
        raise ApiError("Not allowed", 403)
    found = find_matches(r, request.args.get("strategy"))
    return ok([{"score": s, "report": public_report(o), "note": "Suggestion only"} for s, o in found])

@bp.patch("/<report_id>")
@student_required
def edit(report_id):
    r = owned(report_id)
    if any(c["claims"] for c in active_cases(report_id)):
        raise ApiError("Cannot edit a report with a claim in progress", 409)
    r.update(report_fields({**r, **body()}))
    r["updated_at"] = store.now()
    return ok(public_report(r))

@bp.delete("/<report_id>")
@student_required
def close(report_id):
    r = owned(report_id)
    linked = active_cases(report_id)
    if any(c["status"] in ("ITEM_RECEIVED", "READY_FOR_COLLECTION") for c in linked):
        raise ApiError("Item is at the office; contact an admin", 409)
    for case in linked:
        transition(case, "CANCELLED", g.user)
    r["status"] = "CLOSED"
    r["updated_at"] = store.now()
    return ok(public_report(r))

@bp.post("/<report_id>/responses")
@student_required
def respond(report_id):
    r = visible(report_id)
    if r["type"] != "LOST" or r["status"] != "ACTIVE":
        raise ApiError("Responses are only accepted on active LOST reports", 409)
    if r["owner_id"] == g.user["id"]:
        raise ApiError("You cannot respond to your own report", 403)
    data = body()
    description, pictures = text(data, "description"), images(data)
    case = next((c for c in active_cases(report_id) if c["lost_report_id"] == report_id), None)
    case = case or create_case(r["owner_id"], g.user, lost_id=report_id)
    response = {"id": store.new_id("RSP"), "report_id": report_id, "case_id": case["id"],
                "reference_id": store.new_id("REF"),
                "finder_id": g.user["id"], "anonymous_id": g.user["anonymous_id"],
                "finder_anonymous_id": g.user["anonymous_id"],
                "description": description, "images": pictures,
                "image_url": data.get("imageUrl") or data.get("image_url") or (pictures[0] if pictures else None),
                "status": "CASE_CREATED", "created_at": store.now()}
    store.responses[response["id"]] = response
    case["response_ids"].append(response["id"])
    case["finder_id"] = g.user["id"]
    message = f"Someone responded to your lost report (case {case['id']})"
    if case["status"] == "OPEN":
        transition(case, "FINDER_RESPONDED", g.user, message, "FINDER_RESPONSE")
        transition(case, "AWAITING_DEPOSIT", g.user, "Finder will bring the item to the office")
    else:
        recovery_events.publish("FINDER_RESPONSE", case, [r["owner_id"]], message)
    return ok({**response, "tracking_id": case["id"]}, 201)

@bp.get("/<report_id>/responses")
@login_required
def list_responses(report_id):
    visible(report_id)
    result = [response for response in store.responses.values()
              if response["report_id"] == report_id]
    return ok(sorted(result, key=lambda item: item["created_at"], reverse=True))

@bp.post("/<report_id>/claims")
@student_required
def claim_report(report_id):
    report = visible(report_id)
    if report["type"] != "FOUND" or report["owner_id"] == g.user["id"]:
        raise ApiError("You can only claim another user's FOUND report", 403)
    data = body()
    proof = text(data, "description")
    if len(proof) < 20:
        raise ApiError("Describe identifying features in at least 20 characters", 422)
    case = next((c for c in active_cases(report_id)
                 if c["found_report_id"] == report_id and c["owner_id"] == g.user["id"]), None)
    if case is None:
        case = create_case(g.user["id"], g.user, found_id=report_id)
        case["finder_id"] = report["owner_id"]
    claim = {
        "id": store.new_id("CLM"), "proof": proof,
        "evidence_url": text(data, "evidence", required=False, max_len=2048) or None,
        "status": "PENDING", "claimant_id": g.user["id"], "created_at": store.now(),
    }
    claim_chain.handle(case, g.user, claim)
    case["claims"].append(claim)
    store.audit(g.user["id"], "CLAIM_SUBMITTED", case["id"])
    return ok({
        "id": case["id"], "tracking_id": case.get("tracking_id", case["id"]),
        "report_id": report_id, "claim_id": claim["id"], "owner_id": g.user["id"],
        "finder_id": report["owner_id"], "status": case["status"],
        "created_at": case["created_at"], "updated_at": case.get("updated_at", case["created_at"]),
    }, 201)
