"""Check the Python encoder against JavaScript texts and return fitted rules."""

import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from terset import decode, encode, rules_for

rules = []
options = {"format": sys.argv[1]} if len(sys.argv) > 1 else {}
for index, text in enumerate(json.load(sys.stdin)):
    if encode(decode(text), **options) != text:
        raise ValueError(f"Case {index} encodes differently in Python.")
    rules.append(rules_for(text))
json.dump(rules, sys.stdout)
