from patterns.adapter import ADAPTERS
from patterns.observer import recovery_events, NotificationObserver, HistoryObserver

class NotificationService:
    def __init__(self):
        self.notifiers = []

    def configure(self, names):
        names = {"inapp", *(n.strip() for n in names)}  # in-app is always on
        self.notifiers = [ADAPTERS[n]() for n in names if n in ADAPTERS]
        recovery_events.clear()
        recovery_events.attach(HistoryObserver())
        recovery_events.attach(NotificationObserver(self))

    def notify(self, user_id, event, message, related_report_id=None, related_case_id=None):
        for notifier in self.notifiers:
            notifier.send(user_id, event, message, related_report_id, related_case_id)

notification_service = NotificationService()
