# numerick

`numerick` is a versatile Javascript module for parsing and formatting numbers in various human-friendly formats. It supports standard, scientific, and metric notations (including binary metric), handles different radices, and provides tools for number normalization, quantization, and range mapping with exponential scaling.

# Installation

```bash
npm install numerick
# or
yarn add numerick
```

# Features

*   Parse numbers from strings with flexible options (radix, separators, metric, scientific).
*   Format numbers into strings with precise control (padding, precision, separators, metric, scientific, units).
*   Convert numbers to and from a normalized range (0-1), applying exponential curves, deadzones, and quantization.
*   Support for standard (k, M, G...) and binary (Ki, Mi, Gi...) metric prefixes.
*   Customizable character sets for different radix representations.
*   Detailed number formatting into constituent parts (sign, whole, fraction, unit, etc.) for custom rendering (e.g., HTML).
*   Configuration validation.

# Usage

## Parsing Numbers from Strings

```javascript
import { stringToNumber } from 'numerick';

// Basic parsing
stringToNumber('1,234.56') == 1234.56;
stringToNumber('-1_000') == -1000;

// With metric prefixes
stringToNumber('1.23k', { metric: true }) == 1230;
stringToNumber('5M', { metric: true }) == 5000000;
stringToNumber('10m', { metric: true }) == 0.01; // milli

// With binary metric prefixes (case-insensitive parsing)
stringToNumber('64k', { metric: true, metricScale: Metric.ScaleBinaryParse }) == 65536; // 64 * 1024
stringToNumber('2MiB', { metric: true, metricScale: Metric.ScaleBinaryParse }) == 2097152; // 2 * 1024 * 1024

// Different radix (bases)
stringToNumber('1110.01', { radix: 2 }) == 14.25; // Binary
stringToNumber('FF', { radix: 16 }) == 255; // Hex
stringToNumber('0xFF', { radixPrefix: true }) == 255; // Auto-detect hex prefix

// Scientific notation
stringToNumber('1.23e-3') == 0.00123;

// Handling units (unit is ignored by default in stringToNumber)
stringToNumber('100kg') == 100;

// Invalid input
stringToNumber('invalid') == NaN;
stringToNumber('invalid', { nanValue: 0 }) == 0; // Custom NaN value
```

## Formatting Numbers to Strings

```javascript
import { numberToString, Metric } from 'numerick';

// Basic formatting
numberToString(1234.56) == '1234.56';

// Padding and length
numberToString(1234, { length: 8, padStart: true }) == '    1234';
numberToString(1234, { length: 8, padStart: true, padZero: true }) == '00001234';

// Separators
numberToString(1000000, { separator: ',' }) == '1,000,000';
numberToString(10000000, { separator: ',', separateDigits: [3, 2] }) == '1,00,00,000'; // Indian numbering system

// Precision
numberToString(12.3456, { precision: 4 }) == '12.35'; // Similar to toFixed(precision-1) behavior for simple cases
numberToString(12.3456, { precision: 6 }) == '12.3456';
numberToString(12345, { precision: 3 }) == '1.23e+4'; // Switches to scientific if precision limits integer digits

// Units
numberToString(50, { unit: 'kg' }) == '50kg';

// Metric formatting
numberToString(12345, { metric: true }) == '12.345k';
numberToString(0.001, { metric: true }) == '1m';
numberToString(1e-6, { metric: true }) == '1μ';
numberToString(1e-6, { metric: true, metricScale: Metric.ScaleAscii }) == '1u'; // ASCII-safe micro

// Binary Metric formatting
numberToString(4096, { metric: true, metricScale: Metric.ScaleBinary }) == '4Ki';
numberToString(2 ** 21, { metric: true, metricScale: Metric.ScaleBinaryShort }) == '2m'; // Short form (incorrect but common)

// Scientific notation
numberToString(0.00123, { scientific: true }) == '1.23e-3';
numberToString(12345, { scientific: true }) == '1.2345e+4';

// Radix
numberToString(255, { radix: 16 }) == 'ff';
numberToString(14.25, { radix: 2 }) == '1110.01';

// Custom signs
numberToString(100, { positive: '+' }) == '+100';
numberToString(-100) == '-100';
numberToString(-0, { signZero: true }) == '-0'; // Show negative zero
```

## HTML / Custom Formatting

For fine-grained control over rendering, `numberFormat` splits the formatted number into its constituent parts.

```jsx
import { numberFormat } from 'numerick';

const config = {
  precision: 4,
  unit: 'b',
  positive: '+',
  separator: ',',
  length: 10,
  padStart: true,
};

const [
  prefix, // e.g., padding or radix prefix like "0x"
  sign, // "+", "-", or ""
  nan, // "NaN", "Infinity", or ""
  whole, // Integer part, potentially with separators
  point, // Decimal point character (e.g., "." or ",")
  fract, // Fractional part
  multiplier, // Metric ("k", "M") or scientific ("e") multiplier part
  exponent, // Exponent for scientific notation (e.g., "+3", "-6")
  unit, // The unit string (e.g., "b")
] = numberFormat(1234.5678, config);

// Example rendering in React:
// Renders: <span><span>&nbsp;</span><span style="color:green">+</span><span></span><span>1,235</span><span></span><span></span><span></span><span></span><span>b</span></span>
<span>
  <span className="prefix">{prefix}</span>
  <span className={`sign ${sign === '+' ? 'positive' : sign === '-' ? 'negative' : ''}`}>{sign}</span>
  <span className="nan">{nan}</span>
  <span className="whole">{whole}</span>
  <span className="point">{point}</span>
  <span className="fract">{fract}</span>
  <span className="multiplier">{multiplier}</span>
  <span className="exponent">{exponent}</span>
  <span className="unit">{unit}</span>
</span>
```

## Normalized Numbers

Normalized numbers typically range from 0 to 1. `numerick` allows mapping these normalized values to and from a custom range, applying transformations like exponential scaling and deadzones. This is useful for UI controls (like sliders) or mapping control inputs.

```javascript
import { normToNumber, numberToNorm } from 'numerick';

// Define a range and exponential rate
const range = { min: -200, max: 200, expo: 1 }; // expo: 1 applies squaring (value^2)

// Convert normalized value (0-1) to the defined range
normToNumber(0,    range) == -200; // 0 maps to min
normToNumber(0.25, range) == -50;  // Affected by expo
normToNumber(0.5,  range) == 0;    // 0.5 maps to the effective origin (0 in this case)
normToNumber(0.75, range) == 50;   // Affected by expo
normToNumber(1,    range) == 200;  // 1 maps to max

// Convert a number back to its normalized form (0-1)
numberToNorm(0, range) == 0.5;
numberToNorm(50, range) == 0.75;
numberToNorm(200, range) == 1;
numberToNorm(-200, range) == 0;

// Operations are reversible (within floating point precision)
normToNumber(numberToNorm(50, range), range) ≈ 50;

// --- Example with origin and deadzone ---
const controlRange = {
  min: 1000,  // e.g., PWM min
  max: 2000,  // e.g., PWM max
  origin: 1500, // Center point
  deadzone: 50, // +/- 50 around origin maps to origin
  expo: 0.5,    // Less sensitive near origin, more sensitive at extremes
};

normToNumber(0.5, controlRange) == 1500; // Center maps to origin
normToNumber(0.51, controlRange) == 1500; // Within deadzone
normToNumber(0.6, controlRange) == 1522.36; // Outside deadzone, expo applied
normToNumber(1, controlRange) == 2000;
normToNumber(0, controlRange) == 1000;
```

# API

## Core Functions

*   **`numberToString(value: number, config?: NumerickConfig): string`**
    Formats a number into a string according to the configuration.
*   **`stringToNumber(value: string, config?: NumerickConfig): number`**
    Parses a number from a string according to the configuration. Returns `NaN` (or `config.nanValue`) on failure.
*   **`numberFormat(value: number, config?: NumerickConfig): string[]`**
    Formats a number into an array of its constituent parts: `[prefix, sign, nan, whole, point, fract, multiplier, exponent, unit]`.
*   **`normToNumber(value: number, config: NumerickConfig): number`**
    Converts a normalized value (typically 0-1) to a number based on `min`, `max`, `origin`, `expo`, `deadzone`, `logarithmic` settings in the config. Config parameter is required.
*   **`numberToNorm(value: number, config?: NumerickConfig): number`**
    Converts a number to its normalized form (typically 0-1) based on `min`, `max`, `origin`, `expo`, `deadzone`, `logarithmic` settings in the config.
*   **`numberToNumber(value: number, config?: NumerickConfig): number`**
    Applies quantization, clamping, and other transformations to a number without normalization. Useful for processing numbers within their original range.
*   **`normToString(value: number, config: NumerickConfig): string`**
    Combines `normToNumber` and `numberToString`. Converts a normalized value to its range value, then formats it as a string.
*   **`stringToNorm(value: string, config: NumerickConfig): number`**
    Combines `stringToNumber` and `numberToNorm`. Parses a string to a number, then converts it to its normalized form.
*   **`parseValue(value: unknown, config?: NumerickConfig): ParseResult`**
     Parses a string, number, or boolean into a detailed result object: `{ prefix: string, value: number, unit: string, metric: string, remainder: string, error?: string }`. Handles various input types robustly.
*   **`checkConfig(config: NumerickConfig): { key: string, type: 'warning' | 'error', message: string }[]`**
    Validates a configuration object and returns an array of errors or warnings. Checks for valid radix values, charset compatibility, metric scale ordering, and other configuration constraints.

## Metric Scales

Constants available under `Metric`:

*   `Metric.ScaleFormat`: Standard metric scale for formatting (..., k: 1e3, "": 1, m: 1e-3, μ: 1e-6, ...).
*   `Metric.ScaleAscii`: ASCII-safe metric scale for formatting (uses 'u' for micro).
*   `Metric.ScaleParse`: Lenient metric scale for parsing (includes variations like 'u' and 'μ').
*   `Metric.ScaleBinary`: IEC binary scale for formatting (Ki: 1024, Mi: 1024^2, ...).
*   `Metric.ScaleBinaryShort`: Common incorrect short binary scale for formatting (k: 1024, m: 1024^2, ...).
*   `Metric.ScaleBinaryParse`: Lenient binary scale for parsing (accepts K, Ki, k, ki, M, Mi, etc.).

# Configuration (`NumerickConfig`)

Configuration options can be passed to most functions to control parsing and formatting behavior.

## Range & Clamping

*   `min: number = 0`
*   `max: number = 1`
    Define the expected numerical range. Primarily used for `numberToNorm` and `normToNumber`.
*   `clamp: boolean = false`
    If true, confines output numbers strictly between `min` and `max` (inclusive). Affects `normToNumber`.

## Quantization (Rounding & Stepping)

*   `step: number = 0`
    If non-zero, rounds the number to the nearest multiple of `step`.
*   `quant: number = 1/4000` (Default)
    Alternative to `step`. Rounds the number to the nearest multiple of `quant`. `step` takes precedence if both are non-zero.
*   `bias: number = 0.5`
    Controls rounding behavior when `step` or `quant` is active. `0` is like `floor`, `0.5` is standard `round`, `1` is like `ceil`.

## Exponential Scaling & Deadzone (for Normalization)

*   `expo: number = 0`
    Applies an exponential curve when converting to/from normalized form. `0` is linear. `1` is quadratic (`pow(value, 2)`), `2` is cubic, etc. Negative values produce inverse curves. Scaling is relative to `origin`.
*   `origin: number = 0` (within the `min`/`max` range)
    The center point for `expo` scaling, quantization, and `deadzone`. For a bidirectional control from -100 to 100, you might use `origin: 0`. For 1000-2000 PWM, use `origin: 1500`.
*   `deadzone: number = 0`
    Specifies a range around `origin` where input values map directly to `origin`. When converting *from* normalized form (`normToNumber`), values within `origin +/- deadzone` output `origin`. The remaining range is scaled to preserve `min` and `max`.
*   `logarithmic: boolean = false`
    Uses logarithmic scaling instead of linear/exponential when converting between normalized and real values. `min` and `max` must be > 0 relative to `origin`. Useful for parameters like frequencies.

## String Formatting - General

*   `length: number = 0`
    If non-zero, attempts to format the string to this total length (including prefix, sign, number, unit). Padding is added according to `padStart` and `padString`/`padZero`. May be exceeded if the number itself is too long or `precision` demands more digits.
*   `digits: number = 4`
    Controls the number of digits used in various formatting contexts. Used as a default value for precision-related operations.
*   `padStart: boolean = false`
    If true, adds padding at the beginning of the string to meet the `length` requirement.
*   `padZero: boolean = false`
    If true and `padStart` is true, uses '0' for padding instead of spaces (`padString`). Zeros are typically added after the sign/prefix but before the number digits.
*   `padString: string = ' '`
    The character to use for padding when `padStart` is true and `padZero` is false.
*   `prefix: false | string | string[] | RegExp = ""`
    A string, array of strings, or regex to detect/expect as a prefix during parsing. When formatting, if `radixPrefix` is used, the corresponding prefix might be added.
*   `unit: MatchUnit = /[\w°]+[^\s\-*+]*/` (Default regex)
    Specifies the expected unit during parsing, or the unit string to append during formatting. Can be a string, array of strings, regex, or boolean. See `MatchUnit` type.
*   `positive: string = ''`
    String to prefix positive numbers with (e.g., `'+'`).
*   `negative: string = '-'`
    String to use for the negative sign.
*   `signZero: boolean = false`
    If true, formats negative zero as `-0` instead of `0`.
*   `zeroString: string = '0'`
    The character(s) to represent the digit zero, used in padding (`padZero`) and potentially by custom `charset`.

## Radix (Number Base)

*   `radix: number = 10`
    The numerical base (2-36) for parsing and formatting. *Note: Floating point numbers with radix other than 10 might have limitations.*
*   `radixPrefix: false | { [key: string]: number } = { "0x": 16, "0X": 16, "0b": 2, "0B": 2, "0o": 8, "0O": 8 }` (Default object)
    When parsing, detects prefixes (like `0x`) to set the radix automatically. When formatting, adds the corresponding prefix if the radix matches one in the map. Set to `false` to disable.

## Precision & Rounding (Formatting)

*   `precision: number = 1` (Default)
    Controls the number of digits displayed.
    *   `0`: No specific precision control (uses default JS conversion).
    *   `1`: Adaptive precision based on `length` and `precisionMax`. Tries to fit within `length` by adjusting fractional digits, up to `precisionMax`.
    *   `>1`: Attempts to show exactly `precision` significant digits (similar to `toPrecision`), potentially using scientific notation if needed.
*   `precisionMax: number = 5` (Default)
    The maximum number of fractional digits to show when `precision: 1` is used.

## Special Number Representation

*   `nanString: string = 'NaN'`
    String representation for `NaN` during formatting.
*   `nanValue: number = NaN`
    The numeric value returned by `stringToNumber` when parsing fails.
*   `infinityString: string = 'Infinity'`
    String representation for `Infinity` and `-Infinity` during formatting.

## Scientific Notation

*   `scientific: boolean = false` (Default for formatting), `true` (Default for parsing)
    Enable parsing/formatting of scientific notation (e.g., `1.23e+4`). The Config default is unset, but parsing functions default to `true` and formatting functions default to `false`.
*   `scientificString: string = 'e'`
    The character used as the exponent separator in scientific notation.
*   `scientificMin: number = 1e-3` (Default)
    When formatting with `scientific: true`, numbers smaller than this (in absolute value) will use scientific notation.
*   `scientificMax: number = 0` (Default, means no upper limit)
    When formatting with `scientific: true`, numbers larger than this (in absolute value) will use scientific notation. If `0`, no upper limit applies.

## Metric Notation

*   `metric: boolean = false`
    Enable parsing/formatting of metric prefixes (k, M, m, μ, etc.).
*   `metricScale: object = Metric.ScaleFormat` (Default for formatting), `Metric.ScaleParse` (Default for parsing)
    An object mapping metric prefixes (strings) to their numeric multipliers (e.g., `{ k: 1000, M: 1e6 }`). See Metric Scales section.
*   `metricFudge: number = 1`
    A factor applied when choosing the metric prefix for formatting. `0.999` might format `999` as `0.999k`. Default `1` means `999` stays `999`.
*   `metricMin: number = 0` (Default, means no lower bound)
    The minimum multiplier value from `metricScale` to consider when formatting (e.g., `1e-3` to prevent using μ, n, etc.).
*   `metricMax: number = 0` (Default, means no upper bound)
    The maximum multiplier value from `metricScale` to consider when formatting (e.g., `1e6` to prevent using G, T, etc.).
*   `metricPad: number = 0`
    If non-zero, pads the metric prefix string with `padString` at the start to reach this minimum length.

## Separators & Decimal Point

*   `separator: string = ''`
    Digit group separator for formatting (e.g., `,` for `1,000`).
*   `separateDigits: number | number[] = 3`
    Number of digits per group when using `separator`. Can be an array for variable group sizes (e.g., `[3, 2]` for Indian `1,00,000`).
*   `separators: MatchCharacter = ",'_"` (Default)
    Characters or regex patterns allowed as digit group separators during parsing. Group size is ignored during parsing. See `MatchCharacter` type.
*   `pointString: string = '.'`
    The character(s) to use as the decimal point during formatting and parsing (unless `pointUnit` overrides).
*   `pointUnit: MatchUnit = false` (Default)
     Allows using a unit character (like `k` or `m`) directly after the whole number part, acting as both a decimal point and a unit/multiplier indicator during parsing (e.g., `1k2` parses as `1200` if `k` is a known unit/multiplier). When formatting, if `unit` is set and this is true, the unit may replace the `pointString`.

## Character Sets

*   `charset: string | string[]`
    Specifies custom characters for digits, primarily for `radix` > 10. If provided, must contain at least `radix` unique characters. Parsing converts from this charset to standard digits; formatting converts standard digits to this charset.

---

*Type Definitions (Simplified):*

*   `MatchCharacter = boolean | string | RegExp | Array<string | RegExp>`
*   `MatchUnit = boolean | string | Array<string> | RegExp | Array<MatchUnit>`