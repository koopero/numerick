import { describe, expect, test } from "@jest/globals"
import { stringToNumber, numberToString, parseValue, numberFormat } from "../src/index"
import { quantizeToFraction, formatFraction, parseFraction, fractionToNumber } from "../src/fraction"

describe("Fraction Utilities", () => {
  describe("parseFraction", () => {
    test("parses simple fractions", () => {
      const config = { fractions: true }
      
      expect(parseFraction("1/2", config)).toEqual({ whole: 0, numerator: 1, denominator: 2 })
      expect(parseFraction("3/4", config)).toEqual({ whole: 0, numerator: 3, denominator: 4 })
      expect(parseFraction("1/8", config)).toEqual({ whole: 0, numerator: 1, denominator: 8 })
    })

    test("parses mixed fractions", () => {
      const config = { fractions: true, fractionMixed: true }
      
      expect(parseFraction("1 1/2", config)).toEqual({ whole: 1, numerator: 1, denominator: 2 })
      expect(parseFraction("2 3/4", config)).toEqual({ whole: 2, numerator: 3, denominator: 4 })
      expect(parseFraction("10 1/8", config)).toEqual({ whole: 10, numerator: 1, denominator: 8 })
    })

    test("handles negative fractions", () => {
      const config = { fractions: true }
      
      expect(parseFraction("-1/2", config)).toEqual({ whole: 0, numerator: -1, denominator: 2 })
      expect(parseFraction("-3/4", config)).toEqual({ whole: 0, numerator: -3, denominator: 4 })
    })

    test("handles invalid input", () => {
      const config = { fractions: true }
      
      // A zero denominator is still a fraction; its value follows JS division
      expect(parseFraction("1/0", config)).toEqual({ whole: 0, numerator: 1, denominator: 0 })
      expect(parseFraction("abc", config)).toBeNull()
      expect(parseFraction("1.5", config)).toBeNull()
    })
  })

  describe("fractionToNumber", () => {
    test("converts fractions to decimals", () => {
      expect(fractionToNumber({ whole: 0, numerator: 1, denominator: 2 })).toBe(0.5)
      expect(fractionToNumber({ whole: 0, numerator: 3, denominator: 4 })).toBe(0.75)
      expect(fractionToNumber({ whole: 0, numerator: 1, denominator: 8 })).toBe(0.125)
    })

    test("converts mixed fractions to decimals", () => {
      expect(fractionToNumber({ whole: 1, numerator: 1, denominator: 2 })).toBe(1.5)
      expect(fractionToNumber({ whole: 2, numerator: 3, denominator: 4 })).toBe(2.75)
      expect(fractionToNumber({ whole: 10, numerator: 1, denominator: 8 })).toBe(10.125)
    })

    test("handles negative fractions", () => {
      expect(fractionToNumber({ whole: 0, numerator: -1, denominator: 2 })).toBe(-0.5)
      expect(fractionToNumber({ whole: -1, numerator: 1, denominator: 2 })).toBe(-0.5)
    })
  })

  describe("quantizeToFraction", () => {
    test("quantizes decimals to fractions", () => {
      const config = { 
        fractions: true, 
        fractionDenominators: [2, 4, 8, 16], 
        fractionTolerance: 0.01 
      }
      
      expect(quantizeToFraction(0.5, config)).toEqual({ whole: 0, numerator: 1, denominator: 2 })
      expect(quantizeToFraction(0.75, config)).toEqual({ whole: 0, numerator: 3, denominator: 4 })
      expect(quantizeToFraction(0.125, config)).toEqual({ whole: 0, numerator: 1, denominator: 8 })
    })

    test("finds best approximation", () => {
      const config = { 
        fractions: true, 
        fractionDenominators: [2, 3, 4, 5, 8], 
        fractionTolerance: 0.01 
      }
      
      expect(quantizeToFraction(0.33333, config)).toEqual({ whole: 0, numerator: 1, denominator: 3 })
      expect(quantizeToFraction(0.2, config)).toEqual({ whole: 0, numerator: 1, denominator: 5 })
    })

    test("handles mixed fractions", () => {
      const config = { 
        fractions: true, 
        fractionDenominators: [2, 4, 8], 
        fractionTolerance: 0.01,
        fractionMixed: true 
      }
      
      expect(quantizeToFraction(1.5, config)).toEqual({ whole: 1, numerator: 1, denominator: 2 })
      expect(quantizeToFraction(2.75, config)).toEqual({ whole: 2, numerator: 3, denominator: 4 })
    })

    test("returns null for values outside tolerance", () => {
      const config = { 
        fractions: true, 
        fractionDenominators: [2, 4, 8], 
        fractionTolerance: 0.001 
      }
      
      expect(quantizeToFraction(0.33333, config)).toBeNull()
    })
  })

  describe("formatFraction", () => {
    test("formats simple fractions", () => {
      const config = { fractions: true }
      
      expect(formatFraction({ whole: 0, numerator: 1, denominator: 2 }, config)).toBe("1/2")
      expect(formatFraction({ whole: 0, numerator: 3, denominator: 4 }, config)).toBe("3/4")
    })

    test("formats mixed fractions", () => {
      const config = { fractions: true, fractionMixed: true }
      
      expect(formatFraction({ whole: 1, numerator: 1, denominator: 2 }, config)).toBe("1 1/2")
      expect(formatFraction({ whole: 2, numerator: 3, denominator: 4 }, config)).toBe("2 3/4")
    })

    test("formats whole numbers", () => {
      const config = { fractions: true }
      
      expect(formatFraction({ whole: 3, numerator: 0, denominator: 1 }, config)).toBe("3")
      expect(formatFraction({ whole: 0, numerator: 4, denominator: 1 }, config)).toBe("4")
    })

    test("uses custom separator", () => {
      const config = { fractions: true, fractionSeparator: ":" }
      
      expect(formatFraction({ whole: 0, numerator: 1, denominator: 2 }, config)).toBe("1:2")
      expect(formatFraction({ whole: 0, numerator: 3, denominator: 4 }, config)).toBe("3:4")
    })
  })
})

describe("Fraction Integration", () => {
  describe("stringToNumber", () => {
    test("parses simple fractions", () => {
      const config = { fractions: true }
      
      expect(stringToNumber("1/2", config)).toBe(0.5)
      expect(stringToNumber("3/4", config)).toBe(0.75)
      expect(stringToNumber("1/8", config)).toBe(0.125)
    })

    test("parses mixed fractions", () => {
      const config = { fractions: true, fractionMixed: true }
      
      expect(stringToNumber("1 1/2", config)).toBe(1.5)
      expect(stringToNumber("2 3/4", config)).toBe(2.75)
    })

    test("handles negative fractions", () => {
      const config = { fractions: true }
      
      expect(stringToNumber("-1/2", config)).toBe(-0.5)
      expect(stringToNumber("-3/4", config)).toBe(-0.75)
    })

    test("falls back to decimal parsing when fractions disabled", () => {
      const config = { fractions: false }
      
      expect(stringToNumber("1/2", config)).toBeNaN()
      expect(stringToNumber("0.5", config)).toBe(0.5)
    })

    test("enables delicious numerical mischief with hex fractions", () => {
      const config = { fractions: true, radix: 16 }
      
      // Should parse fractions in hex mode for maximum mischief
      expect(stringToNumber("1/2", config)).toBe(0.5)
      expect(stringToNumber("a", config)).toBe(10)
      
      // Should format fractions in hex mode
      expect(numberToString(0.5, config)).toBe("1/2")
      expect(numberToString(10, config)).toBe("a")
    })

    test("enables even more mischief with binary fractions", () => {
      const config = { fractions: true, radix: 2 }
      
      // Binary fractions are delightfully chaotic - use valid binary digits
      expect(stringToNumber("1/10", config)).toBe(0.5) // binary 1/10 = 1/2 = 0.5
      expect(stringToNumber("1", config)).toBe(1)
      
      // Should format fractions in binary mode
      expect(numberToString(0.5, config)).toBe("1/10") // 1/2 written in binary
      expect(numberToString(1, config)).toBe("1")
    })

    test("formats fraction parts in radix and charset so they round-trip", () => {
      expect(numberToString(1.75, { fractions: true, radix: 2 })).toBe("1 11/100")
      expect(numberToString(10.5, { fractions: true, radix: 16 })).toBe("a 1/2")
      expect(numberToString(0.5, { fractions: true, radix: 2, charset: "XY" })).toBe("Y/YX")
      expect(numberToString(2.5, { fractions: true, radix: 2, fractionMixed: false })).toBe("101/10")

      for (const config of [
        { fractions: true, radix: 2 },
        { fractions: true, radix: 16 },
        { fractions: true, radix: 3, charset: "ABC" },
      ]) {
        for (const value of [0.5, 1.75, 2 / 3, 10.25]) {
          expect(stringToNumber(numberToString(value, config), config)).toBeCloseTo(value, 10)
        }
      }
    })

    test("enables master parser mischief with radix prefixes in fractions", () => {
      const config = { fractions: true }
      
      // Should parse hex numerator and binary denominator
      expect(stringToNumber("0xf/0b11", config)).toBe(15/3) // 15/3 = 5
      expect(stringToNumber("1/0x10", config)).toBe(1/16) // 1/16 = 0.0625
      
      // Mixed fractions with radix prefixes
      expect(stringToNumber("0xf 1/0b11", config)).toBe(15 + 1/3) // 15.333...
      expect(stringToNumber("10 0x1/0b10", config)).toBe(10 + 1/2) // 10.5
    })

    test("enables custom charset mischief in fractions", () => {
      const config = { fractions: true, charset: "ABC" }
      
      // Should parse using custom charset
      expect(stringToNumber("C/B", config)).toBe(2/1) // C=2, B=1
      expect(stringToNumber("A B/C", config)).toBe(0 + 1/2) // A=0, B=1, C=2
      expect(stringToNumber("B A/C", config)).toBe(1 + 0/2) // B=1, A=0, C=2
      expect(stringToNumber("B B/C", config)).toBe(1 + 1/2) // B=1, B=1, C=2
    })
  })

  describe("numberToString", () => {
    test("formats numbers as fractions", () => {
      const config = { fractions: true, fractionDenominators: [2, 4, 8, 16] }
      
      expect(numberToString(0.5, config)).toBe("1/2")
      expect(numberToString(0.75, config)).toBe("3/4")
      expect(numberToString(0.125, config)).toBe("1/8")
    })

    test("formats mixed fractions", () => {
      const config = { 
        fractions: true, 
        fractionDenominators: [2, 4, 8], 
        fractionMixed: true 
      }
      
      expect(numberToString(1.5, config)).toBe("1 1/2")
      expect(numberToString(2.75, config)).toBe("2 3/4")
    })

    test("falls back to decimal when no good fraction found", () => {
      const config = { 
        fractions: true, 
        fractionDenominators: [2, 4, 8], 
        fractionTolerance: 0.001,
        precision: 6
      }
      
      expect(numberToString(0.33333, config)).toBe("0.33333")
    })
  })

  describe("parseValue", () => {
    test("parses fractions into ParseResult", () => {
      const config = { fractions: true }
      
      const result = parseValue("1/2", config)
      expect(result.value).toBe(0.5)
      expect(result.unit).toBe("")
    })

    test("handles fractions with units", () => {
      const config = { fractions: true }
      
      const result = parseValue("1/2 inch", config)
      expect(result.value).toBe(0.5)
      expect(result.unit).toBe("inch")
    })
  })

  describe("numberFormat", () => {
    test("includes fraction in format array", () => {
      const config = { fractions: true, fractionDenominators: [2, 4, 8] }
      
      const result = numberFormat(0.5, config)
      expect(result).toEqual(["", "", "", "", "", "", "", "1/2", "", "", ""])
    })

    test("clears other format fields when using fractions", () => {
      const config = { fractions: true, fractionDenominators: [2, 4, 8] }
      
      const result = numberFormat(0.75, config)
      expect(result[4]).toBe("") // whole
      expect(result[5]).toBe("") // point
      expect(result[6]).toBe("") // fract
      expect(result[7]).toBe("3/4") // fraction
      expect(result[8]).toBe("") // multiplier
      expect(result[9]).toBe("") // exponent
    })
  })
})

describe("Fraction Edge Cases", () => {
  test("handles zero", () => {
    const config = { fractions: true }
    
    expect(stringToNumber("0", config)).toBe(0)
    expect(numberToString(0, config)).toBe("0")
  })

  test("handles whole numbers", () => {
    const config = { fractions: true }
    
    expect(stringToNumber("3", config)).toBe(3)
    expect(numberToString(3, config)).toBe("3")
  })

  test("enables fractions for non-decimal radix (mischief mode)", () => {
    const config = { fractions: true, radix: 16 }
    
    // Fractions should work for non-decimal radix for maximum mischief
    expect(numberToString(0.5, config)).toBe("1/2")
    expect(numberToString(10, config)).toBe("a")  // But whole numbers use radix
  })
})