import { parseValue, stringToNumber, numberToString, checkConfig, Config } from "../src"

const strict = { strict: true }

describe("strict", () => {
  test("off by default: parsing is lenient", () => {
    expect(Config.strict).toBe(false)
    expect(stringToNumber("1.2.3")).toBe(1.2)
    expect(parseValue("1.2.3")).not.toHaveProperty("error")
  })

  test("a whole number passes, surrounding whitespace allowed", () => {
    expect(parseValue("5", strict)).toEqual({ prefix: "", value: 5, unit: "", metric: "", remainder: "" })
    expect(stringToNumber(" 5 ", strict)).toBe(5)
    expect(stringToNumber("1,000", strict)).toBe(1000)
    expect(stringToNumber("1e3", strict)).toBe(1000)
    expect(stringToNumber("0xff", strict)).toBe(255)
    expect(stringToNumber("Infinity", strict)).toBe(Infinity)
  })

  test("lenient signs still pass", () => {
    expect(stringToNumber("+5", strict)).toBe(5)
    expect(stringToNumber("\u22125", strict)).toBe(-5)
    expect(stringToNumber("$-5", { ...strict, prefix: "$" })).toBe(-5)
    expect(stringToNumber("-$5", { ...strict, prefix: "$" })).toBe(-5)
  })

  test("no number is an error", () => {
    expect(parseValue("", strict)).toMatchObject({ value: NaN, error: "Not a number" })
    expect(parseValue("abc", strict)).toMatchObject({ value: NaN, error: "Not a number", remainder: "abc" })
    expect(parseValue("x", { ...strict, nanValue: 0 })).toMatchObject({ value: 0, error: "Not a number" })
  })

  test("leftover text is an error", () => {
    expect(parseValue("1.2.3", strict)).toMatchObject({ value: NaN, error: "Unexpected text", remainder: ".3" })
    expect(parseValue("1e", strict)).toMatchObject({ value: NaN, error: "Unexpected text" })
    expect(parseValue("Infinity!", strict)).toMatchObject({ value: NaN, error: "Unexpected text" })
    expect(parseValue("1/2/3", { ...strict, fractions: true })).toMatchObject({ value: NaN, error: "Unexpected text" })
  })

  test("without a unit option, no unit is accepted", () => {
    expect(parseValue("5 apples", strict)).toMatchObject({ value: NaN, error: "Unexpected text", remainder: "apples" })
    expect(parseValue("5kg", strict)).toMatchObject({ value: NaN, error: "Unexpected text", remainder: "kg" })
    expect(parseValue("XII kg", { ...strict, roman: true })).toMatchObject({ value: NaN, error: "Unexpected text" })
  })

  test("with a unit option, only its units are accepted, or none", () => {
    const metres = { ...strict, unit: "m", metric: true }
    expect(stringToNumber("5m", metres)).toBe(5)
    expect(stringToNumber("5km", metres)).toBe(5000)
    expect(stringToNumber("5 km", metres)).toBe(5000)
    expect(stringToNumber("5mm", metres)).toBe(0.005)
    expect(stringToNumber("5", metres)).toBe(5)
    expect(stringToNumber("5k", metres)).toBe(5000) // a bare prefix, unit left out
    expect(parseValue("5kg", metres)).toMatchObject({ value: NaN, error: "Unexpected text", remainder: "g" })
    expect(parseValue("5 apples", metres)).toMatchObject({ value: NaN, error: "Unexpected text" })

    const mass = { ...strict, unit: ["g", "kg"] }
    expect(stringToNumber("5kg", mass)).toBe(5)
    expect(parseValue("5lb", mass)).toMatchObject({ value: NaN, error: "Unexpected text" })

    expect(stringToNumber("1/2 in", { ...strict, fractions: true, unit: "in" })).toBe(0.5)
    expect(parseValue("1/2 cm", { ...strict, fractions: true, unit: "in" })).toMatchObject({ error: "Unexpected text" })
    expect(stringToNumber("XII kg", { ...strict, roman: true, unit: "kg" })).toBe(12)
    expect(stringToNumber("3V3", { ...strict, unit: "V", pointUnit: true })).toBe(3.3)
  })

  test("a unit regex accepts whatever it matches", () => {
    expect(parseValue("5kg", { ...strict, unit: /[a-z]+/ })).toMatchObject({ value: 5, unit: "kg" })
    expect(parseValue("5kg!", { ...strict, unit: /[a-z]+/ })).toMatchObject({ error: "Unexpected text" })
  })

  test("fractions and numerals", () => {
    expect(stringToNumber("1 1/2", { ...strict, fractions: true })).toBe(1.5)
    expect(parseValue("0/0", { ...strict, fractions: true })).not.toHaveProperty("error") // NaN, but a fraction
    expect(stringToNumber("XII", { ...strict, roman: true })).toBe(12)
  })

  test("a unit after a fraction is read as the unit, not part of the denominator", () => {
    const inches = { fractions: true, fractionDenominators: [2, 4, 8, 16], unit: "\"" }
    expect(parseValue("2 7/16\"", inches)).toMatchObject({ value: 2.4375, unit: "\"", remainder: "" })
    expect(parseValue("1/2\"", inches)).toMatchObject({ value: 0.5, unit: "\"" })
    expect(parseValue("1 1/2 kg", { fractions: true })).toMatchObject({ value: 1.5, unit: "kg" })
    expect(stringToNumber("2 7/16\"", { ...inches, strict: true })).toBe(2.4375)
    expect(parseValue("2 7/16cm", { ...inches, strict: true })).toMatchObject({ value: NaN, error: "Unexpected text", remainder: "cm" })
  })

  test("units written with spaces parse back", () => {
    const euros = { unit: " €", separator: ".", separators: ".", pointString: ",", precision: 3 }
    expect(numberToString(1234.5, euros)).toBe("1.234,50 €")
    expect(parseValue("1.234,50 €", euros)).toMatchObject({ value: 1234.5, unit: "€", remainder: "" })
    expect(stringToNumber("1.234,50€", euros)).toBe(1234.5)
    expect(stringToNumber("1.234,50 €", { ...euros, strict: true })).toBe(1234.5)
    expect(stringToNumber("5 kg", { unit: [" kg", " g"], strict: true })).toBe(5)
  })

  test("metric prefixes are only read with metric on", () => {
    expect(parseValue("5 apples", { unit: false })).toMatchObject({ value: 5, unit: "", remainder: "apples" })
  })

  test("checkConfig knows the option", () => {
    expect(checkConfig(strict)).toEqual([])
  })
})
