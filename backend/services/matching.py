from flask import current_app
import store
from patterns.strategy import STRATEGIES
from services.notification_service import notification_service
from utils import ApiError

def find_matches(report, strategy_name=None):
    strategy = STRATEGIES.get(strategy_name or current_app.config["MATCH_STRATEGY"])
    if not strategy:
        raise ApiError(f"Unknown strategy. Choose from {list(STRATEGIES)}")
    results = []
    for other in store.reports.values():
        if other["status"] != "ACTIVE" or other["type"] == report["type"] or other["owner_id"] == report["owner_id"]:
            continue
        lost, found = (report, other) if report["type"] == "LOST" else (other, report)
        score = strategy.score(lost, found)
        if score >= current_app.config["MATCH_THRESHOLD"]:
            results.append((round(score, 2), other))
    return sorted(results, key=lambda r: r[0], reverse=True)

def notify_matches(report):
    for score, other in find_matches(report):
        lost = report if report["type"] == "LOST" else other
        notification_service.notify(lost["owner_id"], "POTENTIAL_MATCH",
            f"Possible match for {lost['id']} (score {score}). A suggestion only, not proof of ownership.")
