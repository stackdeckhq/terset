#![cfg(feature = "serde")]

use terset::{encode_serde, from_str, to_string, EncodeOptions, ErrorKind};

fn check_integer(value: impl serde::Serialize, exact: bool) {
    let rows = [value];
    let json = serde_json::to_value(&rows).unwrap();
    for result in [
        encode_serde(&json, EncodeOptions::default()),
        to_string(&rows),
    ] {
        if exact {
            result.unwrap();
        } else {
            let error = result.unwrap_err();
            assert_eq!(error.kind(), ErrorKind::InvalidInput);
            assert_eq!(
                error.to_string(),
                "Integers must be exactly representable as binary64 numbers."
            );
        }
    }
}

#[test]
fn serde_integers_require_exact_binary64() {
    for value in [
        9_007_199_254_740_991i64,
        9_007_199_254_740_992,
        -9_007_199_254_740_992,
        1i64 << 62,
        i64::MIN,
    ] {
        check_integer(value, true);
        let encoded = to_string(&[value]).unwrap();
        let decoded: Vec<i64> = from_str(&encoded).unwrap();
        assert_eq!(decoded, vec![value]);
    }
    for value in [1u64 << 63, u64::MAX - 2047] {
        check_integer(value, true);
        let encoded = to_string(&[value]).unwrap();
        let decoded: Vec<u64> = from_str(&encoded).unwrap();
        assert_eq!(decoded, vec![value]);
    }
    for value in [9_007_199_254_740_993i64, -9_007_199_254_740_993, i64::MAX] {
        check_integer(value, false);
    }
    check_integer(9_007_199_254_740_993u64, false);
    check_integer(u64::MAX, false);
}
