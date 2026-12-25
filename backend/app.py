import logging, secrets
from flask import Flask, jsonify
from flask_cors import CORS
from werkzeug.exceptions import HTTPException
from config import Config
from routes import auth, reports, recovery, admin, cctv, notifications, frontend_api
from services.notification_service import notification_service
from utils import ApiError, ok
import store

def create_app(overrides=None):
    app = Flask(__name__)
    app.config.from_object(Config)
    app.config.update(overrides or {})
    store.configure(app.config["DATABASE_PATH"])
    logging.basicConfig(level=logging.INFO)
    CORS(app, origins=app.config["CORS_ORIGINS"])
    notification_service.configure(app.config["NOTIFIERS"])

    for module in (auth, reports, recovery, admin, cctv, notifications, frontend_api):
        app.register_blueprint(module.bp)

    if not auth.by_email(app.config["ADMIN_EMAIL"]):
        password = app.config["ADMIN_PASSWORD"]
        if not password:
            password = secrets.token_urlsafe(9)
            print(f"Admin login: {app.config['ADMIN_EMAIL']} / {password}")
        auth.make_user("Administrator", app.config["ADMIN_EMAIL"], password, "admin", True)
        store.save_state()

    @app.before_request
    def load_database_state():
        store.load_state()

    @app.after_request
    def save_database_state(response):
        store.save_state()
        return response

    def error(message, status):
        return jsonify({"success": False, "error": message}), status

    @app.get("/")
    def root():
        return ok({"success": True, "message": "FindIt API is running"})

    @app.get("/api/health")
    def health():
        return ok({"status": "ok"})

    @app.get("/favicon.ico")
    def favicon():
        return "", 204

    app.register_error_handler(ApiError, lambda e: error(e.message, e.status))
    app.register_error_handler(HTTPException, lambda e: error(e.description, e.code))
    return app

if __name__ == "__main__":
    # single-threaded so in-memory updates cannot race
    create_app().run(port=5000, threaded=False)
