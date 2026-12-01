"""Read write-profile answers in Python for the JavaScript parity test.

For each answer it writes the records as JSON text twice: with the standard
library, and with the package's writer, which spells numbers as JavaScript does.
"""

import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import terset
from terset._terset import _json

answers = json.load(sys.stdin)
output = []
for answer in answers:
    records = terset.read_rows(answer["text"], answer["columns"])
    output.append({
        "stdlib": json.dumps(records, ensure_ascii=False, separators=(",", ":")),
        "canonical": _json(records),
    })
json.dump(output, sys.stdout)
