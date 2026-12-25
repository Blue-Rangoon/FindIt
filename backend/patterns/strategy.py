"""PATTERN: Strategy - interchangeable item-matching algorithms (score 0..1)."""
import re
from abc import ABC, abstractmethod
from datetime import date

STOPWORDS = {"a", "an", "the", "with", "and", "of", "in", "on", "my", "it", "is", "near"}

def similarity(a, b):
    x = set(re.findall(r"\w+", a.lower())) - STOPWORDS
    y = set(re.findall(r"\w+", b.lower())) - STOPWORDS
    return len(x & y) / len(x | y) if x | y else 0.0

class MatchingStrategy(ABC):
    @abstractmethod
    def score(self, lost, found): ...

class WeightedStrategy(MatchingStrategy):
    def score(self, lost, found):
        days = abs((date.fromisoformat(lost["date"]) - date.fromisoformat(found["date"])).days)
        return (0.35 * (lost["category"].lower() == found["category"].lower())
                + 0.30 * similarity(f"{lost['title']} {lost['description']}", f"{found['title']} {found['description']}")
                + 0.20 * similarity(lost["location"], found["location"])
                + 0.15 * max(0, 1 - days / 14))

class KeywordStrategy(MatchingStrategy):
    def score(self, lost, found):
        return similarity(f"{lost['title']} {lost['description']}", f"{found['title']} {found['description']}")

STRATEGIES = {"weighted": WeightedStrategy(), "keyword": KeywordStrategy()}
