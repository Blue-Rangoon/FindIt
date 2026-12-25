"""PATTERN: Factory Method - specialised creators build LOST and FOUND reports."""
from abc import ABC, abstractmethod
import store

class ReportCreator(ABC):
    @abstractmethod
    def build(self, fields):  # factory method
        ...

    def create(self, owner, fields):
        report_id = store.new_id("REP")
        report = {"id": report_id, "tracking_id": store.new_id("TRK"),
                  "owner_id": owner["id"], "anonymous_id": owner["anonymous_id"],
                  "status": "ACTIVE", "created_at": store.now(), **self.build(fields)}
        report["updated_at"] = report["created_at"]
        store.reports[report["id"]] = report
        return report

class LostReportCreator(ReportCreator):
    def build(self, fields):
        return {**fields, "type": "LOST", "office_held": False}

class FoundReportCreator(ReportCreator):
    def __init__(self, office_held=False):
        self.office_held = office_held

    def build(self, fields):
        return {**fields, "type": "FOUND", "office_held": self.office_held}

def get_creator(report_type, office_held=False):
    if report_type == "LOST":
        return LostReportCreator()
    if report_type == "FOUND":
        return FoundReportCreator(office_held)
    raise ValueError("type must be LOST or FOUND")
