"""Deterministic entity extraction. No model — regex is exact here."""
import re

# "CS 135", "cs135", "MATH 137". Catalog numbers are 3 digits + optional letter.
_CODE = re.compile(r"\b([A-Za-z]{2,6})\s*(\d{3}[A-Za-z]?)\b")

# A bare "137/138" continuation after a full code, e.g. "MATH 137/138".
_CONTINUATION = re.compile(r"/\s*(\d{3}[A-Za-z]?)\b")

_TERM_WORDS = {
    "next term": "next",
    "next semester": "next",
    "this term": "current",
    "current term": "current",
    "fall": "fall",
    "winter": "winter",
    "spring": "spring",
}

_ACADEMIC_TERM = re.compile(r"\b([1-5][AB])\b", re.IGNORECASE)


def extract_codes(text: str, subjects: frozenset[str]) -> list[str]:
    """Course codes in normalized 'CS 135' form, deduplicated, order preserved.

    A match only counts when its subject prefix is a real UW subject, which is
    what rejects "COVID 19" and "135 on the midterm".
    """
    out: list[str] = []
    seen: set[str] = set()

    for match in _CODE.finditer(text):
        subject = match.group(1).upper()
        if subject not in subjects:
            continue
        code = f"{subject} {match.group(2).upper()}"
        if code not in seen:
            seen.add(code)
            out.append(code)

        # "MATH 137/138" — trailing numbers inherit the preceding subject.
        tail = text[match.end():]
        offset = 0
        while True:
            cont = _CONTINUATION.match(tail, offset)
            if not cont:
                break
            sibling = f"{subject} {cont.group(1).upper()}"
            if sibling not in seen:
                seen.add(sibling)
                out.append(sibling)
            offset = cont.end()

    return out


def extract_subject(text: str, subjects: frozenset[str]) -> str | None:
    """A bare subject mention, only when no full course code is present."""
    if extract_codes(text, subjects):
        return None
    for word in re.findall(r"\b([A-Za-z]{2,6})\b", text):
        upper = word.upper()
        if upper in subjects:
            return upper
    return None


def extract_term_hint(text: str) -> str | None:
    lowered = text.lower()
    for phrase, hint in _TERM_WORDS.items():
        if phrase in lowered:
            return hint
    match = _ACADEMIC_TERM.search(text)
    if match:
        return match.group(1).upper()
    return None
