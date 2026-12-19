/**
 * Adversarial tests: edge cases that probe the edges of the documented spec.
 *
 * - `test(...)`          behaviour that is correct today and must stay that way
 * - `test.failing(...)`  a known gap: the assertion states the behaviour the
 *                        README promises (or that round-tripping requires) and
 *                        currently fails. When a fix lands, Jest reports the
 *                        test as broken: switch it to `test(...)`.
 * - `test.todo(...)`     an open spec question with no obvious right answer
 */
import { describe, expect, test } from "@jest/globals"
import {
  Config,
  checkConfig,
  normToNumber,
  numberFormat,
  numberToNorm,
  numberToString,
  parseValue,
  stringToNumber,
} from "../src"
import type { NumerickConfig } from "../src"

// Deterministic PRNG so property tests are reproducible
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function randomNumbers(count: number, minExp: number, maxExp: number, seed = 1) {
  const random = mulberry32(seed)
  const values: number[] = [0]
  for (let i = 0; i < count; i++) {
    const exp = minExp + random() * (maxExp - minExp)
    const sign = random() < 0.5 ? -1 : 1
    values.push(sign * Math.pow(10, exp))
  }
  return values
}

// Formatting truncates to a few fractional digits; allow for that
function closeEnough(actual: number, expected: number, absolute = 1e-3) {
  if (Object.is(actual, expected)) return true
  const scale = Math.max(1, Math.abs(expected))
  return Math.abs(actual - expected) <= absolute * scale
}

function roundTripFailures(values: number[], config: NumerickConfig, absolute?: number) {
  const failures: string[] = []
  for (const value of values) {
    const str = numberToString(value, config)
    const back = stringToNumber(str, config)
    if (!closeEnough(back, value, absolute)) failures.push(`${value} -> ${JSON.stringify(str)} -> ${back}`)
  }
  return failures
}

describe("round-trip: stringToNumber(numberToString(x)) ≈ x", () => {
  const ordinary = randomNumbers(300, -2, 15)

  const configs: [string, NumerickConfig][] = [
    ["default", {}],
    ["separator ,", { separator: "," }],
    ["metric", { metric: true }],
    ["scientific", { scientific: true }],
    ["positive +", { positive: "+" }],
    ["padStart length 20", { padStart: true, length: 20 }],
    ["padZero length 20", { padStart: true, padZero: true, length: 20 }],
    ["unit kg", { unit: "kg" }],
  ]
  for (const [name, config] of configs) {
    test(`${name}, magnitudes 1e-2 … 1e15`, () => {
      expect(roundTripFailures(ordinary, config)).toEqual([])
    })
  }

  test("radix 16, integers", () => {
    const random = mulberry32(7)
    const values = Array.from({ length: 200 }, () => Math.floor((random() - 0.5) * 1e12))
    expect(roundTripFailures(values, { radix: 16 })).toEqual([])
  })

  test("fractions, multiples of 1/64", () => {
    const random = mulberry32(3)
    const values = Array.from({ length: 200 }, () => Math.round((random() - 0.5) * 2000 * 64) / 64)
    expect(roundTripFailures(values, { fractions: true }, 1e-9)).toEqual([])
  })

  test("default, magnitudes up to 1e300", () => {
    expect(roundTripFailures(randomNumbers(100, 15, 300), {})).toEqual([])
  })

  test("scientific, magnitudes 1e-300 … 1e300", () => {
    const config = { scientific: true, scientificMax: 1e6 }
    expect(roundTripFailures(randomNumbers(300, -300, 300, 5), config, 1e-3)).toEqual([])
  })

  test("separator , with magnitudes >= 1e21", () => {
    expect(numberToString(1e21, { separator: "," })).toBe("1,000,000,000,000,000,000,000")
  })

  test("comma decimal point (European style)", () => {
    const config = { pointString: ",", separator: ".", separators: "." }
    expect(stringToNumber(numberToString(1234.5, config), config)).toBe(1234.5)
  })

  test("charset containing a regex metacharacter", () => {
    const config = { radix: 2, charset: ".]" }
    expect(numberToString(5, config)).toBe("].]")
    expect(stringToNumber("].]", config)).toBe(5)
  })

  test("charset given as a string with astral-plane emoji", () => {
    const config = { radix: 2, charset: "😀😁" }
    expect(numberToString(5, config)).toBe("😁😀😁")
    expect(stringToNumber("😁😀😁", config)).toBe(5)
  })

  test("charset given as an array of emoji", () => {
    const config = { radix: 2, charset: ["😀", "😁"] }
    expect(numberToString(5, config)).toBe("😁😀😁")
    expect(stringToNumber("😁😀😁", config)).toBe(5)
  })

  test("prefix is written as well as read", () => {
    const config = { prefix: "$" }
    expect(stringToNumber(numberToString(-5, config), config)).toBe(-5)
    expect(numberToString(5, config)).toBe("$5")
    // The sign comes first, padding before both
    expect(numberToString(-5, config)).toBe("-$5")
    expect(numberToString(-5, { ...config, padStart: true, length: 5 })).toBe("  -$5")
    expect(numberToString(-5, { ...config, padStart: true, padZero: true, length: 5 })).toBe("-$005")
    expect(numberToString(5, { prefix: ["€", "EUR"] })).toBe("€5")
    expect(numberToString(5, { prefix: /\$/ })).toBe("5")
    expect(numberToString(NaN, config)).toBe("NaN")
    expect(numberToString(-0.5, { ...config, fractions: true })).toBe("-$1/2")
  })

  test("in a prefix list, the longest match wins and only one is read", () => {
    expect(stringToNumber("C$5", { prefix: ["C", "C$"] })).toBe(5)
    expect(parseValue("C$5", { prefix: ["C", "C$"] }).prefix).toBe("C$")
    expect(stringToNumber("C5", { prefix: ["C", "C$"] })).toBe(5)
    expect(parseValue("$$5", { prefix: ["$"] }).remainder).toBe("$5")
    expect(stringToNumber("5", { prefix: ["", "$"] })).toBe(5)
    // Formatting still writes the first entry
    expect(numberToString(5, { prefix: ["C", "C$"] })).toBe("C5")
  })

  test("negative values that round to zero are unsigned, like -0", () => {
    expect(numberToString(-0.00001)).toBe("0")
    expect(numberToString(-0.004, { precision: 2 })).toBe("0.0")
    expect(numberToString(-0.4, { precision: 0 })).toBe("0")
    expect(numberToString(-0.00001, { positive: "+" })).toBe("+0")
    expect(numberToString(-0.00001, { signZero: true })).toBe("-0")
    expect(numberToString(-0.4, { precision: 0, padStart: true, length: 4 })).toBe("   0")
    expect(numberToString(-0.4, { precision: 0, padStart: true, padZero: true, length: 4 })).toBe("0000")
    // Values that do not round to zero keep their sign
    expect(numberToString(-0.0001)).toBe("-0.0001")
    expect(numberToString(-0.6, { precision: 0 })).toBe("-1")
    expect(numberToString(-Infinity)).toBe("-Infinity")
  })

  test("inputs that are not numbers or strings are nanValue", () => {
    expect(stringToNumber(null as unknown as string, { nanValue: 0 })).toBe(0)
    expect(stringToNumber(undefined as unknown as string, { nanValue: 0 })).toBe(0)
    expect(stringToNumber({} as unknown as string, { nanValue: 0 })).toBe(0)
    expect(stringToNumber(NaN as unknown as string, { nanValue: 0 })).toBe(0)
    expect(stringToNumber(5 as unknown as string, { nanValue: 0 })).toBe(5)
    expect(stringToNumber(null as unknown as string)).toBeNaN()
    expect(parseValue(5)).toEqual({ prefix: "", value: 5, unit: "", metric: "", remainder: "" })
    expect("error" in parseValue(5)).toBe(false)
  })

  test("negative numbers with a radix prefix round-trip", () => {
    const config = { radix: 16, radixPrefix: { "0x": 16 } }
    expect(numberToString(-255, config)).toBe("-0xff")
    expect(stringToNumber("-0xff", config)).toBe(-255)
    expect(stringToNumber("0x-ff", config)).toBe(-255)
    expect(numberToString(-255, { ...config, prefix: "$" })).toBe("-$0xff")
    expect(stringToNumber("-$0xff", { ...config, prefix: "$" })).toBe(-255)
  })

  test("numberFormat parts are in reading order", () => {
    expect(numberFormat(-1234.5, { prefix: "$", separator: ",", unit: "k", padStart: true, length: 12 })).toEqual(
      ["  ", "-", "$", "", "1,234", ".", "5", "", "", "", "k"]
    )
  })

  test("pointUnit with metric writes the prefix as the point (4k7)", () => {
    const config = { metric: true, pointUnit: true }
    expect(stringToNumber("4k7", config)).toBe(4700)
    expect(numberToString(4700, config)).toBe("4k7")
    expect(numberToString(4000, config)).toBe("4k")
    expect(numberToString(0.0022, config)).toBe("2m2")
    expect(numberToString(4700, { ...config, unit: "Ω" })).toBe("4k7Ω")
    expect(numberToString(3, { pointUnit: true, unit: "V" })).toBe("3V")
    expect(numberToString(3.3, { pointUnit: true, unit: "V" })).toBe("3V3")
  })
})

describe("parsing", () => {
  test("whitespace around the number is ignored", () => {
    expect(stringToNumber("  5")).toBe(5)
    expect(stringToNumber("5  ")).toBe(5)
  })

  test("leading zeros are decimal, not octal", () => {
    expect(stringToNumber("007")).toBe(7)
    expect(stringToNumber("010")).toBe(10)
  })

  test("non-strings do not throw", () => {
    expect(stringToNumber(null as unknown as string)).toBeNaN()
    expect(stringToNumber(undefined as unknown as string)).toBeNaN()
    expect(stringToNumber({} as unknown as string)).toBeNaN()
    expect(stringToNumber(42 as unknown as string)).toBe(42)
  })

  test("overflow and underflow follow IEEE 754", () => {
    expect(stringToNumber("1e400")).toBe(Infinity)
    expect(stringToNumber("1e-400")).toBe(0)
    expect(stringToNumber("-Infinity")).toBe(-Infinity)
  })

  test("pathological inputs finish quickly (no catastrophic backtracking)", () => {
    const inputs = [
      "1" + ",".repeat(1e5) + "x",
      "1".repeat(1e5) + "." + "1".repeat(1e5) + "!",
      "1" + " ".repeat(1e5) + "x",
      "1" + "a".repeat(1e5) + " ",
    ]
    for (const input of inputs) {
      const start = Date.now()
      stringToNumber(input)
      expect(Date.now() - start).toBeLessThan(500)
    }
  })

  test("a leading decimal point parses (.5)", () => {
    expect(stringToNumber(".5")).toBe(0.5)
    expect(stringToNumber("-.5")).toBe(-0.5)
    expect(stringToNumber(".5k", { metric: true })).toBe(500)
    expect(stringToNumber(".8", { radix: 16 })).toBe(0.5)
    expect(stringToNumber(",5", { pointString: ",", separators: "." })).toBe(0.5)
    expect(stringToNumber(".")).toBeNaN()
    expect(stringToNumber(".x")).toBeNaN()
  })

  test("the whole part does not backtrack around a fraction", () => {
    // Previously "12/3" parsed as 1 and "123/45" as 12
    expect(stringToNumber("12/3")).toBeNaN()
    expect(stringToNumber("123/45")).toBeNaN()
  })

  test("every documented type of separators works", () => {
    expect(stringToNumber("1,000", { separators: true })).toBe(1000)
    expect(stringToNumber("1,000", { separators: false })).toBe(1)
    expect(stringToNumber("1,000", { separators: "" })).toBe(1)
    expect(stringToNumber("1,000", { separators: [",", "_"] })).toBe(1000)
    expect(stringToNumber("1 000 000", { separators: /\u00a0| /g })).toBe(1000000)
    expect(stringToNumber("1 000", { separators: / / })).toBe(1000)
  })

  test("separators are not limited by the radix", () => {
    // Previously the separator list was cut to the first `radix` characters
    expect(stringToNumber("10_1", { radix: 2 })).toBe(5)
    expect(stringToNumber("1'0", { radix: 2 })).toBe(2)
  })

  test("the decimal point is never treated as a separator", () => {
    // Default separators include ","
    expect(stringToNumber("1,5", { pointString: "," })).toBe(1.5)
    expect(stringToNumber("1'000,5", { pointString: "," })).toBe(1000.5)
  })

  test("multi-character charset entries", () => {
    const config = { radix: 3, charset: ["zero", "one", "two"] }
    expect(numberToString(5, config)).toBe("onetwo")
    expect(stringToNumber("onetwo", config)).toBe(5)
  })

  test("uppercase exponent parses (1E3)", () => {
    expect(stringToNumber("1E3")).toBe(1000)
    expect(stringToNumber("1.5E-3")).toBe(0.0015)
    expect(stringToNumber("1E3", { metric: true })).toBe(1000)
    expect(stringToNumber("1E", { metric: true })).toBe(1e18) // exa, no digits follow
    expect(stringToNumber("1E3", { scientificString: "x" })).toBe(1)
    expect(stringToNumber("E", { radix: 16 })).toBe(14)
  })

  test("a sign before a prefix parses ('-$5')", () => {
    expect(stringToNumber("-$5", { prefix: "$" })).toBe(-5)
    expect(stringToNumber("$-5", { prefix: "$" })).toBe(-5)
    expect(stringToNumber("-$-5", { prefix: "$" })).toBe(5)
    expect(stringToNumber("+$5", { prefix: "$" })).toBe(5)
  })

  // Spec decision: parsing is lenient and biased towards accepting input

  test("a leading + parses with the default config", () => {
    expect(stringToNumber("+5")).toBe(5)
    expect(stringToNumber("+0.5")).toBe(0.5)
    expect(stringToNumber("+Infinity")).toBe(Infinity)
    expect(stringToNumber("+0xFF")).toBe(255)
    expect(stringToNumber("+1.5k", { metric: true })).toBe(1500)
    expect(stringToNumber("+5", { positive: "pos" })).toBe(5)
    expect(stringToNumber("pos5", { positive: "pos" })).toBe(5)
  })

  test("the Unicode minus sign (U+2212) is negative", () => {
    expect(stringToNumber("\u22125")).toBe(-5)
    expect(stringToNumber("\u22121.5k", { metric: true })).toBe(-1500)
  })

  test("signs combine arithmetically", () => {
    expect(stringToNumber("--5")).toBe(5)
    expect(stringToNumber("+-5")).toBe(-5)
    expect(stringToNumber("-+5")).toBe(-5)
    expect(stringToNumber("++5")).toBe(5)
  })

  test("+ is not taken as positive when it is the configured negative sign", () => {
    expect(stringToNumber("+5", { negative: "+" })).toBe(-5)
  })

  test("trailing text is ignored, and reported in remainder", () => {
    expect(stringToNumber("1.2.3")).toBe(1.2)
    expect(stringToNumber("5-")).toBe(5)
    expect(stringToNumber("1e")).toBe(1)
    expect(stringToNumber("Infinityx")).toBe(Infinity)
    expect(parseValue("1.2.3").remainder).toBe(".3")
  })

  // Spec decision: no-break spaces are default separators; a plain space is opt-in
  test("no-break spaces separate thousands, a plain space does not", () => {
    expect(stringToNumber("1\u00a0000")).toBe(1000)
    expect(stringToNumber("1\u202f234,5", { pointString: "," })).toBe(1234.5)
    expect(stringToNumber(new Intl.NumberFormat("fr-FR").format(1234567.5), { pointString: "," })).toBe(1234567.5)
    expect(stringToNumber("1 000")).toBe(1)
    expect(stringToNumber("1 000", { separators: " " })).toBe(1000)
    expect(parseValue("5\u00a0kg")).toMatchObject({ value: 5, unit: "kg" })
  })

  // Spec decision: one metric prefix; anything after it is the unit
  test("a repeated metric prefix is read once", () => {
    expect(parseValue("1kk", { metric: true })).toMatchObject({ value: 1000, metric: "k", unit: "k" })
  })

  // Spec decision: when the unit option names the unit, an exact unit is not a prefix
  test("an exact configured unit wins over a metric prefix", () => {
    const config = { metric: true, unit: "m" }
    expect(stringToNumber("5m", config)).toBe(5)
    expect(stringToNumber("5mm", config)).toBe(0.005)
    expect(stringToNumber("5km", config)).toBe(5000)
    expect(stringToNumber("5k", config)).toBe(5000)
    expect(stringToNumber("2g", { metric: true, unit: ["g", "m"] })).toBe(2)
    expect(stringToNumber("2kg", { metric: true, unit: ["g", "m"] })).toBe(2000)
    // Without a unit option nothing changes: "m" is milli
    expect(stringToNumber("5m", { metric: true })).toBe(0.005)
  })
})

describe("formatting", () => {
  test("NaN and infinities", () => {
    expect(numberToString(NaN)).toBe("NaN")
    expect(numberToString(Infinity)).toBe("Infinity")
    expect(numberToString(-Infinity)).toBe("-Infinity")
  })

  test("negative zero is plain zero unless signZero", () => {
    expect(numberToString(-0)).toBe("0")
    expect(numberToString(-0, { signZero: true })).toBe("-0")
  })

  test("numberFormat parts always join to numberToString", () => {
    const configs: NumerickConfig[] = [{}, { metric: true, unit: "g" }, { separator: ",", positive: "+" }, { fractions: true }]
    for (const config of configs) {
      for (const value of randomNumbers(50, -3, 9, 11)) {
        expect(numberFormat(value, config).join("")).toBe(numberToString(value, config))
      }
    }
  })

  test("formatting does not mutate the config object", () => {
    const config: NumerickConfig = { metric: true, separateDigits: [3, 2], fractionDenominators: [2, 4] }
    const snapshot = JSON.stringify(config)
    numberToString(123456.5, config)
    stringToNumber("1k", config)
    expect(JSON.stringify(config)).toBe(snapshot)
  })

  // Spec decision: without scientific: true, numbers are written in plain
  // digits however large or small, like Intl.NumberFormat
  test("very large numbers are written in plain digits", () => {
    expect(numberToString(1.5e300)).toBe("15" + "0".repeat(299))
    expect(numberToString(1.234e25)).toBe("12340000000000000000000000")
    expect(numberToString(Number.MAX_VALUE)).toBe(
      new Intl.NumberFormat("en-US", { useGrouping: false }).format(Number.MAX_VALUE)
    )
    expect(stringToNumber(numberToString(Number.MAX_VALUE))).toBe(Number.MAX_VALUE)
  })

  test("very small numbers round like any other", () => {
    expect(numberToString(0.00000123)).toBe("0")
    expect(numberToString(1.2345e-7)).toBe("0")
    expect(numberToString(1.2345e-7, { precision: 11 })).toBe("0.0000001235")
    expect(numberToString(5e-324, { precision: 0 })).toBe("0")
  })

  test("floating-point noise does not truncate the visible digit (0.7 * 3 is 2.1)", () => {
    // 0.7 * 3 === 2.0999999999999996
    expect(numberToString(0.7 * 3, { precision: 2 })).toBe("2.1")
  })

  describe("precision rounds like Intl.NumberFormat", () => {
    test("rounds the shortest decimal form, half away from zero", () => {
      expect(numberToString(12.3456, { precision: 4 })).toBe("12.346")
      expect(numberToString(2.675, { precision: 3 })).toBe("2.68") // toFixed gives 2.67
      expect(numberToString(1.005, { precision: 3 })).toBe("1.01") // toFixed gives 1.00
      expect(numberToString(1.45, { precision: 2 })).toBe("1.5")
      expect(numberToString(2.5, { precision: 0 })).toBe("3")
      expect(numberToString(-2.5, { precision: 0 })).toBe("-3")
      expect(numberToString(0.5, { precision: 0 })).toBe("1")
      expect(numberToString(0.4, { precision: 0 })).toBe("0")
    })

    test("matches Intl.NumberFormat across many values", () => {
      const random = mulberry32(42)
      for (let i = 0; i < 2000; i++) {
        const digits = Math.floor(random() * 6)
        const value = Math.round((random() - 0.5) * 2e6 * 10 ** digits * 10) / (10 ** digits * 10)
        const intl = new Intl.NumberFormat("en-US", {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
          useGrouping: false,
        }).format(value)
        expect(`${value}: ${numberToString(value, { precision: digits ? digits + 1 : 0 })}`).toBe(
          `${value}: ${digits ? intl : intl.replace(/^-0$/, "0")}`
        )
      }
    })

    test("carries into the whole part", () => {
      expect(numberToString(9.99995)).toBe("10")
      expect(numberToString(0.99999)).toBe("1")
      expect(numberToString(-9.99999, { precision: 3 })).toBe("-10.00")
      expect(numberToString(99.96, { separator: ",", precision: 2 })).toBe("100.0")
      expect(numberToString(999.96, { separator: ",", precision: 2 })).toBe("1,000.0")
    })

    test("adaptive precision drops trailing zeros left by rounding", () => {
      expect(numberToString(1.99999)).toBe("2")
      expect(numberToString(1.50001)).toBe("1.5")
    })

    test("a carry re-picks the metric prefix", () => {
      expect(numberToString(999999.99, { metric: true })).toBe("1M")
      expect(numberToString(999.99999, { metric: true })).toBe("1k")
      expect(numberToString(-999999.99, { metric: true })).toBe("-1M")
      expect(numberToString(999499, { metric: true })).toBe("999.499k")
    })

    test("a carry re-picks the scientific exponent", () => {
      expect(numberToString(999999.9, { scientific: true, scientificMax: 1000 })).toBe("1e+6")
      expect(numberToString(0.0000999999, { scientific: true })).toBe("1e-4")
      // A carry can also leave the scientific range
      expect(numberToString(0.000999999, { scientific: true })).toBe("0.001")
    })

    test("a carry with length stays within the length", () => {
      // 9.996 has room for 2 fractional digits in 4 characters; after the carry only 1
      expect(numberToString(9.996, { length: 4 })).toBe("10")
      expect(numberToString(9.996, { length: 4, padStart: true })).toBe("  10")
      expect(numberToString(9.9951, { length: 5 })).toBe("9.995")
    })

    test("rounds in other radixes", () => {
      expect(numberToString(0.5, { radix: 2, precision: 0 })).toBe("1")
      expect(numberToString(255.9, { radix: 16, precision: 0 })).toBe("100")
      expect(numberToString(0.5, { radix: 3, precision: 2 })).toBe("0.2") // 0.1111…₃ rounds up
      expect(numberToString(1 / 3, { radix: 3, precision: 2 })).toBe("0.1")
    })
  })

  test("invalid radix is handled like parsing does (NaN), not thrown", () => {
    expect(numberToString(5, { radix: 37 })).toBe("NaN")
    expect(numberToString(5, { radix: 1 })).toBe("NaN")
    expect(numberToString(5, { radix: 2.5 })).toBe("NaN")
    expect(numberToString(5, { radix: 37, nanString: "?" })).toBe("?")
    expect(numberToString(0.5, { radix: 37, fractions: true })).toBe("NaN")
  })

  test("a charset shorter than the radix formats as NaN", () => {
    expect(numberToString(5, { charset: "ab" })).toBe("NaN")
    expect(numberToString(5, { charset: "ab", radix: 2 })).toBe("bab")
  })

  test("scientificMin: numbers above it are not forced into scientific notation", () => {
    expect(numberToString(123, { scientific: true })).toBe("123")
  })

  test("scientific mantissa is normalised to [1, 10)", () => {
    expect(numberToString(0.0001, { scientific: true })).toBe("1e-4")
    expect(numberToString(0.00099, { scientific: true })).toBe("9.9e-4")
  })

  // Spec decision: precision is rounded down and floored at 0
  test("fractional precision rounds down; negative precision acts as 0", () => {
    expect(numberToString(1.23456, { precision: 3.9 })).toBe("1.23")
    expect(numberToString(1.23456, { precision: 1.5 })).toBe("1.2346") // adaptive, like 1
    expect(numberToString(1.5, { precision: -1 })).toBe("2")
    expect(numberToString(1.23456, { precisionMax: 3.5 })).toBe("1.23")
    expect(checkConfig({ precision: 2.5 })).toEqual([{ key: "precision", type: "warning", message: "Not an integer; rounded down" }])
  })
})

describe("normalization", () => {
  test("round-trips without deadzone", () => {
    const configs: NumerickConfig[] = [
      { min: -200, max: 200, expo: 1 },
      { min: 0, max: 100, expo: 0.5 },
      { min: 1, max: 1000, logarithmic: true },
      { min: 10, max: 0 },
    ]
    for (const config of configs) {
      const min = Math.min(config.min as number, config.max as number)
      const max = Math.max(config.min as number, config.max as number)
      for (let i = 0; i <= 50; i++) {
        const value = min + ((max - min) * i) / 50
        expect(normToNumber(numberToNorm(value, config), config)).toBeCloseTo(value, 6)
      }
    }
  })

  test("clamp keeps output within min and max", () => {
    expect(normToNumber(-1, { min: 0, max: 10, clamp: true })).toBe(0)
    expect(normToNumber(2, { min: 0, max: 10, clamp: true })).toBe(10)
    expect(numberToNorm(20, { min: 0, max: 10, clamp: true })).toBe(1)
  })

  test("numberToNorm inverts normToNumber when a deadzone is set", () => {
    const configs: NumerickConfig[] = [
      { min: 0, max: 10, origin: 5, deadzone: 1 },
      { min: 1000, max: 2000, origin: 1500, deadzone: 50, expo: 0.5 },
      { min: -100, max: 300, origin: 0, deadzone: 10, expo: -1 },
    ]
    for (const config of configs) {
      // The deadzone is a band of positions (norm values) that all give the
      // origin; every number in min…max is still reachable, so numbers
      // round-trip exactly
      const { min, max } = config as Required<NumerickConfig>
      for (let i = 0; i <= 40; i++) {
        const value = min + ((max - min) * i) / 40
        expect(normToNumber(numberToNorm(value, config), config)).toBeCloseTo(value, 6)
      }
    }
  })

  test("the deadzone collapses to the origin", () => {
    const config = { min: 0, max: 10, origin: 5, deadzone: 1 }
    expect(numberToNorm(5, config)).toBe(0.5)
    expect(normToNumber(0.5, config)).toBe(5)
    expect(normToNumber(0.55, config)).toBe(5)
    expect(numberToNorm(0, config)).toBe(0)
    expect(numberToNorm(10, config)).toBe(1)
  })

  test("numberToNorm stays within 0…1 for values within min…max", () => {
    const config = { min: 1000, max: 2000, origin: 1500, deadzone: 50, expo: 0.5 }
    for (const value of [1000, 1250, 1750, 2000]) {
      const norm = numberToNorm(value, config)
      expect(norm).toBeGreaterThanOrEqual(0)
      expect(norm).toBeLessThanOrEqual(1)
    }
  })

  test("min === max normalizes to 0", () => {
    expect(numberToNorm(5, { min: 5, max: 5 })).toBe(0)
    expect(numberToNorm(7, { min: 5, max: 5 })).toBe(0)
    expect(numberToNorm(5, { min: 5, max: 5, logarithmic: true, origin: 0 })).toBe(0)
    expect(normToNumber(numberToNorm(5, { min: 5, max: 5 }), { min: 5, max: 5 })).toBe(5)
  })

  test("normToNumber without a config uses the defaults", () => {
    expect(normToNumber(0.5)).toBe(0.5)
  })

  // Spec decision: impossible log ranges stay NaN (checkConfig errors)
  test("logarithmic with min <= origin is NaN", () => {
    expect(normToNumber(0.5, { min: 0, max: 100, logarithmic: true })).toBeNaN()
    expect(checkConfig({ min: 0, max: 100, logarithmic: true })).not.toEqual([])
  })

  // Spec decision: an origin outside min…max is used as given (checkConfig warns)
  test("an origin outside min…max is used as given", () => {
    const config = { min: 0, max: 10, origin: 20 }
    expect(normToNumber(0.5, config)).toBe(5)
    expect(checkConfig(config)).toEqual([{ key: "origin", type: "warning", message: "Outside min-max range" }])
    // The default origin below a positive range is normal (a logarithmic knob)
    expect(checkConfig({ min: 20, max: 20000, logarithmic: true })).toEqual([])
  })

  // Spec decision: a deadzone covering a whole side maps that side to the origin
  test("a deadzone wider than one side maps that side to the origin", () => {
    const config = { min: 0, max: 10, origin: 2, deadzone: 3 }
    expect(normToNumber(0, config)).toBe(2)
    expect(normToNumber(0.1, config)).toBe(2)
    expect(normToNumber(0.3, config)).toBe(2) // 3 is within the deadzone above the origin
    expect(normToNumber(1, config)).toBe(10)
    expect(numberToNorm(0, config)).toBe(0.2)
    expect(Number.isFinite(numberToNorm(1, config))).toBe(true)
    expect(checkConfig(config)).toEqual([{ key: "deadzone", type: "warning", message: "Covers a whole side of the range" }])
    // A side with no width is not a problem
    expect(checkConfig({ min: 0, max: 10, deadzone: 1 })).toEqual([])
  })
})

describe("fractions", () => {
  const f = { fractions: true }

  test("signs", () => {
    expect(stringToNumber("-1/2", f)).toBe(-0.5)
    expect(stringToNumber("-1 1/2", f)).toBe(-1.5)
    expect(numberToString(-1.5, f)).toBe("-1 1/2")
  })

  test("deeply chained separators do not overflow the stack", () => {
    for (const depth of [500, 1000, 5000, 10000]) {
      expect(() => stringToNumber("1/".repeat(depth) + "1", f)).not.toThrow()
    }
  })

  // Spec decision: division by zero follows JavaScript
  test("division by zero follows JavaScript", () => {
    expect(stringToNumber("1/0", f)).toBe(Infinity)
    expect(stringToNumber("-1/0", f)).toBe(-Infinity)
    expect(stringToNumber("1 1/0", f)).toBe(Infinity)
    expect(stringToNumber("0/0", f)).toBeNaN()
    expect(stringToNumber("0/0", { ...f, nanValue: 0 })).toBe(0)
  })

  // Spec decision: parsing stops at the first fraction, like other trailing text
  test("a run of separators stops at the first fraction", () => {
    expect(stringToNumber("1/2/3", f)).toBe(0.5)
    expect(parseValue("1/2/3", f).remainder).toBe("/3")
    expect(stringToNumber("1 1/2/3", f)).toBe(1.5)
    expect(stringToNumber("1/", f)).toBe(1)
    expect(stringToNumber("1/-2", f)).toBe(-0.5)
  })

  test("fraction parts still use radix prefixes and charsets", () => {
    expect(stringToNumber("0xf/0b11", f)).toBe(5)
    expect(stringToNumber("0b1010 0o1/0x8", f)).toBe(10.125)
    expect(stringToNumber("C/B", { ...f, charset: "ABC" })).toBe(2)
  })

  test("a multi-character separator", () => {
    const config = { fractions: true, fractionSeparator: "::" }
    expect(stringToNumber("1::2", config)).toBe(0.5)
    expect(stringToNumber("1 1::2", config)).toBe(1.5)
    expect(numberToString(1.5, config)).toBe("1 1::2")
  })

  // Spec decision: a signed numerator is lenient arithmetic
  test("a signed numerator in a mixed fraction adds", () => {
    expect(stringToNumber("1 -1/2", f)).toBe(0.5)
    expect(stringToNumber("1 +1/2", f)).toBe(1.5)
  })

  // Spec decision: fractionImproper is removed; fractionMixed alone decides
  test("fractionMixed alone chooses mixed or improper", () => {
    expect(numberToString(1.5, { fractions: true })).toBe("1 1/2")
    expect(numberToString(1.5, { fractions: true, fractionMixed: false })).toBe("3/2")
    expect(numberToString(-2.25, { fractions: true, fractionMixed: false })).toBe("-9/4")
    expect(checkConfig({ fractionImproper: true } as NumerickConfig)).toEqual([
      { key: "fractionImproper", type: "warning", message: "Unknown option" },
    ])
  })

  test("padStart and length apply to fractions", () => {
    expect(numberToString(0.5, { fractions: true, padStart: true, length: 6 })).toBe("   1/2")
    expect(numberToString(-0.5, { fractions: true, padStart: true, length: 6 })).toBe("  -1/2")
    expect(numberToString(0.5, { fractions: true, padStart: true, padZero: true, length: 5 })).toBe("001/2")
    expect(numberToString(1.5, { fractions: true, padStart: true, length: 8, unit: "in" })).toBe(" 1 1/2in")
  })

  // Spec decision: fractionTolerance is relative to the value
  test("values far from any allowed fraction are not rounded to one", () => {
    expect(numberToString(0.01, f)).toBe("0.01")
    expect(numberToString(1 / 3, f)).toBe("1/3")
    expect(numberToString(1000.333, f)).toBe("1000 1/3") // big values allow more absolute error
    expect(numberToString(0.34, f)).toBe("0.34") // nearest is 11/32, 1.1% off
    expect(numberToString(0.34, { ...f, fractionTolerance: 0.02 })).toBe("11/32")
  })

  // Spec decision: fractions take priority over metric prefixes
  test("fractions win over metric", () => {
    expect(numberToString(1500.5, { fractions: true, metric: true })).toBe("1500 1/2")
    expect(numberToString(1500.25, { fractions: true, metric: true })).toBe("1500 1/4")
    expect(numberToString(1500.123, { fractions: true, metric: true })).toBe("1500 1/8") // nearest 64th
  })

  // Spec decision: a whitespace separator is an error while mixed fractions are on
  test("checkConfig refuses a whitespace fractionSeparator with mixed fractions", () => {
    expect(checkConfig({ fractionSeparator: " " })).toEqual([
      { key: "fractionSeparator", type: "error", message: "Whitespace clashes with mixed fractions" },
    ])
    expect(checkConfig({ fractionSeparator: " ", fractionMixed: false })).toEqual([])
    expect(checkConfig({ fractionSeparator: "" })).toEqual([{ key: "fractionSeparator", type: "error", message: "Empty" }])
  })
})

describe("checkConfig", () => {
  test("accepts valid configs", () => {
    expect(checkConfig({})).toEqual([])
    expect(checkConfig({ radix: 2, charset: "😀😁", precision: 3, fractionDenominators: [2, 4] })).toEqual([])
    expect(checkConfig({ positive: "+" })).toEqual([])
  })

  test("catches the documented errors", () => {
    expect(checkConfig({ radix: 37 })).not.toEqual([])
    expect(checkConfig({ radix: 16, charset: "01" })).not.toEqual([])
    expect(checkConfig({ radix: 3, charset: "aab" })).not.toEqual([])
    expect(checkConfig({ logarithmic: true, min: 0, max: 10 })).not.toEqual([])
  })

  const shouldWarn: [string, NumerickConfig][] = [
    ["negative equals positive", { negative: "-", positive: "-" }],
    ["negative precision", { precision: -1 }],
    ["negative step", { step: -1 }],
    ["zero denominator", { fractionDenominators: [0] }],
    ["negative length", { length: -5 }],
    ["negative deadzone", { deadzone: -1 }],
    ["negative fractionTolerance", { fractionTolerance: -1 }],
    ["unknown key", { foo: 1 } as NumerickConfig],
    ["non-integer denominator", { fractionDenominators: [2.5] }],
    ["charset shorter than radix, counted by code point", { radix: 3, charset: "😀😁" }],
  ]
  for (const [name, config] of shouldWarn) {
    test(`reports: ${name}`, () => {
      expect(checkConfig(config)).not.toEqual([])
    })
  }
})

describe("shared state", () => {
  test("the exported default Config cannot be changed by callers", () => {
    expect(Object.isFrozen(Config)).toBe(true)
    expect(Object.isFrozen(Config.fractionDenominators)).toBe(true)
    expect(Object.isFrozen(Config.radixPrefix)).toBe(true)
    expect(() => {
      ;(Config as NumerickConfig).radix = 16
    }).toThrow(TypeError)
    expect(stringToNumber("10")).toBe(10)
  })

  test("parseValue reports what it did not consume", () => {
    expect(parseValue("5 kg extra")).toMatchObject({ value: 5, unit: "kg", remainder: " extra" })
  })
})
