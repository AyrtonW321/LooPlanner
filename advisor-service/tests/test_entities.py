import pytest

from app.entities import extract_codes, extract_subject, extract_term_hint

SUBJECTS = frozenset({"CS", "MATH", "STAT", "AMATH", "CO", "ECE", "PMATH"})


@pytest.mark.parametrize(
    "text,expected",
    [
        ("can I take CS 135?", ["CS 135"]),
        ("can I take cs135?", ["CS 135"]),
        ("what about CS135", ["CS 135"]),
        ("MATH 137/138 next", ["MATH 137", "MATH 138"]),
        ("AMATH 449 and CO 250", ["AMATH 449", "CO 250"]),
        ("tell me about CS 136L", ["CS 136L"]),
        ("CS 135 vs CS 145", ["CS 135", "CS 145"]),
        ("CS 135 and CS 135 again", ["CS 135"]),
        # Negatives — must not produce codes
        ("I got 135 on the midterm", []),
        ("COVID 19 policy", []),
        ("I need 240 units", []),
        ("what should I take", []),
    ],
)
def test_extract_codes(text, expected):
    assert extract_codes(text, SUBJECTS) == expected


@pytest.mark.parametrize(
    "text,expected",
    [
        ("any good STAT courses?", "STAT"),
        ("recommend some cs electives", "CS"),
        ("what about CS 486", None),  # has a code, not a bare subject
        ("recommend electives", None),
    ],
)
def test_extract_subject(text, expected):
    assert extract_subject(text, SUBJECTS) == expected


@pytest.mark.parametrize(
    "text,expected",
    [
        ("what should I take next term", "next"),
        ("courses for the fall", "fall"),
        ("my winter schedule", "winter"),
        ("what about 1B", "1B"),
        ("recommend something", None),
    ],
)
def test_extract_term_hint(text, expected):
    assert extract_term_hint(text) == expected
