"""PATTERN: Observer - recovery-case events are published to subscribers."""
import store

class Subject:
    def __init__(self):
        self._observers = []

    def attach(self, observer):
        self._observers.append(observer)

    def clear(self):
        self._observers.clear()

    def publish(self, event, case, recipients, message):
        for observer in self._observers:
            observer.update(event, case, recipients, message)

class NotificationObserver:
    def __init__(self, service):
        self.service = service

    def update(self, event, case, recipients, message):
        for user_id in set(filter(None, recipients)):
            self.service.notify(
                user_id, event, message,
                related_report_id=case.get("lost_report_id") or case.get("found_report_id"),
                related_case_id=case.get("id"),
            )

class HistoryObserver:
    def update(self, event, case, recipients, message):
        case["history"].append({"event": event, "status": case["status"], "note": message, "at": store.now()})

recovery_events = Subject()
