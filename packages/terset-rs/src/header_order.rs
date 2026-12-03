use std::cmp::Reverse;
use std::collections::{BinaryHeap, HashMap};

use crate::value::{JsonObject, JsonString};

/// Computes one header that every row's own key order fits, or `None` when none does.
/// When several fields may come next, the one seen first wins.
pub(crate) fn header_order(rows: &[&JsonObject]) -> Option<Vec<JsonString>> {
    if rows.len() < 2 {
        return None;
    }
    let mut fields: Vec<JsonString> = Vec::new();
    let mut positions: HashMap<JsonString, usize> = HashMap::new();
    let mut followers: Vec<Vec<usize>> = Vec::new();
    let mut waiting: Vec<usize> = Vec::new();

    for row in rows {
        let mut previous: Option<usize> = None;
        for key in row.ordered_keys() {
            let index = if let Some(&idx) = positions.get(key) {
                idx
            } else {
                let idx = fields.len();
                fields.push(key.clone());
                positions.insert(key.clone(), idx);
                followers.push(Vec::new());
                waiting.push(0);
                idx
            };
            if let Some(prev) = previous {
                followers[prev].push(index);
                waiting[index] += 1;
            }
            previous = Some(index);
        }
    }

    if fields.is_empty() {
        return None;
    }

    let mut ready: BinaryHeap<Reverse<usize>> = BinaryHeap::new();
    for (index, &w) in waiting.iter().enumerate() {
        if w == 0 {
            ready.push(Reverse(index));
        }
    }

    let mut order: Vec<JsonString> = Vec::with_capacity(fields.len());
    while let Some(Reverse(index)) = ready.pop() {
        order.push(fields[index].clone());
        for &next in &followers[index] {
            waiting[next] -= 1;
            if waiting[next] == 0 {
                ready.push(Reverse(next));
            }
        }
    }

    if order.len() == fields.len() {
        Some(order)
    } else {
        None
    }
}
