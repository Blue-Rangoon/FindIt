import unittest
from contextlib import closing
from io import BytesIO
import os
import sqlite3
import tempfile
import store
from app import create_app

ITEM = {"title": "Black wallet", "category": "Wallet", "description": "black leather wallet",
        "location": "Library", "date": "2026-01-10"}

class FlowTest(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.database_path = os.path.join(self.temp_dir.name, "findit.db")
        store.configure(self.database_path)
        store.reset()
        self.c = create_app({"ADMIN_PASSWORD": "admin-pass-123", "DEV_MODE": True,
                             "NOTIFIERS": ["inapp"], "DATABASE_PATH": self.database_path,
                             "UPLOAD_FOLDER": os.path.join(self.temp_dir.name, "uploads")}).test_client()

    def tearDown(self):
        self.temp_dir.cleanup()

    def call(self, method, url, who=None, expect=200, **json):
        r = self.c.open(url, method=method, json=json or None,
                        headers={"Authorization": f"Bearer {who}"} if who else {})
        self.assertEqual(r.status_code, expect, r.get_json())
        return r.get_json().get("data")

    def login(self, email, password="password123"):
        return self.call("POST", "/api/auth/login", email=email, password=password)["token"]

    def student(self, name):
        email = f"{name}@university.edu"
        d = self.call("POST", "/api/auth/register", expect=201, name=name, email=email,
                      password="password123", role="admin")
        self.assertEqual(d["user"]["role"], "student")
        self.assertTrue(d["user"]["verified"])
        return d["token"]

    def test_full_workflow(self):
        owner, finder = self.student("owner"), self.student("finder")
        admin = self.login("admin@university.edu", "admin-pass-123")
        lost = self.call("POST", "/api/reports", owner, 201, type="LOST", **ITEM)
        self.assertNotIn("owner_id", self.call("GET", f"/api/reports/{lost['id']}", finder))
        self.call("POST", "/api/reports", finder, 201, type="FOUND", **ITEM)
        self.assertTrue(self.call("GET", f"/api/reports/{lost['id']}/matches", owner))
        self.call("PATCH", f"/api/reports/{lost['id']}", finder, 403, title="x")
        case = self.call("POST", f"/api/reports/{lost['id']}/responses", finder, 201,
                         description="I have it")["tracking_id"]
        self.assertEqual(len(self.call("GET", f"/api/reports/{lost['id']}/responses", owner)), 1)
        self.assertEqual(len(self.call("GET", "/api/responses/mine", finder)), 1)
        url = f"/api/admin/recovery-cases/{case}"
        self.call("POST", f"{url}/collect", admin, 409)
        self.call("POST", f"{url}/receive", owner, 403)
        self.call("POST", f"{url}/receive", admin, checks=["Finder ID checked"])
        self.call("GET", f"{url}", admin)
        claims = f"/api/recovery-cases/{case}/claims"
        self.call("POST", claims, finder, 403, proof="x" * 30)
        self.call("POST", claims, owner, 422, proof="short")
        claim = self.call("POST", claims, owner, 201, proof="Has a torn corner and a bus card inside")
        self.call("PATCH", f"{url}/claims/{claim['id']}", owner, 403, decision="APPROVED")
        self.call("PATCH", f"{url}/claims/{claim['id']}", admin, decision="APPROVED")
        self.assertEqual(self.call("POST", f"{url}/collect", admin, checks=["Owner ID checked"])["status"], "COLLECTED")
        note = self.call("GET", "/api/notifications", owner)[0]
        self.call("PATCH", f"/api/notifications/{note['id']}/read", owner)
        self.call("POST", "/api/notifications/read-all", owner)
        self.call("GET", "/api/admin/dashboard", admin)
        self.call("GET", "/api/admin/recovery-cases", admin)
        self.call("GET", "/api/admin/responses", admin)
        self.call("GET", "/api/admin/audit-logs", admin)
        with closing(sqlite3.connect(self.database_path)) as db:
            with db:
                self.assertEqual(db.execute("SELECT COUNT(*) FROM Claims").fetchone()[0], 1)
                self.assertEqual(db.execute("SELECT COUNT(*) FROM Handovers").fetchone()[0], 1)
                self.assertEqual(db.execute("SELECT COUNT(*) FROM ItemStorage").fetchone()[0], 1)
                self.assertIsNotNone(db.execute(
                    "SELECT released_at FROM ItemStorage"
                ).fetchone()[0])
                self.assertEqual(db.execute("PRAGMA foreign_key_check").fetchall(), [])

    def test_office_item_and_cctv(self):
        owner = self.student("owner")
        admin = self.login("admin@university.edu", "admin-pass-123")
        found = self.call("POST", "/api/admin/office-items", admin, 201, **ITEM)
        case = self.call("POST", "/api/recovery-cases", owner, 201, found_report_id=found["id"])
        self.assertEqual(case["status"], "ITEM_RECEIVED")
        self.call("POST", f"/api/admin/recovery-cases/{case['id']}/verify", admin, checks=["Item verified"])
        self.call("POST", f"/api/admin/recovery-cases/{case['id']}/collect", admin, checks=["Owner verified"])
        lost = self.call("POST", "/api/reports", owner, 201, type="LOST", **ITEM)
        req = self.call("POST", "/api/cctv-requests", owner, 201, reportId=lost["id"], location="Library",
                        date="2026-01-10", timeRange="10:00 – 11:00", reason="Lost wallet")
        self.call("GET", "/api/admin/cctv-requests", admin)
        url = f"/api/admin/cctv-requests/{req['id']}"
        self.call("PATCH", url, admin, status="INFO_REQUESTED", note="Which floor?")
        self.call("PATCH", f"/api/cctv-requests/{req['id']}", owner, additional_info="Second floor")
        self.call("PATCH", url, admin, status="APPROVED")
        self.assertEqual(len(self.call("GET", "/api/cctv-requests/mine", owner)), 1)
        self.call("DELETE", f"/api/reports/{lost['id']}", owner)
        self.call("POST", "/api/auth/logout", owner)
        self.call("GET", "/api/auth/me", owner, 401)
        with closing(sqlite3.connect(self.database_path)) as db:
            with db:
                self.assertEqual(db.execute("SELECT COUNT(*) FROM CCTVRequests").fetchone()[0], 1)

    def test_report_date_filters_and_image_paths_are_validated(self):
        owner = self.student("owner")
        self.call("POST", "/api/reports", owner, 201, type="LOST", **ITEM)

        self.call("GET", "/api/reports?from=2026-02-01&to=2026-01-01", owner, 400)
        self.call("GET", "/api/reports?from=20260101", owner, 400)
        self.call("POST", "/api/reports", owner, 400, type="LOST", **{**ITEM, "images": ["../wallet.jpg"]})
        self.call("POST", "/api/reports", owner, 400, type="LOST", **{**ITEM, "date": "20260110"})

    def test_recovery_case_duplicate_checks_all_linked_reports(self):
        owner = self.student("owner")
        admin = self.login("admin@university.edu", "admin-pass-123")
        found = self.call("POST", "/api/admin/found-items", admin, 201, **ITEM)
        self.call("POST", "/api/recovery-cases", owner, 201, found_report_id=found["id"])
        lost = self.call("POST", "/api/reports", owner, 201, type="LOST", **ITEM)

        self.call("POST", "/api/recovery-cases", owner, 409,
                  lost_report_id=lost["id"], found_report_id=found["id"])

    def test_frontend_registration_login_and_sqlite_persistence(self):
        registered = self.call(
            "POST", "/api/auth/register", expect=201, name="Test Student",
            email="persist@university.edu", password="password123",
            rollNumber="CS-2026-001", department="Computer Science",
        )
        user = registered["user"]
        self.assertEqual(user["roll_number"], "CS-2026-001")
        self.assertEqual(user["department"], "Computer Science")
        self.assertTrue(user["verified"])
        self.assertEqual(self.call("GET", "/api/auth/me", registered["token"])["id"], user["id"])
        self.call("GET", "/api/health")
        self.assertTrue(self.call("GET", "/api/item-categories"))
        self.assertTrue(self.call("GET", "/api/campus-locations"))
        preflight = self.c.options("/api/auth/register", headers={
            "Origin": "http://127.0.0.1:5173",
            "Access-Control-Request-Method": "POST",
        })
        self.assertEqual(preflight.headers.get("Access-Control-Allow-Origin"), "http://127.0.0.1:5173")
        self.call("GET", "/api/stats")
        self.assertTrue(self.call("GET", "/api/departments"))
        upload = self.c.post(
            "/api/uploads/image",
            data={"image": (BytesIO(b"png-content"), "item.png")},
            content_type="multipart/form-data",
            headers={"Authorization": f"Bearer {registered['token']}"},
        )
        self.assertEqual(upload.status_code, 201, upload.get_json())
        image_url = upload.get_json()["data"]["url"]
        image_path = image_url.split("/api", 1)[1]
        image_response = self.c.get(f"/api{image_path}")
        self.assertEqual(image_response.status_code, 200)
        image_response.close()
        report = self.call(
            "POST", "/api/reports", registered["token"], 201,
            type="LOST", **{**ITEM, "imageUrl": image_url},
        )
        self.assertEqual(report["image_url"], image_url)
        self.assertEqual(len(self.call("GET", "/api/reports/mine", registered["token"])), 1)
        admin = self.login("admin@university.edu", "admin-pass-123")
        self.assertEqual(len(self.call("GET", "/api/admin/students", admin)), 1)
        student_id = user["id"]
        self.call("PATCH", f"/api/admin/students/{student_id}", admin, status="SUSPENDED")
        self.call("PATCH", f"/api/admin/students/{student_id}", admin, status="ACTIVE")
        self.call("GET", "/api/admin/stats", admin)
        self.call("GET", "/api/admin/reports", admin)
        self.assertTrue(self.call("GET", "/api/reports?type=ALL&search=wallet", registered["token"]))
        found = self.call("POST", "/api/admin/office-items", admin, 201, **ITEM)
        claimed_case = self.call(
            "POST", f"/api/reports/{found['id']}/claims", registered["token"], 201,
            description="The item has a unique torn corner and a keychain inside",
            evidence="https://example.test/evidence.jpg",
        )
        self.assertEqual(
            self.call("GET", f"/api/recovery-cases/{claimed_case['id']}", registered["token"])["status"],
            "ITEM_RECEIVED",
        )
        self.call(
            "PATCH",
            f"/api/admin/recovery-cases/{claimed_case['id']}/claims/{claimed_case['claim_id']}",
            admin, decision="APPROVED",
        )
        rejected_report = self.call(
            "POST", "/api/reports", registered["token"], 201, type="LOST", **ITEM,
        )
        rejected_case = self.call(
            "POST", f"/api/reports/{rejected_report['id']}/responses",
            self.student("finder"), 201, description="I found this item on campus today",
        )
        rejected_case_id = rejected_case["tracking_id"]
        self.call(
            "POST", f"/api/admin/recovery-cases/{rejected_case_id}/notes",
            admin, note="Please verify the item details",
        )
        self.call(
            "POST", f"/api/admin/recovery-cases/{rejected_case_id}/reject",
            admin, reason="The item does not match the report",
        )

        with closing(sqlite3.connect(self.database_path)) as db:
            with db:
                db.row_factory = sqlite3.Row
                tables = {row["name"] for row in db.execute(
                    "SELECT name FROM sqlite_master WHERE type='table'"
                )}
                self.assertTrue({
                    "Users", "Departments", "ItemCategories", "CampusLocations", "ItemReports",
                    "FinderResponses", "RecoveryCases", "Claims", "Notifications", "CCTVRequests",
                    "Handovers", "AuditLogs", "ItemStorage",
                }.issubset(tables))
                stored = db.execute(
                    "SELECT password_hash, roll_number, department_id FROM Users WHERE id = ?",
                    (user["id"],),
                ).fetchone()
                self.assertNotEqual(stored["password_hash"], "password123")
                self.assertTrue(stored["department_id"])
                self.assertEqual(stored["roll_number"], "CS-2026-001")
                self.assertEqual(db.execute("SELECT COUNT(*) FROM ItemReports").fetchone()[0], 3)
                self.assertEqual(db.execute("SELECT COUNT(*) FROM Claims").fetchone()[0], 1)

        store.tokens.clear()
        restarted = create_app({
            "ADMIN_PASSWORD": "admin-pass-123", "NOTIFIERS": ["inapp"],
            "DATABASE_PATH": self.database_path,
        }).test_client()
        response = restarted.get(
            "/api/auth/me", headers={"Authorization": f"Bearer {registered['token']}"}
        )
        # Bearer tokens are process-local; the persisted account remains available for login.
        self.assertEqual(response.status_code, 401)
        login = restarted.post("/api/auth/login", json={
            "email": "persist@university.edu", "password": "password123",
        })
        self.assertEqual(login.status_code, 200, login.get_json())

if __name__ == "__main__":
    unittest.main()
