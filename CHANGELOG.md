# Changelog

All notable changes to this project are documented here. The format is based
on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-18

The first published release.

Converts between human-readable strings, numbers and normalized 0…1
controls, all from one configuration.

### Added

- `stringToNumber` and `numberToString`, configured by a `NumerickConfig`
  object, plus `parseValue` for a detailed result (prefix, value, unit, metric
  prefix, remainder).
- `numberFormat`, which returns the formatted parts in reading order for custom
  rendering: `[padding, sign, prefix, nan, whole, point, fract, fraction,
  multiplier, exponent, unit]`.
- Normalization between a range and 0…1: `normToNumber`, `numberToNorm`,
  `normToString`, `stringToNorm` and `numberToNumber`, with exponential curves,
  a deadzone, logarithmic scaling, an origin, stepping and clamping.
- Metric prefixes (k, M, μ, …) and binary prefixes (Ki, Mi, …), with scales
  exported under `Metric`. With `unit` set, an exact unit wins over a prefix
  (`'5m'` is 5 metres when `unit` is `'m'`).
- Roman numerals with `roman` and `romanScale`, with scales exported under
  `Roman`: standard, additive, lowercase and vinculum.
- Fractions: parsing and formatting of proper, improper and mixed fractions,
  in any radix or charset, with allowed denominators and a tolerance relative
  to the value.
- Radix 2–36, radix prefixes (`0x`, `0b`, `0o`) and custom digit charsets,
  including emoji.
- Precision that rounds like `Intl.NumberFormat` (half away from zero),
  padding, digit grouping, scientific notation with lower and upper
  thresholds, and units written in place of the point (`4k7`, `3V3`).
- Lenient parsing: `+` and the Unicode minus sign, a sign before or after a
  prefix, uppercase exponents and hex digits, a leading point (`.5`), and the
  no-break spaces `Intl.NumberFormat` uses as group separators.
- `checkConfig`, which reports errors and warnings (as `ConfigIssue`
  objects) for invalid or conflicting options, including unknown option names.
- `strict: true` for validating input: the whole string must be one number,
  with a unit the `unit` option names, or the result is `nanValue` and
  `parseValue` reports an `error`.
- The default `Config` and the built-in `Metric` and `Roman` scales, frozen.
- Robustness: no function throws or hangs on any input or config. A `null`
  config means the defaults, wrongly typed options are ignored (and reported
  by `checkConfig`), and inputs convert where they can (`5n` → 5).
- ES module and CommonJS builds with TypeScript declarations for both. Runs on
  Node.js 16 and later, and in browsers.

[Unreleased]: https://github.com/koopero/numerick/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/koopero/numerick/releases/tag/v1.0.0
