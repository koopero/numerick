// Whatever they are given, the public functions never throw or hang, and
// always return the type they promise. Regression tests for crashes found by
// fuzzing, then a seeded fuzz run over random inputs and configs.
import {
  numberToString,
  stringToNumber,
  numberFormat,
  parseValue,
  normToNumber,
  numberToNorm,
  numberToNumber,
  normToString,
  stringToNorm,
  checkConfig,
  Metric,
  Roman,
  Config,
  NumerickConfig,
} from "../src"

// Tests pass deliberately wrong types, as plain JavaScript callers might
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const any = (value: unknown) => value as any

describe("regressions found by fuzzing", () => {
  test("an unreachable padding target does not run out of memory", () => {
    expect(numberToString(0.3, { precision: Infinity })).toBe("0.3")
    expect(numberToString(1 / 3, { precision: Infinity })).toBe("0.3333333333333333")
    expect(numberToString(5, { padStart: true, length: Infinity })).toBe("5")
    expect(numberToString(1.5, { padZero: true, precisionMax: Infinity })).toBe("1.5")
    expect(numberToString(5000, { metric: true, metricPad: Infinity })).toBe("5k")
    expect(numberToString(1.5, { precision: 4, zeroString: "" })).toBe("1.5")
    expect(numberToString(1.5, { padZero: true, zeroString: "" })).toBe("1.5")
    expect(numberToString(1.5, { precision: NaN })).toBe("1.5")
  })

  test("Infinity precision writes every digit", () => {
    expect(numberToString(5e-324, { precision: Infinity })).toBe("0." + "0".repeat(323) + "5")
  })

  test("a non-string sign does not loop forever", () => {
    expect(stringToNumber("5", any({ negative: 5 }))).toBe(5)
    expect(stringToNumber("55", any({ positive: 5 }))).toBe(55)
  })

  test("a unit array may hold regular expressions", () => {
    expect(parseValue("5z", { unit: ["k", /z/] })).toMatchObject({ value: 5, unit: "z" })
    expect(parseValue("5k", { unit: ["k", /z/] })).toMatchObject({ value: 5, unit: "k" })
  })

  test("a unit array formats as its first string", () => {
    expect(numberToString(5, { unit: ["g", "m"] })).toBe("5g")
    expect(numberToString(5, { unit: [/z/, "m"] })).toBe("5m")
    expect(numberToString(5, { unit: [/z/] })).toBe("5")
  })

  test("an alternation in a unit regex stays together", () => {
    expect(parseValue("5km", { metric: true, unit: /g|m/ })).toMatchObject({ value: 5000, metric: "k", unit: "m" })
  })

  test("padString may hold characters special in a character class", () => {
    expect(stringToNumber("995", { padString: "9-0" })).toBe(5)
    expect(parseValue("5kg", { padString: "a-z" })).toMatchObject({ value: 5, unit: "kg" })
    expect(stringToNumber("^^5", { padString: "^" })).toBe(5)
    expect(stringToNumber("]5", { padString: "]" })).toBe(5)
    expect(stringToNumber("\\5", { padString: "\\" })).toBe(5)
  })

  test("named groups in user regexes do not clash with ours", () => {
    expect(stringToNumber("5kg", { unit: /(?<whole>kg)/ })).toBe(5)
    expect(stringToNumber("5kg", { unit: /(?<unit>kg)/ })).toBe(5)
    expect(stringToNumber("5kgkg", { unit: /(?<u>kg)\k<u>/ })).toBe(5)
    expect(stringToNumber("3V3", { pointUnit: /(?<point>V)/ })).toBe(3.3)
    expect(stringToNumber("1x000", { separators: /(?<whole>x)/ })).toBe(1000)
  })

  test("a RegExp prefix only matches at the start, and keeps no state", () => {
    expect(parseValue("5$", { prefix: /\$/ })).toMatchObject({ value: 5, prefix: "" })
    const prefix = /\$/g
    expect(stringToNumber("$5", { prefix })).toBe(5)
    expect(stringToNumber("$5", { prefix })).toBe(5)
    expect(stringToNumber("$5", { prefix: /\$/y })).toBe(5)
  })

  test("separators alone are not a number", () => {
    expect(stringToNumber(",")).toBeNaN()
    expect(stringToNumber(",,")).toBeNaN()
    expect(stringToNumber("_")).toBeNaN()
    expect(parseValue(", then")).toMatchObject({ remainder: ", then" })
    expect(stringToNumber(",5")).toBe(5)
    expect(stringToNumber("1,")).toBe(1)
  })

  test("a null or missing config means the defaults", () => {
    expect(numberToString(5, any(null))).toBe("5")
    expect(stringToNumber("5", any(null))).toBe(5)
    expect(normToNumber(0.5, any(null))).toBe(0.5)
    expect(numberToNorm(0.5, any(null))).toBe(0.5)
    expect(numberToNumber(0.5, any(null))).toBe(0.5)
    expect(normToString(0.5, any(null))).toBe("0.5")
    expect(stringToNorm("0.5", any(null))).toBe(0.5)
    expect(checkConfig(any(null))).toEqual([])
    expect(checkConfig(any(undefined))).toEqual([])
    expect(numberToString(5, any(7))).toBe("5")
  })

  test("checkConfig rejects a config that is not an object", () => {
    expect(checkConfig(any(5))).toEqual([{ key: "", type: "error", message: "Config must be an object" }])
    expect(checkConfig(any([]))).toEqual([{ key: "", type: "error", message: "Config must be an object" }])
  })

  test("options of the wrong type are ignored, and checkConfig reports them", () => {
    const config = any({ pointString: 5, padString: 5, fractionSeparator: 5, metricScale: null, fractionDenominators: "23" })
    expect(stringToNumber("1.5", config)).toBe(1.5)
    expect(stringToNumber("5k", { ...config, metric: true })).toBe(5000)
    expect(stringToNumber("1/2", { ...config, fractions: true })).toBe(0.5)
    expect(numberToString(0.5, { ...config, fractions: true })).toBe("1/2")
    expect(numberToString(10, any({ roman: true, romanScale: null }))).toBe("X")
    expect(stringToNumber("X", any({ roman: true, romanScale: null }))).toBe(10)
    expect(checkConfig(config)).toEqual(
      ["pointString", "padString", "fractionSeparator", "metricScale", "fractionDenominators"].map((key) => ({
        key,
        type: "error",
        message: "Wrong type; ignored",
      }))
    )
  })

  test("inputs of any type convert or give NaN", () => {
    expect(numberToString(any(5n))).toBe("5")
    expect(numberToString(any("5"))).toBe("5")
    expect(numberToString(any(new Number(5)))).toBe("5")
    expect(numberToString(any(Symbol("x")))).toBe("NaN")
    expect(numberToString(any({}))).toBe("NaN")
    expect(numberToString(any({ valueOf: () => { throw new Error() } }))).toBe("NaN")
    expect(normToNumber(any(1n))).toBe(1)
    expect(stringToNumber(any(5n))).toBe(5)
    expect(stringToNumber(any(new String("5")))).toBe(5)
    expect(stringToNumber(any(Symbol("x")))).toBeNaN()
    expect(stringToNumber(any({}))).toBeNaN()
  })

  test("the frozen defaults can be passed as a config", () => {
    expect(numberToString(5, Config)).toBe("5")
    expect(stringToNumber("5", Config)).toBe(5)
  })

  test("long inputs parse quickly", () => {
    const start = Date.now()
    expect(stringToNumber("1".repeat(1e5))).toBe(Infinity)
    expect(stringToNumber("1,".repeat(5e4))).toBe(Infinity)
    expect(stringToNumber("1" + "a-".repeat(5e4))).toBe(1)
    expect(stringToNumber("1/".repeat(5e4), { fractions: true })).toBe(1)
    expect(stringToNumber("1" + " 1".repeat(3e4) + "/", { fractions: true })).toBe(1)
    expect(stringToNumber("M".repeat(1e5), { roman: true })).toBe(1e8)
    expect(stringToNumber("-".repeat(1e5) + "5")).toBe(5)
    expect(stringToNumber("1e" + "9".repeat(1e5))).toBe(Infinity)
    expect(Date.now() - start).toBeLessThan(2000)
  })
})

describe("fuzzing", () => {
  // A small seeded generator, so failures reproduce
  let seed = 1
  const random = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed / 2147483648
  }
  const pick = <T,>(items: T[]): T => items[Math.floor(random() * items.length)]

  const numbers: unknown[] = [
    0, -0, 1, -1, 0.5, 2.5, -2.5, 9.995, 0.1 + 0.2, 1e-7, 123456789, 1e21, -1e21, 1e300, 5e-324,
    Number.MAX_VALUE, -Number.MAX_VALUE, Number.MAX_SAFE_INTEGER, NaN, Infinity, -Infinity,
    999.9999, 3999, 4000, 1 / 3, null, undefined, "12", 7n, {}, true,
  ]
  const numberish = [undefined, 0, 1, 2, -1, 0.5, 1.5, 3, 10, 16, 36, 37, NaN, Infinity, -Infinity]
  const strings = [undefined, "", " ", "-", "+", ".", ",", "/", "e", "k", "x", "0", "$", "\u2212", "😀", "(", "\\", "N", "9-0"]
  const garbage = [null, 5, "5", true, {}, [], [null], /x/, NaN, 5n, /(?<whole>x)/, "^-]"]
  const pool: { [key: string]: unknown[] } = {
    radix: [2, 3, 8, 10, 16, 36, 1, 0, 37, 1.5, NaN],
    precision: numberish, precisionMax: numberish, length: [0, 1, 5, 12, 40, -3, 1.5, NaN, Infinity],
    padStart: [true, false], padZero: [true, false], padString: strings, zeroString: strings,
    signZero: [true, false], nanString: strings, infinityString: ["Infinity", "", "I", "∞"],
    negative: strings, positive: strings, pointString: strings, separator: strings,
    separators: [true, false, "", ",", " ", ".", "_.", /[,_]/, [",", /x/], ["", "."]],
    separateDigits: [0, 1, 3, -1, [], [3, 2]],
    scientific: [true, false], scientificString: strings, scientificMin: numberish, scientificMax: numberish,
    metric: [true, false], metricFudge: numberish, metricMin: numberish, metricMax: numberish, metricPad: [0, 2, Infinity],
    metricScale: [Metric.ScaleBinary, Metric.ScaleParse, {}, { k: 1000, "": 1 }, { x: 0 }, { y: -1 }],
    unit: ["", "kg", "m", ["g", "m"], /[a-z]+/, true, false, "%", "e", ".", ["k", /z/], /(?<unit>a)/],
    pointUnit: [true, false, "k", /[a-z]/],
    prefix: ["", "$", ["$", "€"], /[$€]/g, "0x", "-", []],
    radixPrefix: [false, { "0x": 16 }, { "": 2 }, { "#": 99 }],
    charset: ["0123456789abcdef", "😀😁😂", ["zero", "one", "two"], "ab", "0.1", ""],
    fractions: [true, false], fractionDenominators: [[], [2, 3], [0], [-2], [1e308], [0.5]],
    fractionTolerance: [0, 0.5, 2, -1, Infinity, NaN], fractionMixed: [true, false],
    fractionSeparator: ["/", ":", "", " ", "//", "."],
    roman: [true, false], romanScale: [Roman.ScaleVinculum, Roman.ScaleLower, {}, { X: 10 }, { "": 1 }, { H: 0.5, I: 1 }],
    min: numberish, max: numberish, origin: numberish, step: numberish, quant: numberish, clamp: [true, false],
    expo: [0, 1, -1, 2, 100, NaN], deadzone: numberish, logarithmic: [true, false], bias: numberish, nanValue: [0, NaN],
  }
  for (const key in pool) pool[key] = [...pool[key], ...garbage]
  const keys = Object.keys(pool)

  const randomConfig = (): NumerickConfig => {
    if (random() < 0.02) return any(pick([null, undefined, 5, "x", []]))
    const config: { [key: string]: unknown } = {}
    const count = Math.floor(random() * 6)
    for (let i = 0; i < count; i++) {
      const key = pick(keys)
      const value = pick(pool[key])
      if (value !== undefined) config[key] = value
    }
    return config
  }

  const alphabet = ["0", "1", "5", "9", "a", "f", "x", "I", "V", "M", "m", "k", "e", "E", ".", ",", "/", " ", "-", "+",
    "_", "$", "😀", "\u2212", "Infinity", "NaN", "0x", "kg", "\u00a0", "(", "\\", "\u0305", "Ⅻ"]
  const randomString = () => {
    let str = ""
    const length = Math.floor(random() * 12)
    for (let i = 0; i < length; i++) str += pick(alphabet)
    return str
  }

  test("10,000 random calls never throw and return the promised types", () => {
    seed = 1
    for (let i = 0; i < 1000; i++) {
      const config = randomConfig()
      const value = any(pick(numbers))
      const string = random() < 0.5 ? randomString() : numberToString(any(pick(numbers)))
      const context = JSON.stringify({ i, value: String(value), string, config }, (k, v) =>
        typeof v === "bigint" || v instanceof RegExp || (typeof v === "number" && !isFinite(v)) ? String(v) : v
      )
      try {
        const formatted = numberToString(value, config)
        expect(typeof formatted).toBe("string")
        const parts = numberFormat(value, config)
        expect(parts).toHaveLength(11)
        expect(parts.join("")).toBe(formatted)
        expect(typeof stringToNumber(string, config)).toBe("number")
        expect(typeof parseValue(string, config).value).toBe("number")
        expect(typeof normToNumber(any(pick([0, 0.5, 1, -1, 2, NaN])), config)).toBe("number")
        expect(typeof numberToNorm(value, config)).toBe("number")
        expect(typeof numberToNumber(value, config)).toBe("number")
        expect(typeof normToString(random(), config)).toBe("string")
        expect(typeof stringToNorm(string, config)).toBe("number")
        expect(Array.isArray(checkConfig(config))).toBe(true)
      } catch (error) {
        throw new Error(`${(error as Error).message}\n${context}`)
      }
    }
  })
})
