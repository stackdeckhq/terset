"""Static typing examples to check when a type checker is available."""

from terset import EncodedWithRules, EncodeProfile, JsonInputRoot, JsonRoot, decode, encode, encode_with_rules

# Keep the inferred type from the README, without widening it by annotation.
data = [{"id": "1", "name": "Ada"}, {"id": "2", "name": "Ben"}]
text: str = encode(data)
profile: EncodeProfile = "readable"
readable: str = encode(data, profile=profile)
pinned: str = encode(data, format="1.5")
accepted: JsonInputRoot = data
decoded: JsonRoot = decode(text)

nested = {"rows": [{"id": "1"}, {"id": "2"}]}
nested_text: str = encode(nested)

single_text, single_rules = encode_with_rules(data)
single: EncodedWithRules = encode_with_rules(data, profile=profile)
single_pinned: str = encode_with_rules(data, format="1.5").rules
