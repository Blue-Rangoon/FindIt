from flask import Blueprint, g
import store
from utils import ApiError, ok, find, login_required

bp = Blueprint("notifications", __name__, url_prefix="/api/notifications")

@bp.get("")
@login_required
def mine():
    return ok([n for n in store.notifications.values() if n["user_id"] == g.user["id"]])

@bp.patch("/<notification_id>/read")
@login_required
def read(notification_id):
    n = find(store.notifications, notification_id, "Notification")
    if n["user_id"] != g.user["id"]:
        raise ApiError("Notification not found", 404)
    n["read"] = True
    return ok(n)

@bp.post("/read-all")
@login_required
def read_all():
    for item in store.notifications.values():
        if item["user_id"] == g.user["id"]:
            item["read"] = True
    return ok({"updated": True})
