import store
from patterns.observer import recovery_events
from utils import ApiError

CLOSED = ("COLLECTED", "CANCELLED", "REJECTED")
_END = {"CANCELLED", "REJECTED"}
TRANSITIONS = {
    "OPEN": {"FINDER_RESPONDED", "AWAITING_DEPOSIT", "ITEM_RECEIVED"} | _END,
    "FINDER_RESPONDED": {"AWAITING_DEPOSIT", "ITEM_RECEIVED"} | _END,
    "AWAITING_DEPOSIT": {"ITEM_RECEIVED"} | _END,
    "ITEM_RECEIVED": {"READY_FOR_COLLECTION"} | _END,
    "READY_FOR_COLLECTION": {"COLLECTED"} | _END,
    "COLLECTED": set(), "CANCELLED": set(), "REJECTED": set(),
}

def transition(case, status, actor, message=None, event="STATUS_CHANGED"):
    if status not in TRANSITIONS[case["status"]]:
        raise ApiError(f"Cannot move case from {case['status']} to {status}", 409)
    case["status"] = status
    case["updated_at"] = store.now()
    store.audit(actor["id"], f"STATUS:{status}", case["id"], message)
    if status == "ITEM_RECEIVED":
        handover = case.setdefault("handover", {})
        handover.update({
            "received_by_admin": actor["id"] if actor.get("role") == "admin" else None,
            "received_at": case["updated_at"],
            "receipt_notes": message or "",
        })
        case["item_storage"] = {
            "storage_location": "Lost & Found office",
            "storage_reference": case.get("tracking_id", case["id"]),
            "received_at": case["updated_at"],
            "released_at": None,
        }
    elif status == "COLLECTED":
        handover = case.setdefault("handover", {})
        handover.update({
            "released_by_admin": actor["id"] if actor.get("role") == "admin" else None,
            "released_at": case["updated_at"],
            "release_notes": message or "",
        })
        if case.get("item_storage"):
            case["item_storage"]["released_at"] = case["updated_at"]
    recovery_events.publish(event, case, [case["owner_id"]], message or f"Case {case['id']} is now {status}")

def create_case(owner_id, actor, lost_id=None, found_id=None):
    case_id = store.new_id("FIND")
    related_report = store.reports.get(found_id) if found_id else None
    finder_id = related_report["owner_id"] if related_report else None
    if lost_id and owner_id != actor["id"]:
        finder_id = actor["id"]
    case = {"id": case_id, "tracking_id": store.new_id("RCV"), "owner_id": owner_id,
            "finder_id": finder_id, "lost_report_id": lost_id,
            "found_report_id": found_id, "status": "OPEN", "assigned_admin": None,
            "response_ids": [], "claims": [], "history": [], "created_at": store.now()}
    case["updated_at"] = case["created_at"]
    store.cases[case["id"]] = case
    store.audit(actor["id"], "CASE_CREATED", case["id"])
    recovery_events.publish("CASE_CREATED", case, [owner_id], f"Recovery case {case['id']} created")
    found = store.reports.get(found_id)
    if found and found["office_held"]:
        transition(case, "ITEM_RECEIVED", actor, f"Item for {case['id']} is at the office", "ITEM_RECEIVED")
    return case

def active_cases(report_id):
    return [c for c in store.cases.values() if c["status"] not in CLOSED
            and report_id in (c["lost_report_id"], c["found_report_id"])]
