import { NumerickConfig, FractionResult } from "./types"
import { Config } from "./config"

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
  
  if (denominator === 0) return NaN
  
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
  } = config

  const { whole, numerator, denominator } = fraction

  // Handle whole numbers
  if (numerator === 0 || denominator === 1) {
    return String(whole + numerator)
  }

  // Handle pure fractions (no whole part)
  if (whole === 0) {
    return `${numerator}${fractionSeparator}${denominator}`
  }

  // Handle mixed fractions
  if (fractionMixed) {
    return `${whole} ${numerator}${fractionSeparator}${denominator}`
  }

  // Convert to improper fraction
  const improperNumerator = whole * denominator + numerator
  return `${improperNumerator}${fractionSeparator}${denominator}`
}

/**
 * Parses a fraction string into a FractionResult using the master number parser
 */
export function parseFraction(str: string, config: NumerickConfig = {}): FractionResult | null {
  const {
    fractionSeparator = Config.fractionSeparator,
    fractionMixed = Config.fractionMixed,
  } = config

  const separator = fractionSeparator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') // Escape regex chars
  
  // Import parseValue here to avoid circular dependency
  const { parseValue } = require('./parse')

  // Try mixed fraction first: "1 1/2" or "0xF 1/0B11"
  if (fractionMixed) {
    const mixedRegex = new RegExp(`^\\s*(.+?)\\s+(.+?)\\s*${separator}\\s*(.+?)\\s*(?=\\s|$)`)
    const mixedMatch = str.match(mixedRegex)
    
    if (mixedMatch) {
      const wholeResult = parseValue(mixedMatch[1].trim(), config)
      const numeratorResult = parseValue(mixedMatch[2].trim(), config)
      const denominatorResult = parseValue(mixedMatch[3].trim(), config)
      
      if (denominatorResult.value !== 0 && !isNaN(wholeResult.value) && !isNaN(numeratorResult.value) && !isNaN(denominatorResult.value)) {
        return { 
          whole: wholeResult.value, 
          numerator: numeratorResult.value, 
          denominator: denominatorResult.value 
        }
      }
    }
  }

  // Try simple fraction: "1/2" or "0xF/0B11"
  const fractionRegex = new RegExp(`^\\s*(.+?)\\s*${separator}\\s*(.+?)\\s*$`)
  const fractionMatch = str.match(fractionRegex)
  
  if (fractionMatch) {
    const numeratorResult = parseValue(fractionMatch[1].trim(), config)
    const denominatorResult = parseValue(fractionMatch[2].trim(), config)
    
    if (denominatorResult.value !== 0 && !isNaN(numeratorResult.value) && !isNaN(denominatorResult.value)) {
      return { 
        whole: 0, 
        numerator: numeratorResult.value, 
        denominator: denominatorResult.value 
      }
    }
  }

  return null
}