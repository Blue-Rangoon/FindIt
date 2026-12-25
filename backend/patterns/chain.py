"""PATTERN: Chain of Responsibility - ownership-claim validation handlers."""
from utils import ApiError

class Handler:
    def __init__(self, successor=None):
        self.successor = successor

    def handle(self, case, user, claim):
        self.check(case, user, claim)
        if self.successor:
            self.successor.handle(case, user, claim)

    def check(self, case, user, claim):
        raise NotImplementedError

class ActiveCaseHandler(Handler):
    def check(self, case, user, claim):
        if case["status"] in ("COLLECTED", "CANCELLED", "REJECTED"):
            raise ApiError("This case is closed", 409)

class ClaimantHandler(Handler):
    def check(self, case, user, claim):
        if case["owner_id"] != user["id"]:
            raise ApiError("Only the case owner can claim this item", 403)

class DuplicateHandler(Handler):
    def check(self, case, user, claim):
        if any(c["status"] in ("PENDING", "APPROVED") for c in case["claims"]):
            raise ApiError("A claim is already pending or approved", 409)

class EvidenceHandler(Handler):
    def check(self, case, user, claim):
        if len(claim["proof"]) < 20:
            raise ApiError("Describe identifying features in at least 20 characters", 422)

claim_chain = ActiveCaseHandler(ClaimantHandler(DuplicateHandler(EvidenceHandler())))
