use terset::{static_rules, EncodeOptions};

#[test]
fn cached_prompts_match_shared_fixtures() {
    let expected: std::collections::BTreeMap<String, String> =
        serde_json::from_str(include_str!("../../../conformance/static-rules.json")).unwrap();
    assert_eq!(static_rules(EncodeOptions::default()), expected["compact"]);
    for (key, prompt) in expected {
        let options = if key.starts_with("1.") {
            EncodeOptions::with_format(key.parse().unwrap())
        } else {
            EncodeOptions::with_profile(key.parse().unwrap())
        };
        assert_eq!(static_rules(options), prompt);
    }
}
