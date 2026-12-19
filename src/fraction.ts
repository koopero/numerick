import { NumerickConfig, FractionResult } from "./types"
import { Config } from "./config"
import { regexEscape, applyCharset, charsetStandard } from "./math"

/**
 * Parses a single component of a fraction (whole, numerator or denominator).
 * Callers can inject a richer parser (e.g. the master string parser) to support
 * radix prefixes, custom charsets, etc. The default only handles plain decimals.
 */
export type FractionPartParser = (str: string) => number

const defaultParsePart: FractionPartParser = (str) => parseFloat(str)

export interface FractionMatch {
  result: FractionResult
  match: RegExpMatchArray
}

/**
 * Quantizes a decimal number to the nearest fraction based on allowed denominators
 */
export function quantizeToFraction(
  value: number,
  config: NumerickConfig = {}
): FractionResult | null {
  const {
    fractionDenominators = Config.fractionDenominators,
    fractionTolerance = Config.fractionTolerance,
    fractionMixed = Config.fractionMixed,
    fractionImproper = Config.fractionImproper,
  } = config

  if (!fractionDenominators || fractionDenominators.length === 0) {
    return null
  }

  let bestMatch: FractionResult | null = null
  let smallestError = Infinity

  for (const denominator of fractionDenominators) {
    if (denominator <= 0) continue

    const totalNumerator = Math.round(value * denominator)
    const reconstructed = totalNumerator / denominator
    const error = Math.abs(value - reconstructed)

    if (error < smallestError && error <= fractionTolerance) {
      smallestError = error

      if (fractionMixed && Math.abs(totalNumerator) >= denominator) {
        // Mixed fraction: "1 1/2"
        const whole = Math.floor(totalNumerator / denominator)
        const numerator = totalNumerator - (whole * denominator)
        
        if (numerator === 0) {
          // Whole number
          bestMatch = { whole, numerator: 0, denominator: 1 }
        } else {
          bestMatch = { whole, numerator: Math.abs(numerator), denominator }
        }
      } else if (fractionImproper || Math.abs(totalNumerator) < denominator) {
        // Improper fraction: "3/2" or proper fraction: "1/2"
        bestMatch = { whole: 0, numerator: totalNumerator, denominator }
      } else {
        // Mixed fractions not allowed, improper not allowed, so use whole + proper
        const whole = Math.floor(totalNumerator / denominator)
        const numerator = totalNumerator - (whole * denominator)
        
        if (numerator === 0) {
          bestMatch = { whole, numerator: 0, denominator: 1 }
        } else {
          bestMatch = { whole, numerator: Math.abs(numerator), denominator }
        }
      }
    }
  }

  return bestMatch
}

/**
 * Simplifies a fraction by finding the GCD and reducing
 */
export function simplifyFraction(numerator: number, denominator: number): { numerator: number, denominator: number } {
  const gcd = (a: number, b: number): number => b === 0 ? a : gcd(b, a % b)
  
  const divisor = gcd(Math.abs(numerator), Math.abs(denominator))
  return {
    numerator: numerator / divisor,
    denominator: denominator / divisor
  }
}

/**
 * Converts a FractionResult to a decimal number
 */
export function fractionToNumber(fraction: FractionResult): number {
  const { whole, numerator, denominator } = fraction
  
  // Division by zero follows JavaScript: 1/0 is Infinity, 0/0 is NaN
  const fractionPart = numerator / denominator
  return whole + fractionPart
}

/**
 * Formats a FractionResult to a string
 */
export function formatFraction(fraction: FractionResult, config: NumerickConfig = {}): string {
  const {
    fractionSeparator = Config.fractionSeparator,
    fractionMixed = Config.fractionMixed,
    radix = Config.radix,
    charset,
  } = config

  const { whole, numerator, denominator } = fraction

  // Integers are written in the configured radix and charset, so the
  // output parses back with the same config
  const int = ( n: number ) => {
    const str = n.toString(radix)
    return charset ? applyCharset(str, charsetStandard, charset) : str
  }

  // Handle whole numbers
  if (numerator === 0 || denominator === 1) {
    return int(whole + numerator)
  }

  // Handle pure fractions (no whole part)
  if (whole === 0) {
    return `${int(numerator)}${fractionSeparator}${int(denominator)}`
  }

  // Handle mixed fractions
  if (fractionMixed) {
    return `${int(whole)} ${int(numerator)}${fractionSeparator}${int(denominator)}`
  }

  // Convert to improper fraction
  const improperNumerator = whole * denominator + numerator
  return `${int(improperNumerator)}${fractionSeparator}${int(denominator)}`
}

/**
 * Finds and parses a fraction at the start of a string, returning both the
 * parsed result and the regex match (so callers know how much was consumed).
 * Parts are parsed with the provided parser, which defaults to parseFloat.
 */
export function parseFractionMatch(
  str: string,
  config: NumerickConfig = {},
  parsePart: FractionPartParser = defaultParsePart
): FractionMatch | null {
  const {
    fractionSeparator = Config.fractionSeparator,
    fractionMixed = Config.fractionMixed,
  } = config

  const separator = regexEscape(fractionSeparator)
  // A part is a run of non-space characters that does not contain the
  // separator, so "1/2/3" matches only "1/2" and parsing never nests
  const part = `((?:(?!${separator})\\S)+)`

  // Try mixed fraction first: "1 1/2" or "0xF 1/0B11"
  if (fractionMixed) {
    const mixedMatch = str.match(new RegExp(`^\\s*${part}\\s+${part}\\s*${separator}\\s*${part}`))

    if (mixedMatch) {
      const whole = parsePart(mixedMatch[1])
      const numerator = parsePart(mixedMatch[2])
      const denominator = parsePart(mixedMatch[3])

      if (!isNaN(whole) && !isNaN(numerator) && !isNaN(denominator)) {
        return { result: { whole, numerator, denominator }, match: mixedMatch }
      }
    }
  }

  // Try simple fraction: "1/2" or "0xF/0B11"
  const fractionMatch = str.match(new RegExp(`^\\s*${part}\\s*${separator}\\s*${part}`))

  if (fractionMatch) {
    const numerator = parsePart(fractionMatch[1])
    const denominator = parsePart(fractionMatch[2])

    if (!isNaN(numerator) && !isNaN(denominator)) {
      return { result: { whole: 0, numerator, denominator }, match: fractionMatch }
    }
  }

  return null
}

/**
 * Parses a fraction string into a FractionResult, or null if it isn't a fraction.
 * Uses parseFloat for individual components unless a richer parser is provided.
 */
export function parseFraction(
  str: string,
  config: NumerickConfig = {},
  parsePart: FractionPartParser = defaultParsePart
): FractionResult | null {
  const match = parseFractionMatch(str, config, parsePart)
  return match ? match.result : null
}