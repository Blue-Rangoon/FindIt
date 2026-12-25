import os
from pathlib import Path

class Config:
    UNIVERSITY_DOMAIN = os.getenv("UNIVERSITY_DOMAIN", "university.edu").lower()
    ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "admin@university.edu").lower()
    ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD")  # random if unset
    TOKEN_HOURS = int(os.getenv("TOKEN_HOURS", "8"))
    DEV_MODE = os.getenv("DEV_MODE", "true").lower() == "true"  # returns verification codes
    CORS_ORIGINS = [origin.strip() for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000",
    ).split(",") if origin.strip()]
    NOTIFIERS = os.getenv("NOTIFIERS", "inapp,console").split(",")
    MATCH_THRESHOLD = float(os.getenv("MATCH_THRESHOLD", "0.5"))
    MATCH_STRATEGY = os.getenv("MATCH_STRATEGY", "weighted")
    MAX_CONTENT_LENGTH = 5 * 1024 * 1024
    DATABASE_PATH = os.getenv(
        "DATABASE_PATH",
        str(Path(__file__).resolve().parent.parent / "database" / "findit.db"),
    )
    UPLOAD_FOLDER = os.getenv(
        "UPLOAD_FOLDER",
        str(Path(__file__).resolve().parent.parent / "database" / "uploads"),
    )
