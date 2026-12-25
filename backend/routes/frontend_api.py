import secrets
from pathlib import Path

from flask import Blueprint, current_app, g, request, send_from_directory

import store
from utils import ApiError, ok, student_required

bp = Blueprint("frontend_api", __name__, url_prefix="/api")
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}

@bp.get("/departments")
def departments():
    return ok(store.list_lookups("Departments"))


@bp.get("/item-categories")
def item_categories():
    return ok(store.list_lookups("ItemCategories"))


@bp.get("/campus-locations")
def campus_locations():
    return ok(store.list_lookups("CampusLocations"))


@bp.get("/responses/mine")
@student_required
def my_responses():
    result = [response for response in store.responses.values()
              if response["finder_id"] == g.user["id"]]
    return ok(sorted(result, key=lambda item: item["created_at"], reverse=True))


@bp.get("/stats")
def platform_stats():
    return ok({
        "total_reports": len(store.reports),
        "reunited": sum(case["status"] == "COLLECTED" for case in store.cases.values()),
        "active_reports": sum(report["status"] in ("ACTIVE", "IN_RECOVERY")
                              for report in store.reports.values()),
        "verified_students": sum(
            user["role"] == "student" and user["verified"] for user in store.users.values()
        ),
    })


@bp.post("/uploads/image")
@student_required
def upload_image():
    image = request.files.get("image")
    if image is None or not image.filename:
        raise ApiError("Choose an image to upload")
    suffix = Path(image.filename).suffix.lower()
    if suffix not in IMAGE_EXTENSIONS or not image.mimetype.startswith("image/"):
        raise ApiError("Image must be jpg, jpeg, png, gif or webp")
    folder = Path(current_app.config["UPLOAD_FOLDER"])
    folder.mkdir(parents=True, exist_ok=True)
    filename = f"{secrets.token_hex(16)}{suffix}"
    image.save(folder / filename)
    return ok({"url": f"{request.host_url.rstrip('/')}/api/uploads/{filename}"}, 201)


@bp.get("/uploads/<filename>")
def get_upload(filename):
    return send_from_directory(current_app.config["UPLOAD_FOLDER"], filename)
