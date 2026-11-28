# Changelog

## 0.5.0

- JavaScript and Python write format 1.3 by default. Tables can keep sparse columns and expand nested columns across rows that lack the object.
- Both packages read formats 1.0 through 1.3. A 0.4.0 decoder cannot read 1.3 text that uses the new forms. Pass `format: "1.2"` in JavaScript or `format="1.2"` in Python to pin the old output.
- The site converter and offline counts use 1.3. Published model runs keep their original formats.

## 0.4.0

- JavaScript and Python now write format 1.2 by default. They use path entries such as `a/b: 1` only when the whole document saves at least 256 UTF-8 bytes over format 1.1.
- Both packages still read formats 1.0 and 1.1. Pass the format explicitly to write either older version.
- The site converter and offline counts use 1.2. Published model runs keep the format they used.
