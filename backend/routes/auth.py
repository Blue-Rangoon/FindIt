import re, secrets
from datetime import datetime, timedelta, timezone
from flask import Blueprint, current_app, g
from werkzeug.security import generate_password_hash, check_password_hash
import store
from utils import ApiError, ok, body, text, login_required

bp = Blueprint("auth", __name__, url_prefix="/api/auth")

def public_user(u):
    return {
        "id": u["id"], "name": u["name"], "email": u["email"], "role": u["role"],
        "anonymous_id": u["anonymous_id"], "verified": u["verified"],
        "roll_number": u.get("roll_number") or "", "department": u.get("department") or "",
        "status": u.get("status", "ACTIVE"), "created_at": u.get("created_at", store.now()),
    }

def make_user(name, email, password, role="student", verified=False, roll_number="", department=""):
    user = {"id": store.new_id("USR"), "name": name, "email": email, "role": role,
            "anonymous_id": store.new_id("ANON"), "password_hash": generate_password_hash(password),
            "verified": verified, "code": None if verified else secrets.token_hex(3),
            "roll_number": roll_number or None, "department": department, "status": "ACTIVE",
            "created_at": store.now()}
    store.users[user["id"]] = user
    return user

def by_email(email):
    return next((u for u in store.users.values() if u["email"] == email), None)

def issue_token(user):
    token = secrets.token_urlsafe(32)
    expires = datetime.now(timezone.utc) + timedelta(hours=current_app.config["TOKEN_HOURS"])
    store.tokens[token] = {"user_id": user["id"], "expires": expires}
    return token

@bp.post("/register")
def register():
    data = body()
    name, email = text(data, "name", max_len=100), text(data, "email", max_len=200).lower()
    password = text(data, "password", max_len=128)
    roll_number = text(data, "rollNumber", required=False, max_len=40) or text(
        data, "roll_number", required=False, max_len=40
    )
    department = text(data, "department", required=False, max_len=100)
    domain = current_app.config["UNIVERSITY_DOMAIN"]
    if not re.fullmatch(rf"[a-z0-9._%+-]+@{re.escape(domain)}", email):
        raise ApiError(f"Use your @{domain} email")
    if len(password) < 8:
        raise ApiError("Password must be at least 8 characters")
    if by_email(email):
        raise ApiError("Email already registered", 409)
    if roll_number and any((u.get("roll_number") or "").lower() == roll_number.lower()
                           for u in store.users.values()):
        raise ApiError("Roll number already registered", 409)
    # This app has no email delivery/verification screen, so local registration is immediately usable.
    user = make_user(name, email, password, verified=True, roll_number=roll_number, department=department)
    return ok({"token": issue_token(user), "user": public_user(user)}, 201)

@bp.post("/verify-email")
def verify_email():
    data = body()
    user = by_email(text(data, "email").lower())
    code = text(data, "code", max_len=20)
    if not user or not user["code"] or not secrets.compare_digest(user["code"].encode(), code.encode()):
        raise ApiError("Invalid email or code")
    user.update(verified=True, code=None)
    return ok(public_user(user))

@bp.post("/login")
def login():
    data = body()
    user = by_email(text(data, "email").lower())
    if not user or not check_password_hash(user["password_hash"], text(data, "password", max_len=128)):
        raise ApiError("Invalid email or password", 401)
    if user.get("status") == "SUSPENDED":
        raise ApiError("This account has been suspended. Contact the Lost & Found office.", 403)
    if not user["verified"]:
        raise ApiError("Verify your email first", 403)
    return ok({"token": issue_token(user), "user": public_user(user)})

@bp.post("/logout")
@login_required
def logout():
    store.tokens.pop(g.token, None)
    return ok()

@bp.get("/me")
@login_required
def me():
    return ok(public_user(g.user))
