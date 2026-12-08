"""Check the installed wheel without importing from the source checkout."""

from importlib.metadata import distribution
from pathlib import Path
import sys

import terset


package = distribution("terset")
assert package.metadata["Name"] == "terset"
assert package.metadata["Requires-Python"] == ">=3.10"
assert not package.requires, "The package must have no runtime dependencies."
assert Path(terset.__file__).resolve().is_relative_to(Path(sys.prefix).resolve())
assert Path(terset.__file__).with_name("py.typed").is_file()

values = [
    [{"id": "1", "name": "Ada"}, {"id": "2", "name": "Ben"}],
    {
        "people": {
            "ada": {"name": "Ada", "active": True, "role": "eng"},
            "ben": {"name": "Ben", "active": False, "role": "ops"},
            "cal": {"name": "Cal", "active": True, "role": "eng"},
            "dee": {"name": "Dee", "active": True, "role": "ops"},
        }
    },
    [{"person": {"name": "Ada", "age": 30}}, {"person": {"name": "Ben", "age": 31}}],
    {"empty": "", "null": None, "list": [True, 1, "café"]},
    {"people": {"ada": {"name": "Ada", "active": True}, "ben": {"name": "Ben", "active": False}}},
]
for value in values:
    text = terset.encode(value)
    assert terset.decode(text) == value
    assert terset.rules_for(text)

assert terset.encode(values[0]) == "[2]\nid\tname\n1\tAda\n2\tBen"
assert "@key" in terset.encode(values[1])
assert "person.name" in terset.encode(values[2])
assert "{ada:" in terset.encode(values[4])

log_text = terset.create_log([{"path": "id", "type": "number"}, {"path": "name", "type": "string"}])
log_text = terset.append_log(log_text, [{"id": 1, "name": "Ada"}])
assert terset.read_log(log_text).records == [{"id": 1, "name": "Ada"}]
print("Installed wheel: metadata, typing marker, format 1.7, log and five round trips passed.")
