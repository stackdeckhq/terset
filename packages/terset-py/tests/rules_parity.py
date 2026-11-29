"""Check the Python encoder against JavaScript texts and return fitted rules."""

import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from terset import decode, encode, rules_for

texts = json.load(sys.stdin)
if sys.argv[1:] == ["--rejections"]:
    messages = []
    for index, text in enumerate(texts):
        try:
            decode(text)
        except ValueError as error:
            messages.append(str(error))
        else:
            raise ValueError(f"Case {index} decoded in Python.")
    json.dump(messages, sys.stdout)
    sys.exit()

rules = []
options = {"format": sys.argv[1]} if len(sys.argv) > 1 else {}
for index, text in enumerate(texts):
    if encode(decode(text), **options) != text:
        raise ValueError(f"Case {index} encodes differently in Python.")
    rules.append(rules_for(text))
json.dump(rules, sys.stdout)
