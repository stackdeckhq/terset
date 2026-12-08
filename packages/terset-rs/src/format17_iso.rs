use crate::error::Error;

#[derive(Clone, Debug)]
pub(crate) struct IsoModifier {
    pub mask: String,
    slots: usize,
}

fn take_digits(bytes: &[u8], count: usize) -> Option<&[u8]> {
    let prefix = bytes.get(..count)?;
    prefix
        .iter()
        .all(u8::is_ascii_digit)
        .then(|| &bytes[count..])
}

fn time_pair(bytes: &[u8]) -> Option<&[u8]> {
    take_digits(take_digits(bytes, 2)?.strip_prefix(b":")?, 2)
}

fn iso_tail(bytes: &[u8]) -> Option<&[u8]> {
    let tail = take_digits(
        take_digits(take_digits(bytes, 4)?.strip_prefix(b"-")?, 2)?.strip_prefix(b"-")?,
        2,
    )?;
    let Some(time) = tail.strip_prefix(b"T") else {
        return Some(tail);
    };
    let mut tail = time_pair(time)?;
    if let Some(seconds) = tail.strip_prefix(b":") {
        tail = take_digits(seconds, 2)?;
        if let Some(fraction) = tail.strip_prefix(b".") {
            tail = take_digits(fraction, 1)?;
            let digits = tail.iter().take_while(|byte| byte.is_ascii_digit()).count();
            tail = &tail[digits..];
        }
    }
    match tail {
        [b'Z', rest @ ..] => Some(rest),
        [b'+' | b'-', rest @ ..] => time_pair(rest),
        _ => Some(tail),
    }
}

fn is_iso(value: &str) -> bool {
    iso_tail(value.as_bytes()).is_some_and(<[u8]>::is_empty)
}

pub(crate) fn iso_mask(values: &[&str]) -> Option<IsoModifier> {
    let first = values.first()?;
    if values.len() < 3
        || !values
            .iter()
            .all(|value| value.len() == first.len() && is_iso(value))
    {
        return None;
    }
    let mut mask = String::with_capacity(first.len());
    let mut slots = 0;
    for (index, byte) in first.bytes().enumerate() {
        if values.iter().all(|value| value.as_bytes()[index] == byte) {
            mask.push(char::from(byte));
        } else if byte.is_ascii_digit()
            && values
                .iter()
                .all(|value| value.as_bytes()[index].is_ascii_digit())
        {
            mask.push('#');
            slots += 1;
        } else {
            return None;
        }
    }
    (slots > 0).then_some(IsoModifier { mask, slots })
}

impl IsoModifier {
    pub fn parse(mask: &str) -> Result<Self, Error> {
        let slots = mask.bytes().filter(|&byte| byte == b'#').count();
        if slots == 0
            || !mask.bytes().all(|byte| {
                byte.is_ascii_digit()
                    || matches!(byte, b'#' | b'T' | b'Z' | b':' | b'.' | b'+' | b'-')
            })
        {
            return Err(Error::syntax("Invalid ISO header."));
        }
        Ok(Self {
            mask: mask.to_owned(),
            slots,
        })
    }

    pub fn pack(&self, value: &str) -> String {
        self.mask
            .bytes()
            .zip(value.bytes())
            .filter_map(|(mask, byte)| (mask == b'#').then_some(char::from(byte)))
            .collect()
    }

    pub fn expand(&self, raw: &str) -> Result<String, Error> {
        if raw.len() != self.slots || !raw.bytes().all(|byte| byte.is_ascii_digit()) {
            return Err(Error::syntax("Invalid packed ISO cell."));
        }
        let mut digits = raw.chars();
        let value: String = self
            .mask
            .chars()
            .map(|ch| {
                if ch == '#' {
                    digits.next().unwrap()
                } else {
                    ch
                }
            })
            .collect();
        if !is_iso(&value) {
            return Err(Error::syntax("Invalid packed ISO cell."));
        }
        Ok(value)
    }

    pub fn savings(&self, cell_bytes: usize, present: usize) -> isize {
        cell_bytes as isize - (self.slots * present + 1 + self.mask.len()) as isize
    }
}
