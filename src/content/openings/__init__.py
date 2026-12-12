"""The opening catalogue.

One module per opening, each exporting a single OPENING dict. To add an opening,
drop a new module in this package and add its name to ORDER — nothing else in the
build needs to change.

ORDER is editorial, not alphabetical: it is the order openings appear in the
nav, grouped by the "section" field each opening declares — so it runs in the
same family order that file does.
"""
from importlib import import_module

ORDER = [
    "italian", "ruylopez", "scotch", "fourknights", "vienna",
    "sicilian", "french", "carokann", "scandinavian",
    "queensgambit", "slav", "london", "jobava",
    "catalan", "nimzo", "kid",
    "scholarsmate", "friedliver",
    "londonb2", "londonh5hunt", "portuguesepin", "timmanknight",
    "legalsmate", "blackburneshilling", "siberiantrap", "magnussmith",
    "englundtrap", "elephanttrap", "noahsark", "fishingpole", "jobavafork", "jobavaqa5",
    "carokannf7", "carokannh4", "viennaqg4", "viennafork", "slavqb3",
]


def load():
    """Return every opening, in ORDER."""
    return [import_module(f"{__name__}.{name}").OPENING for name in ORDER]
