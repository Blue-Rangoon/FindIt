"""SQLite-backed application state shared by the Flask route modules."""
import hashlib
import json
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

users, tokens, reports, responses, cases, cctv, notifications = {}, {}, {}, {}, {}, {}, {}
audit_log = []
_database_path = None
_active_connection = None

LOOKUPS = {
    "Departments": ("department_name", (
        "Computer Science", "Information Technology", "Electronics & Communication",
        "Mechanical Engineering", "Civil Engineering", "Electrical Engineering",
        "Business Administration", "Mathematics", "Physics", "Chemistry", "Other",
    )),
    "ItemCategories": ("category_name", (
        "Electronics", "Bags & Wallets", "Stationery", "Clothing", "Accessories",
        "Documents", "Keys", "Sports & Fitness", "Other",
    )),
    "CampusLocations": ("location_name", (
        "Main Library", "Central Cafeteria", "Engineering Block", "Science Block",
        "Lecture Hall A", "Lecture Hall B", "Computer Lab 1", "Computer Lab 2",
        "Sports Complex", "Student Union", "Auditorium", "Admin Block",
        "Parking Lot", "Bus Stop", "Hostel Block", "Other",
    )),
}

SCHEMA = """
CREATE TABLE IF NOT EXISTS Departments (
    id TEXT PRIMARY KEY,
    department_name TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS ItemCategories (
    id TEXT PRIMARY KEY,
    category_name TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS CampusLocations (
    id TEXT PRIMARY KEY,
    location_name TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS Users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    roll_number TEXT UNIQUE,
    department_id TEXT REFERENCES Departments(id),
    anonymous_id TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL CHECK (role IN ('student', 'admin')),
    is_verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    extra_json TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS ItemReports (
    id TEXT PRIMARY KEY,
    tracking_id TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL REFERENCES Users(id),
    report_type TEXT NOT NULL CHECK (report_type IN ('LOST', 'FOUND')),
    title TEXT NOT NULL,
    category_id TEXT REFERENCES ItemCategories(id),
    description TEXT NOT NULL,
    location_id TEXT REFERENCES CampusLocations(id),
    incident_date TEXT NOT NULL,
    incident_time TEXT,
    image_url TEXT,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    extra_json TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS FinderResponses (
    id TEXT PRIMARY KEY,
    response_id TEXT NOT NULL UNIQUE,
    report_id TEXT NOT NULL REFERENCES ItemReports(id),
    finder_id TEXT NOT NULL REFERENCES Users(id),
    description TEXT NOT NULL,
    image_url TEXT,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    extra_json TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS RecoveryCases (
    id TEXT PRIMARY KEY,
    recovery_tracking_id TEXT NOT NULL UNIQUE,
    lost_report_id TEXT REFERENCES ItemReports(id),
    found_report_id TEXT REFERENCES ItemReports(id),
    finder_response_id TEXT REFERENCES FinderResponses(id),
    owner_id TEXT NOT NULL REFERENCES Users(id),
    finder_id TEXT REFERENCES Users(id),
    assigned_admin_id TEXT REFERENCES Users(id),
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    extra_json TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS Claims (
    id TEXT PRIMARY KEY,
    recovery_case_id TEXT NOT NULL REFERENCES RecoveryCases(id),
    claimant_id TEXT NOT NULL REFERENCES Users(id),
    ownership_description TEXT NOT NULL,
    evidence_url TEXT,
    status TEXT NOT NULL,
    reviewed_by TEXT REFERENCES Users(id),
    reviewed_at TEXT,
    extra_json TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS Notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES Users(id),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL,
    related_report_id TEXT REFERENCES ItemReports(id),
    related_case_id TEXT REFERENCES RecoveryCases(id),
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    extra_json TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS CCTVRequests (
    id TEXT PRIMARY KEY,
    report_id TEXT REFERENCES ItemReports(id),
    student_id TEXT NOT NULL REFERENCES Users(id),
    location TEXT NOT NULL,
    incident_date TEXT NOT NULL,
    time_from TEXT NOT NULL,
    time_to TEXT NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL,
    admin_id TEXT REFERENCES Users(id),
    admin_notes TEXT,
    reviewed_at TEXT,
    created_at TEXT NOT NULL,
    extra_json TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS Handovers (
    id TEXT PRIMARY KEY,
    recovery_case_id TEXT NOT NULL UNIQUE REFERENCES RecoveryCases(id),
    finder_id TEXT REFERENCES Users(id),
    owner_id TEXT NOT NULL REFERENCES Users(id),
    received_by_admin TEXT REFERENCES Users(id),
    released_by_admin TEXT REFERENCES Users(id),
    received_at TEXT,
    released_at TEXT,
    receipt_notes TEXT,
    release_notes TEXT,
    extra_json TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS ItemStorage (
    id TEXT PRIMARY KEY,
    recovery_case_id TEXT NOT NULL UNIQUE REFERENCES RecoveryCases(id),
    storage_location TEXT NOT NULL,
    storage_reference TEXT NOT NULL,
    received_at TEXT NOT NULL,
    released_at TEXT,
    extra_json TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS AuditLogs (
    id TEXT PRIMARY KEY,
    admin_id TEXT REFERENCES Users(id),
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    description TEXT NOT NULL,
    created_at TEXT NOT NULL,
    extra_json TEXT NOT NULL DEFAULT '{}'
);
"""


@contextmanager
def _connection():
    if not _database_path:
        raise RuntimeError("SQLite database is not configured")
    connection = sqlite3.connect(_database_path)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def _clear_state():
    for collection in (users, reports, responses, cases, cctv, notifications, audit_log):
        collection.clear()


def _json(value):
    return json.dumps(value, separators=(",", ":"), ensure_ascii=False)


def _decode(value):
    return json.loads(value or "{}")


def _lookup_id(table, name):
    if not name:
        return None
    column, _ = LOOKUPS[table]
    name = str(name).strip()
    row = _active_connection.execute(
        f'SELECT id FROM "{table}" WHERE lower("{column}") = lower(?)', (name,)
    ).fetchone()
    if row:
        return row["id"]
    item_id = f"{table[:3].upper()}-{hashlib.sha1(name.lower().encode()).hexdigest()[:10].upper()}"
    _active_connection.execute(
        f'INSERT INTO "{table}" (id, "{column}") VALUES (?, ?)', (item_id, name)
    )
    return item_id


def configure(path):
    global _database_path
    _database_path = str(Path(path).resolve())
    Path(_database_path).parent.mkdir(parents=True, exist_ok=True)
    with _connection() as connection:
        connection.executescript(SCHEMA)
        for table, (column, values) in LOOKUPS.items():
            for value in values:
                connection.execute(
                    f'INSERT OR IGNORE INTO "{table}" (id, "{column}") VALUES (?, ?)',
                    (f"{table[:3].upper()}-{hashlib.sha1(value.lower().encode()).hexdigest()[:10].upper()}", value),
                )
    load_state()


def load_state():
    _clear_state()
    with _connection() as connection:
        for table, target in (
            ("Users", users), ("ItemReports", reports), ("FinderResponses", responses),
            ("RecoveryCases", cases), ("CCTVRequests", cctv), ("Notifications", notifications),
        ):
            for row in connection.execute(f'SELECT id, extra_json FROM "{table}"'):
                target[row["id"]] = _decode(row["extra_json"])
        for row in connection.execute("SELECT * FROM Handovers"):
            case = cases.get(row["recovery_case_id"])
            if case is not None:
                case["handover"] = {key: row[key] for key in (
                    "finder_id", "owner_id", "received_by_admin", "released_by_admin",
                    "received_at", "released_at", "receipt_notes", "release_notes",
                )}
        for row in connection.execute("SELECT * FROM ItemStorage"):
            case = cases.get(row["recovery_case_id"])
            if case is not None:
                case["item_storage"] = {key: row[key] for key in (
                    "storage_location", "storage_reference", "received_at", "released_at",
                )}
        for row in connection.execute("SELECT * FROM AuditLogs ORDER BY created_at, id"):
            extra = _decode(row["extra_json"])
            audit_log.append({
                "actor": row["admin_id"], "action": row["action"], "target": row["entity_id"],
                "at": row["created_at"], "description": row["description"], **extra,
            })
def save_state():
    global _active_connection
    with _connection() as connection:
        _active_connection = connection
        try:
            for table in (
                "Claims", "Handovers", "ItemStorage", "Notifications", "CCTVRequests",
                "AuditLogs", "RecoveryCases", "FinderResponses", "ItemReports", "Users",
            ):
                connection.execute(f'DELETE FROM "{table}"')

            for user in users.values():
                department_id = _lookup_id("Departments", user.get("department") or user.get("department_id"))
                connection.execute(
                    """INSERT INTO Users
                    (id, name, email, password_hash, roll_number, department_id, anonymous_id,
                     role, is_verified, created_at, status, extra_json)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (user["id"], user["name"], user["email"], user["password_hash"],
                     user.get("roll_number"), department_id, user["anonymous_id"], user["role"],
                     int(user.get("verified", user.get("is_verified", False))),
                     user.get("created_at", now()), user.get("status", "ACTIVE"), _json(user)),
                )
            for report in reports.values():
                category_id = _lookup_id("ItemCategories", report.get("category") or report.get("category_id"))
                location_id = _lookup_id("CampusLocations", report.get("location") or report.get("location_id"))
                image_url = report.get("image_url") or report.get("imageUrl")
                if not image_url and report.get("images"):
                    image_url = report["images"][0]
                report_id = report["id"]
                connection.execute(
                    """INSERT INTO ItemReports
                    (id, tracking_id, user_id, report_type, title, category_id, description,
                     location_id, incident_date, incident_time, image_url, status, created_at,
                     updated_at, extra_json)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (report_id, report.get("tracking_id", report_id), report["owner_id"],
                     report["type"], report["title"], category_id, report["description"],
                     location_id, report.get("date", now()[:10]), report.get("time"),
                     image_url, report.get("status", "ACTIVE"), report.get("created_at", now()),
                     report.get("updated_at", report.get("created_at", now())), _json(report)),
                )

            for response in responses.values():
                image_url = response.get("image_url") or response.get("imageUrl")
                if not image_url and response.get("images"):
                    image_url = response["images"][0]
                connection.execute(
                    """INSERT INTO FinderResponses
                    (id, response_id, report_id, finder_id, description, image_url, status,
                     created_at, extra_json)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (response["id"], response.get("reference_id", response.get("id")),
                     response["report_id"], response["finder_id"], response["description"],
                     image_url, response.get("status", "PENDING"), response.get("created_at", now()),
                     _json(response)),
                )

            for case in cases.values():
                response_id = (case.get("response_ids") or [None])[0]
                if response_id not in responses:
                    response_id = None
                connection.execute(
                    """INSERT INTO RecoveryCases
                    (id, recovery_tracking_id, lost_report_id, found_report_id, finder_response_id,
                     owner_id, finder_id, assigned_admin_id, status, created_at, updated_at, extra_json)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (case["id"], case.get("tracking_id", case["id"]), case.get("lost_report_id"),
                     case.get("found_report_id"), response_id, case["owner_id"], case.get("finder_id"),
                     case.get("assigned_admin"), case["status"], case.get("created_at", now()),
                     case.get("updated_at", case.get("created_at", now())), _json(case)),
                )
                for claim in case.get("claims", []):
                    connection.execute(
                        """INSERT INTO Claims
                        (id, recovery_case_id, claimant_id, ownership_description, evidence_url,
                         status, reviewed_by, reviewed_at, extra_json)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (claim["id"], case["id"], claim.get("claimant_id", case["owner_id"]),
                         claim.get("proof", claim.get("ownership_description", "")),
                         claim.get("evidence_url"), claim.get("status", "PENDING"),
                         claim.get("reviewed_by"), claim.get("reviewed_at"), _json(claim)),
                    )
                handover = case.get("handover")
                if handover:
                    connection.execute(
                        """INSERT INTO Handovers
                        (id, recovery_case_id, finder_id, owner_id, received_by_admin,
                         released_by_admin, received_at, released_at, receipt_notes, release_notes,
                         extra_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (f"HND-{case['id']}", case["id"], case.get("finder_id"), case["owner_id"],
                         handover.get("received_by_admin"), handover.get("released_by_admin"),
                         handover.get("received_at"), handover.get("released_at"),
                         handover.get("receipt_notes"), handover.get("release_notes"), _json(handover)),
                    )
                storage = case.get("item_storage")
                if storage:
                    connection.execute(
                        """INSERT INTO ItemStorage
                        (id, recovery_case_id, storage_location, storage_reference, received_at,
                         released_at, extra_json) VALUES (?, ?, ?, ?, ?, ?, ?)""",
                        (f"STO-{case['id']}", case["id"], storage["storage_location"],
                         storage["storage_reference"], storage["received_at"],
                         storage.get("released_at"), _json(storage)),
                    )

            for item in notifications.values():
                connection.execute(
                    """INSERT INTO Notifications
                    (id, user_id, title, message, type, related_report_id, related_case_id,
                     is_read, created_at, extra_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (item["id"], item["user_id"], item.get("title", item.get("event", "FindIt update")),
                     item.get("message", ""), item.get("type", item.get("event", "INFO")),
                     item.get("related_report_id"), item.get("related_case_id"),
                     int(item.get("read", False)), item.get("created_at", now()), _json(item)),
                )

            for item in cctv.values():
                decisions = item.get("decisions") or []
                latest = decisions[-1] if decisions else {}
                connection.execute(
                    """INSERT INTO CCTVRequests
                    (id, report_id, student_id, location, incident_date, time_from, time_to, reason,
                     status, admin_id, admin_notes, reviewed_at, created_at, extra_json)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (item["id"], item.get("report_id"), item["student_id"], item["location"],
                     item.get("incident_date", item.get("date")), item.get("time_from", "00:00"),
                     item.get("time_to", "00:00"), item["reason"], item["status"],
                     latest.get("admin_id"), latest.get("note"), latest.get("at"),
                     item.get("created_at", now()), _json(item)),
                )

            for index, item in enumerate(audit_log):
                actor = users.get(item.get("actor"), {})
                admin_id = item.get("actor") if actor.get("role") == "admin" else None
                connection.execute(
                    """INSERT INTO AuditLogs
                    (id, admin_id, action, entity_type, entity_id, description, created_at, extra_json)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                    (item.get("id", f"AUD-{index}-{hashlib.sha1(_json(item).encode()).hexdigest()[:8]}"),
                     admin_id, item["action"], item.get("entity_type", item["action"].split(":")[0]),
                     item["target"], item.get("description", item["action"]),
                     item.get("at", now()), _json(item)),
                )
        finally:
            _active_connection = None


def new_id(prefix):
    return f"{prefix}-{secrets.token_hex(4).upper()}"


def now():
    return datetime.now(timezone.utc).isoformat()


def audit(actor_id, action, target, description=None):
    audit_log.append({
        "id": new_id("AUD"), "actor": actor_id, "action": action, "target": target,
        "description": description or action.replace("_", " ").title(), "at": now(),
    })


def reset():
    _clear_state()
    tokens.clear()
    if _database_path:
        save_state()


def list_lookups(table):
    if table not in LOOKUPS:
        raise ValueError(f"Unknown lookup table: {table}")
    column, _ = LOOKUPS[table]
    with _connection() as connection:
        return [dict(row) for row in connection.execute(
            f'SELECT id, "{column}" AS name FROM "{table}" ORDER BY name COLLATE NOCASE'
        )]
