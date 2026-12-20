use crate::cell_syntax::{RuleFeatures as F, FITTED_RULES};

const BLANK_WITH_DEFAULT: &str = "Blank cells mean absent, except under col=v, where they mean v.";

const ADDED_RULES: &[(u32, &str)] = &[
    (
        F::TEMPLATE_MID,
        "col~p*m*s splits a cell at | and writes p+left+m+right+s.",
    ),
    (
        F::ISO,
        "col@mask fills each # in mask with the cell's next digit.",
    ),
    (
        F::INLINE,
        "Unquoted words in {} and [] are strings; true, false, null and numbers keep their types.",
    ),
    (
        F::DICT,
        "@dict lists text; ^0 to ^z insert entry 0 to 35 and ^^ is ^.",
    ),
];

pub(crate) fn rules17(features: F) -> String {
    let mixed_blank = features.has(F::EMPTY) && features.has(F::DEFAULT_COL);
    FITTED_RULES
        .iter()
        .chain(ADDED_RULES)
        .filter_map(|&(flag, sentence)| {
            if !features.has(flag) {
                return None;
            }
            match flag {
                F::JSON if features.has(F::INLINE) => None,
                F::EMPTY if mixed_blank => Some(BLANK_WITH_DEFAULT),
                F::DEFAULT_COL if mixed_blank => None,
                F::DEFAULT_COL => Some("col=v gives blank cells the value v."),
                F::NESTED => {
                    Some("Header a.b is nested field b inside object a, not a field named a.b.")
                }
                F::TEMPLATE_COL if !features.has(F::TEMPLATE_ONE) => None,
                F::TEMPLATE_COL => Some("col~p*s writes each cell as p+cell+s."),
                _ => Some(sentence),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

pub(crate) fn static_compact_rules(latest: bool) -> String {
    let extra = if latest { ADDED_RULES } else { &[] };
    FITTED_RULES.iter().chain(extra).filter_map(|&(flag, sentence)| {
        match flag {
            F::DEFAULT_COL => None,
            F::JSON if latest => None,
            F::EMPTY => Some("Blank cells mean absent, except under col=v, where they mean v (or p+v+s under col~p*s=v).".to_owned()),
            F::BREAK_ROW => Some("A break row whose cells are all name=value lists all its fields by name.".to_owned()),
            F::DICT => Some("In a document starting with @dict, @dict lists text; ^0 to ^z insert entry 0 to 35 and ^^ is ^.".to_owned()),
            _ if latest => {
                let mut features = F::default();
                features.add(flag | F::TEMPLATE_ONE);
                Some(rules17(features))
            }
            _ => Some(sentence.to_owned()),
        }
    }).collect::<Vec<_>>().join(" ")
}
