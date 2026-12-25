import os
import re
from datetime import date, datetime, timezone
from functools import wraps
from flask import request, jsonify, g
import store

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}

class ApiError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message, self.status = message, status

def ok(data=None, status=200):
    return jsonify({"success": True, "data": data}), status

def body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("A JSON object body is required")
    return data

def text(data, field, required=True, max_len=1000):
    value = data.get(field, "")
    if not isinstance(value, str):
        raise ApiError(f"'{field}' must be a string")
    value = value.strip()
    if required and not value:
        raise ApiError(f"'{field}' is required")
    if len(value) > max_len:
        raise ApiError(f"'{field}' exceeds {max_len} characters")
    return value

def past_date(data, field):
    value = text(data, field, max_len=10)
    parsed = date.fromisoformat(iso_date(value, field))
    if parsed > date.today():
        raise ApiError(f"'{field}' cannot be in the future")
    return parsed.isoformat()

def iso_date(value, field):
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        raise ApiError(f"'{field}' must be YYYY-MM-DD")
    try:
        parsed = date.fromisoformat(value)
    except ValueError:
        raise ApiError(f"'{field}' must be YYYY-MM-DD")
    return parsed.isoformat()

def images(data):
    names = data.get("images", [])
    if not isinstance(names, list) or len(names) > 5:
        raise ApiError("'images' must be a list of at most 5 filenames")
    for n in names:
        if (not isinstance(n, str) or len(n) > 200 or n != os.path.basename(n)
                or "/" in n or "\\" in n
                or os.path.splitext(n)[1].lower() not in IMAGE_EXTENSIONS):
            raise ApiError("Images must be jpg, jpeg, png, gif or webp filenames")
    return names

def find(collection, key, label):
    if key not in collection:
        raise ApiError(f"{label} not found", 404)
    return collection[key]

def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = request.headers.get("Authorization", "").removeprefix("Bearer ").strip()
        session = store.tokens.get(token)
        if not session or session["expires"] < datetime.now(timezone.utc):
            store.tokens.pop(token, None)
            raise ApiError("Authentication required", 401)
        g.user, g.token = store.users[session["user_id"]], token
        return fn(*args, **kwargs)
    return wrapper

def role_required(role):
    def decorator(fn):
        @login_required
        @wraps(fn)
        def wrapper(*args, **kwargs):
            if g.user["role"] != role:
                raise ApiError(f"{role.title()} access only", 403)
            return fn(*args, **kwargs)
        return wrapper
    return decorator

admin_required = role_required("admin")
student_required = role_required("student")
