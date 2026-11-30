"""Read write-profile answers in Python for the JavaScript parity test."""

import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import terset

answers = json.load(sys.stdin)
json.dump([terset.read_rows(answer["text"], answer["columns"]) for answer in answers], sys.stdout)
