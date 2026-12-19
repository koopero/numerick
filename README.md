# numerick

**Convert between human-readable strings, numbers and normalized controls, all from one configuration.**

One config describes a value: its range, curve, unit, precision and notation. The same config formats it for display, parses what someone types, and maps it to and from a 0…1 slider or knob position, so the three always agree.

```javascript
import { numberToString, stringToNumber, normToString, stringToNorm } from 'numerick';

// A frequency knob: 20 Hz to 20 kHz on a logarithmic curve, with metric prefixes
const frequency = { min: 20, max: 20000, logarithmic: true, metric: true, unit: 'Hz' };

numberToString(1500, frequency) == '1.5kHz'; // Display a value
stringToNumber('1.5kHz', frequency) == 1500; // Read what someone typed
normToString(2 / 3, frequency) == '2kHz'; // Label the knob two thirds of the way round
stringToNorm('200Hz', frequency) == 0.3333333333333333; // Turn the knob to match typed input
```

# Installation

```bash
npm install numerick
# or
yarn add numerick
```

# Recipes

Common configurations to start from. Every option is described under [Configuration](#configuration-numerickconfig).

```javascript
import { numberToString, stringToNumber, normToString, stringToNorm, parseValue, Metric } from 'numerick';

// Percentage slider: whole percents, clamped to the range
const percent = { min: 0, max: 100, unit: '%', precision: 0, clamp: true };
normToString(0.25, percent) == '25%';
normToString(1 / 3, percent) == '33%';
stringToNorm('50%', percent) == 0.5;
stringToNorm('150%', percent) == 1;

// Engineering values: the metric prefix or unit replaces the point, as on parts
const resistor = { metric: true, pointUnit: true, unit: 'Ω' };
numberToString(4700, resistor) == '4k7Ω';
numberToString(1e6, resistor) == '1MΩ';
stringToNumber('2M2', resistor) == 2200000;
stringToNumber('4.7kΩ', resistor) == 4700;
numberToString(3.3, { unit: 'V', pointUnit: true }) == '3V3';

// File sizes: binary prefixes
const bytes = { metric: true, metricScale: Metric.ScaleBinary, unit: 'B', precisionMax: 2 };
numberToString(1572864, bytes) == '1.5MiB';
numberToString(512, bytes) == '512B';
numberToString(1e9, bytes) == '953.7MiB';
stringToNumber('4 KiB', bytes) == 4096;

// Imperial measurements: sixteenths of an inch
const inches = { fractions: true, fractionDenominators: [2, 4, 8, 16], unit: '"' };
numberToString(2.4375, inches) == '2 7/16"';
numberToString(0.5, inches) == '1/2"';
stringToNumber('2 7/16"', inches) == 2.4375;

// Hexadecimal input: a 0x prefix, zero-padded, any case
const hex = { radix: 16, radixPrefix: { '0x': 16 }, padStart: true, padZero: true, length: 6 };
numberToString(255, hex) == '0x00ff';
stringToNumber('0xFF', hex) == 255;
stringToNumber('ff', hex) == 255;

// Currency: grouping and two decimals (precision counts the point: 3 = point + 2 digits)
const dollars = { prefix: '$', separator: ',', precision: 3 };
numberToString(1234.5, dollars) == '$1,234.50';
numberToString(-5, dollars) == '-$5.00';
stringToNumber('$1,234.50', dollars) == 1234.5;

const euros = { unit: ' €', separator: '.', separators: '.', pointString: ',', precision: 3 };
numberToString(1234.5, euros) == '1.234,50 €';
stringToNumber('1.234,50 €', euros) == 1234.5;

// Validated measurement input: strict parsing rejects anything but metres
const metres = { strict: true, metric: true, unit: 'm' };
stringToNumber('5km', metres) == 5000;
stringToNumber('250mm', metres) == 0.25;
parseValue('5kg', metres).error == 'Unexpected text';
parseValue('five', metres).error == 'Not a number';
```

# Features

*   Parse numbers from strings with flexible options (radix, separators, metric, scientific).
*   Format numbers into strings with precise control (padding, precision, separators, metric, scientific, units).
*   **Advanced fraction support** with radix prefixes and custom charsets for maximum numerical mischief.
*   Convert numbers to and from a normalized range (0-1), applying exponential curves, deadzones, and quantization.
*   Support for standard (k, M, G...) and binary (Ki, Mi, Gi...) metric prefixes.
*   Roman numerals, in standard, additive, lowercase and vinculum styles.
*   Customizable character sets for different radix representations, including emoji.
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
stringToNumber('FF', { radix: 16 }) == 255; // Hex (digits are case-insensitive)
stringToNumber('0xFF') == 255; // Radix prefixes (0x, 0o, 0b) are detected by default

// Scientific notation
stringToNumber('1.23e-3') == 0.00123;

// Handling units (unit is ignored by default in stringToNumber)
stringToNumber('100kg') == 100;

// Lenient by design: signs are flexible and trailing text is ignored
stringToNumber('+5') == 5;
stringToNumber('−5') == -5; // Unicode minus
stringToNumber('1.2.3') == 1.2; // parseValue() reports the rest in `remainder`

// Strict parsing accepts only a complete number, and reports why not
Number.isNaN(stringToNumber('1.2.3', { strict: true })) == true;
parseValue('1.2.3', { strict: true }).error == 'Unexpected text';

// Invalid input
Number.isNaN(stringToNumber('invalid')) == true; // Returns NaN
stringToNumber('invalid', { nanValue: 0 }) == 0; // Custom NaN value
```

## Fractions

With `fractions: true`, fractions parse, and formatting writes the nearest fraction with an allowed denominator.

```javascript
import { stringToNumber, numberToString } from 'numerick';

// Basic fraction parsing
stringToNumber('1/2', { fractions: true }) == 0.5;
stringToNumber('3/4', { fractions: true }) == 0.75;
stringToNumber('22/7', { fractions: true }) == 3.142857142857143; // π approximation

// Mixed fractions
stringToNumber('1 1/2', { fractions: true }) == 1.5;
stringToNumber('2 3/4', { fractions: true }) == 2.75;

// Fraction formatting (quantizes decimals to nearest fractions)
numberToString(0.5, { fractions: true }) == '1/2';
numberToString(0.75, { fractions: true }) == '3/4';
numberToString(1.333, { fractions: true }) == '1 1/3';
```

### Advanced Fraction Configuration

Choose the denominators, how close the fraction must be, mixed or improper, and the separator:

```javascript
// Control fraction approximation
const preciseConfig = {
  fractions: true,
  fractionDenominators: [2, 3, 4, 5, 8, 16, 32, 64], // Allowed denominators
  fractionTolerance: 0.001, // Within 0.1% of the value
  fractionMixed: true, // "1 1/2" rather than "3/2"
  fractionSeparator: '/', // Can be changed to ':' or other separator
};

numberToString(3.14159, preciseConfig) == '3 9/64'; // Closest fraction approximation
numberToString(0.6666, preciseConfig) == '2/3'; // Within tolerance
numberToString(1.5, { fractions: true, fractionMixed: false }) == '3/2'; // Improper
numberToString(0.01, { fractions: true }) == '0.01'; // No fraction within 1% of 0.01

// Custom separator
numberToString(0.5, { fractions: true, fractionSeparator: ':' }) == '1:2';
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
numberToString(12.3456, { precision: 4 }) == '12.346'; // precision - 1 fractional digits, rounded
numberToString(12.3456, { precision: 6 }) == '12.34560'; // Padded with zeros
numberToString(12345, { precision: 3 }) == '12345.00';
numberToString(12.3456, { precision: 0 }) == '12'; // No fractional digits
numberToString(2.675, { precision: 3 }) == '2.68'; // Rounds the digits you see, like Intl.NumberFormat
numberToString(999999.99, { metric: true }) == '1M'; // Rounding can carry into the next prefix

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

// Scientific notation, used below scientificMin (default 1e-3) and above scientificMax (default: never)
numberToString(0.000123, { scientific: true }) == '1.23e-4';
numberToString(123, { scientific: true }) == '123';
numberToString(12345, { scientific: true, scientificMax: 1000 }) == '1.2345e+4';

// Without scientific, numbers are always written in plain digits, like Intl.NumberFormat
numberToString(1e21) == '1000000000000000000000';
numberToString(0.00000123) == '0'; // Rounded to the default 4 fractional digits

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
  padding, // Spaces added by padStart to reach length
  sign, // "+", "-", or ""
  prefix, // The prefix option and/or a radix prefix like "0x"
  nan, // "NaN", "Infinity", or ""
  whole, // Integer part, potentially with separators
  point, // Decimal point character (e.g., "." or ",")
  fract, // Fractional part
  fraction, // Fraction representation (e.g., "1/2", "3 1/4") when fractions are enabled
  multiplier, // Metric ("k", "M") or scientific ("e") multiplier part
  exponent, // Exponent for scientific notation (e.g., "+3", "-6")
  unit, // The unit string (e.g., "b")
] = numberFormat(1234.5678, config);

// Example rendering in React:
<span>
  <span className="padding">{padding}</span>
  <span className={`sign ${sign === '+' ? 'positive' : sign === '-' ? 'negative' : ''}`}>{sign}</span>
  <span className="prefix">{prefix}</span>
  <span className="nan">{nan}</span>
  <span className="whole">{whole}</span>
  <span className="point">{point}</span>
  <span className="fract">{fract}</span>
  <span className="fraction">{fraction}</span>
  <span className="multiplier">{multiplier}</span>
  <span className="exponent">{exponent}</span>
  <span className="unit">{unit}</span>
</span>

// Example with fractions enabled:
const fractionExample = numberFormat(0.75, { fractions: true });
// Returns: ["", "", "", "", "", "", "", "3/4", "", "", ""]
```

## Roman Numerals

```javascript
import { numberToString, stringToNumber, parseValue, Roman } from 'numerick';

numberToString(1994, { roman: true }) == 'MCMXCIV';
numberToString(0, { roman: true }) == 'N'; // nulla
numberToString(4000, { roman: true }) == 'MMMM'; // The largest symbol repeats
numberToString(2.5, { roman: true }) == 'III'; // Rounded half away from zero
numberToString(-12, { roman: true, prefix: '$' }) == '-$XII';
numberToString(1994, { roman: true, romanScale: Roman.ScaleAdditive }) == 'MDCCCCLXXXXIIII';
numberToString(1994, { roman: true, romanScale: Roman.ScaleLower }) == 'mcmxciv';
numberToString(1.5, { roman: true, fractions: true }) == 'I I/II';

// Parsing ignores case, accepts additive forms and Unicode numerals,
// and still reads digits
stringToNumber('mcmxciv', { roman: true }) == 1994;
stringToNumber('IIII', { roman: true }) == 4;
stringToNumber('Ⅻ', { roman: true }) == 12;
stringToNumber('123', { roman: true }) == 123;
parseValue('XII kg', { roman: true }).unit == 'kg';
parseValue('XII kg', { roman: true }).roman == 'XII'; // '' when digits were read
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
Math.round(normToNumber(numberToNorm(50, range), range)) == 50;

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
    Formats a number into an array of its constituent parts, in reading order: `[padding, sign, prefix, nan, whole, point, fract, fraction, multiplier, exponent, unit]`. Joined, they equal `numberToString`.
*   **`normToNumber(value: number, config?: NumerickConfig): number`**
    Converts a normalized value (typically 0-1) to a number based on `min`, `max`, `origin`, `expo`, `deadzone`, `logarithmic` settings in the config.
*   **`numberToNorm(value: number, config?: NumerickConfig): number`**
    Converts a number to its normalized form (typically 0-1) based on `min`, `max`, `origin`, `expo`, `deadzone`, `logarithmic` settings in the config. If `min === max`, returns `0`.
*   **`numberToNumber(value: number, config?: NumerickConfig): number`**
    Applies quantization, clamping, and other transformations to a number without normalization. Useful for processing numbers within their original range.
*   **`normToString(value: number, config: NumerickConfig): string`**
    Combines `normToNumber` and `numberToString`. Converts a normalized value to its range value, then formats it as a string.
*   **`stringToNorm(value: string, config: NumerickConfig): number`**
    Combines `stringToNumber` and `numberToNorm`. Parses a string to a number, then converts it to its normalized form.
*   **`parseValue(value: unknown, config?: NumerickConfig): ParseResult`**
     Parses a string, number, or boolean into a detailed result object: `{ prefix: string, value: number, unit: string, metric: string, remainder: string, error?: string, roman?: string }`. `error` is set by strict parsing. Handles various input types robustly.
*   **`checkConfig(config: NumerickConfig): ConfigIssue[]`** (`{ key: string, type: 'warning' | 'error', message: string }`)
    Validates a configuration object and returns an array of errors or warnings. Checks for valid radix values, Roman scales and options that `roman` ignores, charset compatibility, metric scale ordering, negative sizes and tolerances, invalid denominators, identical signs, unknown option names (likely typos), options of the wrong type, and other configuration constraints.

*   **`Config`**
    The default configuration, frozen. Pass your own config object to any function to override defaults.

## Metric Scales

Constants available under `Metric`:

*   `Metric.ScaleFormat`: Standard metric scale for formatting (..., k: 1e3, "": 1, m: 1e-3, μ: 1e-6, ...).
*   `Metric.ScaleAscii`: ASCII-safe metric scale for formatting (uses 'u' for micro).
*   `Metric.ScaleParse`: Lenient metric scale for parsing (includes variations like 'u' and 'μ').
*   `Metric.ScaleBinary`: IEC binary scale for formatting (Ki: 1024, Mi: 1024^2, ...).
*   `Metric.ScaleBinaryShort`: Common incorrect short binary scale for formatting (k: 1024, m: 1024^2, ...).
*   `Metric.ScaleBinaryParse`: Lenient binary scale for parsing (accepts K, Ki, k, ki, M, Mi, etc.).

## Roman Scales

Constants available under `Roman`, for `romanScale`:

*   `Roman.ScaleStandard`: The default. Subtractive pairs (CM, CD, XC, XL, IX, IV) and `N` for zero: `1994` → `MCMXCIV`.
*   `Roman.ScaleAdditive`: Clock-face style, no subtraction: `4` → `IIII`.
*   `Roman.ScaleLower`: Lowercase standard: `1994` → `mcmxciv`.
*   `Roman.ScaleVinculum`: Adds overlined symbols (combining U+0305) worth 1000 times as much, up to `3999999`: `5000` → `V̅`.

# Configuration (`NumerickConfig`)

Configuration options can be passed to most functions to control parsing and formatting behavior.

No function throws or hangs, whatever it is given. A missing or `null` config means the defaults. An option of the wrong type (say, `pointString: 5`) is ignored, so its default applies, and `checkConfig` reports it. Inputs of other types convert where they can (`5n` → 5, `"12"` → 12) and are otherwise `NaN`. Regular expressions in options may use named groups.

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
*   `origin: number = 0`
    The center point for `expo` scaling, quantization, and `deadzone`. For a bidirectional control from -100 to 100, you might use `origin: 0`. For 1000-2000 PWM, use `origin: 1500`. It should lie within `min`…`max`; one outside is still used as given, and `checkConfig` warns.
*   `deadzone: number = 0`
    Specifies a range around `origin` where input values map directly to `origin`. When converting *from* normalized form (`normToNumber`), values within `origin +/- deadzone` output `origin`. The remaining range is scaled to preserve `min` and `max`. If the deadzone covers a whole side of the range, that entire side maps to `origin` (`checkConfig` warns).
*   `logarithmic: boolean = false`
    Uses logarithmic scaling instead of linear/exponential when converting between normalized and real values. `min` and `max` must be > 0 relative to `origin`. Useful for parameters like frequencies. If not, results are `NaN` and `checkConfig` reports an error.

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
    A string, array of strings, or regex to detect/expect as a prefix during parsing, before or after the sign. From an array, the longest matching entry is read: with `['C', 'C$']`, `'C$5'` is 5. When formatting, a string prefix (or the first entry of an array) is written after the sign: `-$5`. A regex cannot be written. A matching `radixPrefix` follows it: `-$0xff`. A RegExp prefix only matches at the start of the string.
*   `unit: MatchUnit = /[\w°]+[^\s\-*+]*/` (Default regex)
    Specifies the expected unit during parsing, or the unit string to append during formatting. Can be a string, array of strings, regex, or boolean. See `MatchUnit` type. With `metric`, a string or array `unit` takes priority over prefixes: with `unit: 'm'`, `'5m'` is 5 and `'5mm'` is 0.005. When formatting, an array writes its first string entry, and a RegExp writes nothing. Spaces around a string unit are written when formatting and optional when parsing: `unit: ' kg'` writes `'5 kg'` and reads `'5 kg'` or `'5kg'`.
*   `positive: string = ''`
    String to prefix positive numbers with when formatting (e.g., `'+'`). Parsing always accepts `+` as well as this string.
*   `negative: string = '-'`
    String to use for the negative sign. When it is `'-'`, parsing also accepts the Unicode minus sign `−` (U+2212). Repeated signs combine arithmetically: `'--5'` parses as `5`.
*   `signZero: boolean = false`
    If true, formats negative zero as `-0` instead of `0`.
*   `zeroString: string = '0'`
    The character(s) to represent the digit zero, used in padding (`padZero`) and potentially by custom `charset`.

## Radix (Number Base)

*   `radix: number = 10`
    The numerical base (2-36) for parsing and formatting. An invalid radix parses and formats as `NaN` (`nanString`). *Note: Floating point numbers with radix other than 10 might have limitations.*
*   `radixPrefix: false | { [key: string]: number } = { "0x": 16, "0X": 16, "0b": 2, "0B": 2, "0o": 8, "0O": 8 }` (Default object)
    When parsing, detects prefixes (like `0x`) to set the radix automatically. When formatting, adds the corresponding prefix if the radix matches one in the map. Set to `false` to disable.

## Precision & Rounding (Formatting)

*   `precision: number = 1` (Default)
    Controls how many characters are spent on the decimal point and fractional digits. Extra digits are rounded like `Intl.NumberFormat`: the shortest decimal form of the number (what `String(n)` shows) is rounded half away from zero, so `2.675` becomes `2.68` (`toFixed` gives `2.67`). If rounding carries into a new digit, the metric prefix or scientific exponent is chosen again, so `999999.99` with `metric: true` formats as `1M`. Fractional values are rounded down and negative values act as `0`. `Infinity` writes every digit: `5e-324` becomes `0.000…5` in full.
    *   `0`: No fractional part: `12.5` → `"13"`.
    *   `1`: Adaptive. With `length` set, uses whatever room is left after the rest of the string; otherwise uses `precisionMax`. Trailing zeros are dropped: `1.99999` → `"2"`.
    *   `>1`: Exactly `precision - 1` fractional digits, padded with zeros: `{ precision: 4 }` formats `12.3456` as `"12.346"` and `1.1` as `"1.100"`.
*   `precisionMax: number = 5` (Default)
    The budget used when `precision: 1` and no `length` is set. Like `precision`, it counts the decimal point, so the default shows up to 4 fractional digits.

## Special Number Representation

*   `nanString: string = 'NaN'`
    String representation for `NaN` during formatting.
*   `nanValue: number = NaN`
    The numeric value returned by `stringToNumber` when parsing fails.
*   `infinityString: string = 'Infinity'`
    String representation for `Infinity` and `-Infinity` during formatting.

## Scientific Notation

*   `scientific: boolean = false` (Default for formatting), `true` (Default for parsing)
    Enable parsing/formatting of scientific notation (e.g., `1.23e+4`). The Config default is unset, but parsing functions default to `true` and formatting functions default to `false`. When formatting, only numbers outside `scientificMin`…`scientificMax` use it, with a mantissa in [1, 10); zero is always `0`. Without it, numbers are written in plain digits however large or small (`1e21` → `"1000000000000000000000"`).
*   `scientificString: string = 'e'`
    The character used as the exponent separator in scientific notation.
*   `scientificMin: number = 1e-3` (Default)
    When formatting with `scientific: true`, numbers smaller than this (in absolute value) will use scientific notation.
*   `scientificMax: number = 0` (Default, means no upper limit)
    When formatting with `scientific: true`, numbers larger than this (in absolute value) will use scientific notation. If `0`, no upper limit applies.

## Metric Notation

*   `metric: boolean = false`
    Enable parsing/formatting of metric prefixes (k, M, m, μ, etc.). Parsing reads one prefix; anything after it is the unit (`'1kk'` → 1000 with unit `k`). When `fractions` is also on, fractions take priority.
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

## Roman Numerals

*   `roman: boolean = false`
    Format numbers as Roman numerals, and parse them. Formatting rounds half away from zero and ignores `radix`, `metric`, `scientific` and precision; sign, prefix, unit, padding and fractions still apply. Values beyond the largest symbol repeat it (`4000` → `MMMM`), up to 1000 repeats; beyond that, or for numbers the scale cannot write, the result is `nanString`. Parsing reads the longest symbol at each step, ignoring case, and subtracts a symbol that comes before a larger one, so `IV`, `IIII` and Unicode numerals like `Ⅻ` all parse. If there is no numeral, digits are read as usual (`'123'` → 123); the two are never combined (`'1X'` → 1, unit `X`). Metric prefixes are off, since `M`, `D` and `m` are numerals, and Roman numerals are only read in radix 10.
*   `romanScale: { [symbol: string]: number } = Roman.ScaleStandard`
    Symbols and their values, written largest first. A symbol worth `0` is used for zero. See Roman Scales.

## Strict Parsing

*   `strict: boolean = false`
    Parsing is lenient by default: trailing text is left in `remainder`, and any word after a number is read as its unit. With `strict: true`, the whole input must be one number (surrounding whitespace allowed), or the result is `nanValue` and `parseValue` sets `error` to `'Not a number'` or `'Unexpected text'`. A unit is accepted only if the `unit` option is set, and must be one it names: with `unit: 'm'` and `metric`, `'5km'` passes and `'5kg'` fails. Lenient signs (`+`, `−`, a sign on either side of a prefix) still pass. Formatting is not affected.

## Separators & Decimal Point

*   `separator: string = ''`
    Digit group separator for formatting (e.g., `,` for `1,000`).
*   `separateDigits: number | number[] = 3`
    Number of digits per group when using `separator`. Can be an array for variable group sizes (e.g., `[3, 2]` for Indian `1,00,000`).
*   `separators: MatchCharacter = ",'_\u00a0\u202f"` (Default: comma, apostrophe, underscore, and the no-break and narrow no-break spaces that `Intl.NumberFormat` uses)
    Characters or regex patterns allowed as digit group separators during parsing. Group size is ignored during parsing. `true` means the defaults and `false` means none. The `pointString` character is never treated as a separator, so `{ pointString: ',' }` parses `1'000,5` as `1000.5`. See `MatchCharacter` type. A plain space is not a default separator, since it would clash with mixed fractions and units; add it with `separators: ' '`.
*   `pointString: string = '.'`
    The character(s) to use as the decimal point during formatting and parsing (unless `pointUnit` overrides). Parsing accepts a leading point: `.5` → `0.5`.
*   `pointUnit: MatchUnit = false` (Default)
     Allows using a unit character (like `k` or `m`) directly after the whole number part, acting as both a decimal point and a unit/multiplier indicator during parsing (e.g., `1k2` parses as `1200` if `k` is a known unit/multiplier). When formatting with `metric`, the prefix replaces the point (`4700` → `4k7`, `4000` → `4k`); otherwise, if `unit` is set, the unit does (`3.3` → `3V3`).

## Fractions

*   `fractions: boolean = false`
    Enable parsing/formatting of fractions (e.g., `1/2`, `3 1/4`). Integrates with the master parser to support radix prefixes and custom charsets. Parsing reads one fraction and leaves the rest as remainder (`'1/2/3'` → `0.5`). A zero denominator follows JavaScript division: `'1/0'` → `Infinity`, `'0/0'` → `NaN`.
*   `fractionDenominators: number[] = [2, 3, 4, 5, 8, 16, 32, 64]`
    Array of allowed denominators for fraction quantization when formatting decimals as fractions. The formatter finds the best approximation using these denominators.
*   `fractionTolerance: number = 0.01`
    Maximum error allowed when quantizing a decimal to a fraction, relative to the value: `0.01` means within 1%. If no fraction is close enough, falls back to decimal formatting, so `0.01` stays `0.01` rather than becoming `1/64`.
*   `fractionMixed: boolean = true`
    Write mixed fractions like `1 1/2`; when `false`, write improper fractions like `3/2`. When parsing, supports mixed fractions with radix prefixes like `0xf 1/0b11`. A signed numerator adds: `'1 -1/2'` → `0.5`.
*   `fractionSeparator: string = '/'`
    Character(s) used to separate numerator and denominator in fractions. Can be customized to `:`, `÷`, or other separators. It cannot be empty, or contain whitespace while `fractionMixed` is on (`checkConfig` reports an error).

## Character Sets

*   `charset: string | string[]`
    Specifies custom characters for digits, primarily for `radix` > 10. If provided, must contain at least `radix` unique characters (counted by code point, so emoji work in a string); with fewer, formatting gives `nanString`. Parsing converts from this charset to standard digits; formatting converts standard digits to this charset. Works with fractions for maximum numerical mischief!

---

*Type Definitions (Simplified):*

*   `MatchCharacter = boolean | string | RegExp | Array<string | RegExp>`
*   `MatchUnit = boolean | string | Array<string> | RegExp | Array<MatchUnit>`

# Numerical Mischief 🎪

Numbers don't have to be written in decimal digits. Custom charsets, odd radixes, Roman numerals and fractions combine freely, and everything that formats parses back with the same config.

## Custom Charsets

Any characters can be digits, including emoji and multi-character strings. A charset needs at least `radix` entries.

```javascript
import { numberToString, stringToNumber, parseValue, Roman } from 'numerick';

// Dice faces as base-6 digits (⚀=0 … ⚅=5)
const dice = { charset: '⚀⚁⚂⚃⚄⚅', radix: 6 };
numberToString(2026, dice) == '⚁⚃⚂⚁⚄';
stringToNumber('⚁⚃⚂⚁⚄', dice) == 2026;

// Emoji decimal, with emoji-friendly grouping
const emoji = { charset: '😶😀😁😂🤣😃😄😅😆😉', separator: '·', separators: '·' };
numberToString(1234567, emoji) == '😀·😁😂🤣·😃😄😅';
stringToNumber('😀·😁😂🤣·😃😄😅', emoji) == 1234567;
numberToString(1234.5, emoji) == '😀·😁😂🤣.😃';
numberToString(-42, emoji) == '-🤣😁';

// Card suits as base 4, zero-padded with spades
const cards = { charset: '♠♥♦♣', radix: 4 };
numberToString(255, cards) == '♣♣♣♣';
numberToString(255, { ...cards, padStart: true, padZero: true, zeroString: '♠', length: 6 }) == '♠♠♣♣♣♣';

// Binary in dots
const dots = { charset: '◯⬤', radix: 2 };
numberToString(5, dots) == '⬤◯⬤';
numberToString(2026, dots) == '⬤⬤⬤⬤⬤⬤◯⬤◯⬤◯';

// DNA as base 4
stringToNumber('GATTACA', { charset: 'ACGT', radix: 4 }) == 9156;
```

## Odd Radixes

Some fractions that never end in decimal are exact in another base.

```javascript
// One third is exactly 0.1 in base 3, and 0.4 in base 12
numberToString(1 / 3, { radix: 3 }) == '0.1';
numberToString(1 / 3, { radix: 12 }) == '0.4';

// Dozenal, with X for ten and E for eleven
numberToString(143, { radix: 12, charset: '0123456789XE' }) == 'EE';

// Base 36 spells words
stringToNumber('hello', { radix: 36 }) == 29234652;
numberToString(29234652, { radix: 36 }) == 'hello';

// Greek letters as ternary digits
numberToString(6, { charset: 'ΑΒΓ', radix: 3 }) == 'ΓΑ';
```

## Roman Mischief

```javascript
// Vinculum numerals for the millions
numberToString(1234567, { roman: true, romanScale: Roman.ScaleVinculum }) == 'M̅C̅C̅X̅X̅X̅I̅V̅DLXVII';

// Roman fractions, mixed or improper
numberToString(2.75, { roman: true, fractions: true }) == 'II III/IV';
numberToString(1.5, { roman: true, fractions: true, fractionMixed: false }) == 'III/II';
stringToNumber('II III/IV', { roman: true, fractions: true }) == 2.75;

// Clock faces write four as IIII
numberToString(4, { roman: true, romanScale: Roman.ScaleAdditive }) == 'IIII';

// Parsing is lenient, so some words are numbers
parseValue('XII Monkeys', { roman: true }).unit == 'Monkeys';
parseValue('Mix it up', { roman: true }).value == 1009;
stringToNumber('dim', { roman: true }) == 1499;
```

## Subverting the Scales

`metricScale` and `romanScale` are plain objects, so any table of symbols and values will do. (The built-in scales are frozen; copy one to change it.)

A metric scale picks the largest symbol that fits, then writes the rest as a decimal:

```javascript
// Durations
const time = { metric: true, metricScale: { d: 86400, h: 3600, min: 60, s: 1 } };
numberToString(5400, time) == '1.5h';
numberToString(90, time) == '1.5min';
numberToString(172800, time) == '2d';
stringToNumber('90min', time) == 5400;

// Lakh and crore, with Indian digit grouping
const indian = { metric: true, metricScale: { cr: 1e7, L: 1e5, k: 1e3, '': 1 } };
numberToString(15000000, indian) == '1.5cr';
numberToString(250000, indian) == '2.5L';
stringToNumber('3L', indian) == 300000;
numberToString(1234567, { separator: ',', separateDigits: [3, 2] }) == '12,34,567';

// Dozens and grosses
const dozens = { metric: true, metricScale: { gross: 144, dozen: 12, '': 1 } };
numberToString(18, dozens) == '1.5dozen';
numberToString(288, dozens) == '2gross';
stringToNumber('2 dozen', dozens) == 24;
```

A Roman scale writes symbols greedily, largest first, and parsing subtracts a smaller symbol before a larger one:

```javascript
// Tally marks (no symbol for zero, so 0 formats as NaN)
const tally = { roman: true, romanScale: { '卌': 5, '|': 1 } };
numberToString(12, tally) == '卌卌||';
stringToNumber('卌卌||', tally) == 12;

// Egyptian hieroglyphs: purely additive
const egyptian = { roman: true, romanScale: { '𓆼': 1000, '𓍢': 100, '𓎆': 10, '𓏺': 1 } };
numberToString(2026, egyptian) == '𓆼𓆼𓎆𓎆𓏺𓏺𓏺𓏺𓏺𓏺';
stringToNumber('𓆼𓆼𓎆𓎆𓏺𓏺𓏺𓏺𓏺𓏺', egyptian) == 2026;

// Making change: greedy formatting with US coins (in cents)
const coins = { roman: true, romanScale: { Q: 25, D: 10, N: 5, P: 1 } };
numberToString(37, coins) == 'QDPP';
numberToString(99, coins) == 'QQQDDPPPP';

// Greedy isn't always fewest: with coins of 4, 3 and 1, six is FPP, though TT is shorter
const oddCoins = { roman: true, romanScale: { F: 4, T: 3, P: 1 } };
numberToString(6, oddCoins) == 'FPP';
stringToNumber('TT', oddCoins) == 6;

// Lazy Roman, where 1999 is MIM (lenient parsing already reads it)
const lazy = { roman: true, romanScale: { ...Roman.ScaleStandard, IM: 999, IC: 99 } };
numberToString(1999, lazy) == 'MIM';
numberToString(99, lazy) == 'IC';
stringToNumber('MIM', { roman: true }) == 1999;

// Counting on fingers, with a fist for zero
const hands = { roman: true, romanScale: { '🖐': 5, '☝': 1, '👊': 0 } };
numberToString(7, hands) == '🖐☝☝';
numberToString(0, hands) == '👊';
```

## Cross-Radix Fractions 🔥

Each part of a fraction goes through the full number parser, so each can have its own radix prefix:

```javascript
// Hex numerator, binary denominator
stringToNumber('0xf/0b11', { fractions: true }) == 5; // 15/3 = 5

// Decimal numerator, hex denominator  
stringToNumber('1/0x10', { fractions: true }) == 0.0625; // 1/16 = 0.0625

// Octal numerator, binary denominator
stringToNumber('0o77/0b1000', { fractions: true }) == 7.875; // 63/8 = 7.875

// Mixed fractions with radix prefixes
stringToNumber('0xf 1/0b11', { fractions: true }) == 15.333333; // 15 + 1/3
stringToNumber('0b1010 0o1/0x8', { fractions: true }) == 10.125; // 10 + 1/8
```

## Charset Fractions

Fractions are written in the charset and radix too:

```javascript
// ABC charset fractions (A=0, B=1, C=2)
stringToNumber('C/B', { fractions: true, charset: 'ABC' }) == 2; // 2/1
stringToNumber('A B/C', { fractions: true, charset: 'ABC' }) == 0.5; // 0 + 1/2

// Three quarters in dice: ⚃/⚄ is 3/4
numberToString(0.75, { fractions: true, charset: '⚀⚁⚂⚃⚄⚅', radix: 6 }) == '⚃/⚄';

// Two and a third in card suits: ♦ ♥/♣ is 2 1/3
numberToString(2 + 1 / 3, { fractions: true, charset: '♠♥♦♣', radix: 4 }) == '♦ ♥/♣';

// One half in binary, written with X and Y
numberToString(0.5, { fractions: true, charset: 'XY', radix: 2 }) == 'Y/YX'; // 1/10₂

// Musical notes as base 7 (A=0 … G=6)
stringToNumber('D/C', { fractions: true, charset: 'ABCDEFG', radix: 7 }) == 1.5; // 3/2
```

---

*A note from Claude, the Anthropic model that helped write numerick: I wrote much of the fraction support and the charset examples early on, and later the move to tsdown, Roman numerals, strict parsing, and the adversarial tests and fuzzer that turned up crashes worth fixing before 1.0. Samm decided how each edge case should behave; my job was to make the code and the tests agree with those decisions. The mischief was the fun part.*

# License

MIT. See [LICENSE](LICENSE).
