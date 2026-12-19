import { Roman, numberToString, stringToNumber, parseValue, numberFormat, checkConfig, Config } from "../src"

const roman = { roman: true }

describe("roman", () => {
  describe("formatting", () => {
    test("standard numerals", () => {
      const cases: [number, string][] = [
        [1, "I"], [4, "IV"], [9, "IX"], [14, "XIV"], [40, "XL"], [90, "XC"],
        [400, "CD"], [900, "CM"], [1994, "MCMXCIV"], [2026, "MMXXVI"], [3999, "MMMCMXCIX"],
      ]
      for (const [value, expected] of cases) expect(numberToString(value, roman)).toBe(expected)
    })

    test("zero is N", () => {
      expect(numberToString(0, roman)).toBe("N")
      expect(numberToString(-0.2, roman)).toBe("N")
    })

    test("beyond the largest symbol, it repeats", () => {
      expect(numberToString(4000, roman)).toBe("MMMM")
      expect(numberToString(5555, roman)).toBe("MMMMMDLV")
    })

    test("non-integers round half away from zero", () => {
      expect(numberToString(2.5, roman)).toBe("III")
      expect(numberToString(2.49, roman)).toBe("II")
      expect(numberToString(-2.5, roman)).toBe("-III")
    })

    test("sign, prefix, unit and padding still apply", () => {
      expect(numberToString(-14, roman)).toBe("-XIV")
      expect(numberToString(12, { ...roman, prefix: "$" })).toBe("$XII")
      expect(numberToString(12, { ...roman, unit: "kg" })).toBe("XIIkg")
      expect(numberToString(12, { ...roman, padStart: true, length: 6 })).toBe("   XII")
      expect(numberFormat(-12, { ...roman, prefix: "$" })).toEqual(["", "-", "$", "", "XII", "", "", "", "", "", ""])
    })

    test("NaN and Infinity", () => {
      expect(numberToString(NaN, roman)).toBe("NaN")
      expect(numberToString(Infinity, roman)).toBe("Infinity")
      expect(numberToString(-Infinity, roman)).toBe("-Infinity")
    })

    test("radix, metric, scientific and precision are ignored", () => {
      expect(numberToString(1500, { ...roman, metric: true })).toBe("MD")
      expect(numberToString(255, { ...roman, radix: 16, radixPrefix: { "0x": 16 } })).toBe("CCLV")
      expect(numberToString(0.0001, { ...roman, scientific: true })).toBe("N")
      expect(numberToString(1e7, { ...roman, scientific: true, scientificMax: 1000 })).toBe("NaN")
    })

    test("too many repeats give nanString", () => {
      expect(numberToString(1e6, roman)).toBe("M".repeat(1000))
      expect(numberToString(1e6 + 1000, roman)).toBe("NaN")
      expect(numberToString(1e21, { ...roman, nanString: "?" })).toBe("?")
    })

    test("scales", () => {
      expect(numberToString(1994, { ...roman, romanScale: Roman.ScaleAdditive })).toBe("MDCCCCLXXXXIIII")
      expect(numberToString(1994, { ...roman, romanScale: Roman.ScaleLower })).toBe("mcmxciv")
      expect(numberToString(0, { ...roman, romanScale: Roman.ScaleLower })).toBe("n")
      expect(numberToString(5000, { ...roman, romanScale: Roman.ScaleVinculum })).toBe("V\u0305")
      expect(numberToString(3999999, { ...roman, romanScale: Roman.ScaleVinculum })).toBe(
        "M\u0305M\u0305M\u0305C\u0305M\u0305X\u0305C\u0305I\u0305X\u0305CMXCIX"
      )
    })

    test("a custom scale without 1 or 0 cannot write everything", () => {
      const scale = { X: 10, V: 5 }
      expect(numberToString(15, { ...roman, romanScale: scale })).toBe("XV")
      expect(numberToString(16, { ...roman, romanScale: scale })).toBe("NaN")
      expect(numberToString(0, { ...roman, romanScale: scale })).toBe("NaN")
    })

    test("fractions write Roman integers", () => {
      expect(numberToString(1.5, { ...roman, fractions: true })).toBe("I I/II")
      expect(numberToString(0.75, { ...roman, fractions: true })).toBe("III/IV")
      expect(numberToString(3, { ...roman, fractions: true })).toBe("III")
    })
  })

  describe("parsing", () => {
    test("NaN is not N (nulla) and round-trips", () => {
      expect(stringToNumber("NaN", roman)).toBeNaN()
      expect(stringToNumber(numberToString(NaN, roman), roman)).toBeNaN()
      expect(stringToNumber("NaN", { ...roman, nanValue: -1 })).toBe(-1)
      expect(stringToNumber("Nope", { ...roman, nanString: "Nope" })).toBeNaN()
      // N alone is still zero
      expect(stringToNumber("N", roman)).toBe(0)
    })

    test("standard, additive and lenient forms", () => {
      expect(stringToNumber("MCMXCIV", roman)).toBe(1994)
      expect(stringToNumber("IIII", roman)).toBe(4)
      expect(stringToNumber("MDCCCCLXXXXIIII", roman)).toBe(1994)
      expect(stringToNumber("MMMM", roman)).toBe(4000)
      expect(stringToNumber("N", roman)).toBe(0)
    })

    test("case is ignored", () => {
      expect(stringToNumber("mcmxciv", roman)).toBe(1994)
      expect(stringToNumber("McMxCiV", roman)).toBe(1994)
      expect(stringToNumber("XIV", { ...roman, romanScale: Roman.ScaleLower })).toBe(14)
    })

    test("Unicode numerals", () => {
      expect(stringToNumber("\u216b", roman)).toBe(12) // Ⅻ
      expect(stringToNumber("\u2177", roman)).toBe(8) // ⅷ
      expect(stringToNumber("\u216f\u216e", roman)).toBe(1500) // ⅯⅮ
    })

    test("vinculum", () => {
      const config = { ...roman, romanScale: Roman.ScaleVinculum }
      expect(stringToNumber("V\u0305", config)).toBe(5000)
      expect(stringToNumber("I\u0305V\u0305CCC", config)).toBe(4300)
    })

    test("digits are still read", () => {
      expect(stringToNumber("123", roman)).toBe(123)
      expect(stringToNumber("-1.5", roman)).toBe(-1.5)
      expect(stringToNumber("0xff", roman)).toBe(255)
      expect(parseValue("123", roman)).toMatchObject({ value: 123, roman: "" })
    })

    test("systems are not mixed", () => {
      expect(parseValue("1X", roman)).toMatchObject({ value: 1, unit: "X" })
      expect(parseValue("X1", roman)).toMatchObject({ value: 10 })
    })

    test("sign, prefix, unit and remainder", () => {
      expect(stringToNumber("-XIV", roman)).toBe(-14)
      expect(stringToNumber("+XIV", roman)).toBe(14)
      expect(stringToNumber("$XII", { ...roman, prefix: "$" })).toBe(12)
      expect(parseValue("XII kg", roman)).toMatchObject({ value: 12, unit: "kg", roman: "XII", remainder: "" })
      expect(parseValue("XII kg", { ...roman, unit: "kg" })).toMatchObject({ value: 12, unit: "kg" })
      expect(parseValue("XII, then", { ...roman, unit: "kg" })).toMatchObject({ value: 12, remainder: ", then" })
    })

    test("metric prefixes are off", () => {
      expect(stringToNumber("5m", { ...roman, metric: true })).toBe(5)
      expect(stringToNumber("M", { ...roman, metric: true })).toBe(1000)
    })

    test("Infinity is not read as I", () => {
      expect(stringToNumber("Infinity", roman)).toBe(Infinity)
    })

    test("fractions parse Roman parts", () => {
      expect(stringToNumber("I/II", { ...roman, fractions: true })).toBe(0.5)
      expect(stringToNumber("I I/II", { ...roman, fractions: true })).toBe(1.5)
    })

    test("without the option nothing changes", () => {
      expect(stringToNumber("XII")).toBeNaN()
      expect(parseValue("12")).not.toHaveProperty("roman")
    })
  })

  test("round-trips 0 to 3999 with each scale", () => {
    for (const romanScale of [Roman.ScaleStandard, Roman.ScaleAdditive, Roman.ScaleLower, Roman.ScaleVinculum]) {
      const config = { roman: true, romanScale }
      for (let n = 0; n <= 3999; n++) expect(stringToNumber(numberToString(n, config), config)).toBe(n)
    }
  })

  test("round-trips larger vinculum numbers", () => {
    const config = { roman: true, romanScale: Roman.ScaleVinculum }
    for (const n of [4000, 9999, 123456, 3999999]) expect(stringToNumber(numberToString(n, config), config)).toBe(n)
  })

  test("defaults and freezing", () => {
    expect(Config.roman).toBe(false)
    expect(Config.romanScale).toBe(Roman.ScaleStandard)
    for (const scale of Object.values(Roman)) expect(Object.isFrozen(scale)).toBe(true)
  })

  test("checkConfig", () => {
    expect(checkConfig({ roman: true })).toEqual([])
    expect(checkConfig({ roman: true, metric: true })).toEqual([{ key: "metric", type: "warning", message: "Ignored with roman" }])
    expect(checkConfig({ roman: true, radix: 16 })).toEqual([{ key: "radix", type: "warning", message: "Ignored with roman" }])
    expect(checkConfig({ roman: true, romanScale: {} })).toEqual([{ key: "romanScale", type: "error", message: "Empty" }])
    expect(checkConfig({ roman: true, romanScale: { X: 10, V: -5 } })).toEqual([
      { key: "romanScale", type: "error", message: "Value for V must be a number >= 0" },
      { key: "romanScale", type: "warning", message: "No value for 1; some numbers cannot be written" },
    ])
  })
})
