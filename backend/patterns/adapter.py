"""PATTERN: Adapter - different notification backends behind one send() interface."""
import logging
from abc import ABC, abstractmethod
import store

class Notifier(ABC):
    @abstractmethod
    def send(self, user_id, event, message, related_report_id=None, related_case_id=None): ...

class InboxStore:  # adaptee with its own API
    def push(self, record):
        store.notifications[record["id"]] = record

class InAppAdapter(Notifier):
    def __init__(self):
        self.inbox = InboxStore()

    def send(self, user_id, event, message, related_report_id=None, related_case_id=None):
        self.inbox.push({
            "id": store.new_id("NTF"), "user_id": user_id, "event": event, "type": event,
            "title": event.replace("_", " ").title(), "message": message,
            "related_report_id": related_report_id, "related_case_id": related_case_id,
            "read": False, "created_at": store.now(),
        })

class ConsoleAdapter(Notifier):
    def __init__(self):
        self.logger = logging.getLogger("findit.notify")  # adaptee: logging API

    def send(self, user_id, event, message, related_report_id=None, related_case_id=None):
        self.logger.info("to=%s event=%s %s", user_id, event, message)

ADAPTERS = {"inapp": InAppAdapter, "console": ConsoleAdapter}
