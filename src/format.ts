import { MatchUnit, NumerickConfig } from "./types"
import { Config } from "./config"
import { ScaleFormat } from "./metric"
import { isNegativeZero, pow, splitFractional, applyCharset, charsetStandard, charsetChars, isObject, isArray, isString } from "./math"
import { quantizeToFraction, formatFraction } from "./fraction"
import { formatRoman, RomanScale } from "./roman"
import { cleanConfig, toNumber } from "./clean"

// The unit written when formatting: a string, or the first string of an
// array (like prefix). A RegExp can only be parsed.
function unitConfigToString(unitConfig: MatchUnit): string {
  if (unitConfig === undefined) return ""
  if (Array.isArray(unitConfig)) {
    const first = (unitConfig as MatchUnit[]).find((item) => typeof item === "string" || Array.isArray(item))
    return first === undefined ? "" : unitConfigToString(first)
  }
  if (typeof unitConfig === "string") {
    return unitConfig
  }

  return ""
}

/**
 * Copies of pad that cover the characters from `from` up to `to`. Nothing
 * when there is no pad or the target cannot be reached (Infinity, NaN), so a
 * strange config can never loop forever.
 */
function fill(pad: string, from: number, to: number): string {
  if (!pad || !Number.isFinite(to) || !(to > from)) return ""
  return pad.repeat(Math.ceil((to - from) / pad.length))
}

export function numberFormat(num: number, config: NumerickConfig = {}): string[] {
  return formatParts(toNumber(num), cleanConfig(config), false)
}

function formatParts(num: number, config: NumerickConfig, carried: boolean): string[] {
  const {
    radix = Config.radix,
    radixPrefix = false,
    length = Config.length,
    precisionMax: precisionMaxOption = Config.precisionMax,
    separator = Config.separator,
    separateDigits = Config.separateDigits,
    positive = Config.positive,
    negative = Config.negative,
    pointString = Config.pointString,
    padStart = Config.padStart,
    padZero = Config.padZero,
    precision: precisionOption = Config.precision,
    metric = Config.metric,
    metricFudge = Config.metricFudge,
    metricMin = Config.metricMin,
    metricMax = Config.metricMax,
    metricPad = Config.metricPad,
    metricScale = ScaleFormat,
    signZero = Config.signZero,
    nanString = Config.nanString,
    infinityString = Config.infinityString,
    scientific = Config.scientific,
    scientificString = Config.scientificString,
    scientificMin = Config.scientificMin,
    scientificMax = Config.scientificMax,
    padString = Config.padString,
    zeroString = Config.zeroString,
    pointUnit = Config.pointUnit,
    charset,
    fractions = Config.fractions,
    prefix = Config.prefix,
    roman = Config.roman,
    romanScale = Config.romanScale,
  } = config

  // Precision counts characters: round fractional values down, floor at 0
  // NaN means the default; Infinity means every digit
  const wholeAtLeast0 = (value: number, fallback: number) =>
    Number.isNaN(value) ? fallback : Math.max(0, Math.floor(value))
  const precision = wholeAtLeast0(precisionOption, Config.precision)
  const precisionMax = wholeAtLeast0(precisionMaxOption, Config.precisionMax)

  let { unit = Config.unit } = config
  unit = unitConfigToString(unit)

  let resultPadding = ""
  let resultPrefix = ""
  let resultSign = ""
  let resultNaN = ""
  let resultWhole = ""
  let resultPoint = ""
  let resultFract = ""
  let resultFraction = ""
  let resultMultiplier = ""
  let resultExponent = ""
  // Scale removed by metric or scientific notation, to undo after rounding
  let multiplier = 1
  let scientificExponent: number | null = null

  const parts = () => [
    resultPadding,
    resultSign,
    resultPrefix,
    resultNaN,
    resultWhole,
    resultPoint,
    resultFract,
    resultFraction,
    resultMultiplier,
    resultExponent,
    unit as string,
  ]

  // An unusable radix or charset formats as NaN, as it parses
  if (
    !(Number.isInteger(radix) && radix >= 2 && radix <= 36) ||
    (charset && charsetChars(charset).length < radix)
  ) {
    resultNaN = nanString
    return parts()
  }

  const sign = num < 0 || (signZero && isNegativeZero(num)) ? -1 : 1
  resultSign =
    sign < 0 || (signZero && isNegativeZero(num * sign)) ? negative : positive

  // The prefix is written after the sign ("-$5"); a RegExp prefix can only be
  // parsed, not written
  if (isString(prefix)) resultPrefix = prefix as string
  else if (isArray(prefix)) resultPrefix = (prefix as string[])[0] || ""

  // Try fraction formatting if enabled (works with any radix for delicious numerical mischief)
  if (fractions && !isNaN(num) && isFinite(num)) {
    // The sign is rendered separately via resultSign, so quantize the magnitude
    const fractionResult = quantizeToFraction(Math.abs(num), config)
    if (fractionResult) {
      // For non-decimal radix, skip fraction formatting for whole numbers to allow radix formatting
      const isWholeNumber = fractionResult.numerator === 0 || fractionResult.denominator === 1
      if (radix !== 10 && isWholeNumber) {
        // Let whole numbers be formatted in the target radix instead of as fractions
      } else {
        resultFraction = formatFraction(fractionResult, config)

        if (padStart && length) {
          const lengthSoFar = resultSign.length + resultPrefix.length + resultFraction.length + unit.length
          if (padZero && zeroString) resultFraction = fill(zeroString, lengthSoFar, length) + resultFraction
          else resultPadding = fill(padString, lengthSoFar, length)
        }

        return parts()
      }
    }
  }

  if (isNaN(num)) {
    resultNaN = nanString
    resultPrefix = ""
    return parts()

  } else if (!isFinite(num)) {
    resultNaN = infinityString
  } else if (roman) {
    // Roman numerals are whole numbers in their own system: no radix,
    // metric, scientific notation or decimals. Rounded half away from zero.
    const numeral = formatRoman(Math.abs(num), romanScale as RomanScale)
    if (numeral === null) {
      resultNaN = nanString
      resultSign = ""
      resultPrefix = ""
      return parts()
    }
    resultWhole = numeral
    // A value that rounds to zero is unsigned, like other zeros
    if (Math.round(Math.abs(num)) === 0 && !signZero) resultSign = positive
    if (padStart && length) {
      const lengthSoFar = resultSign.length + resultPrefix.length + resultWhole.length + unit.length
      resultPadding = fill(padString, lengthSoFar, length)
    }
    return parts()
  } else {
    num *= sign
    // Scientific notation is used below scientificMin and, when set,
    // above scientificMax. Zero is always written plainly.
    const useScientific =
      scientific &&
      num !== 0 &&
      (num < scientificMin || (scientificMax && num > scientificMax))

    if (useScientific) {
      // toExponential gives an exact mantissa in [1, 10) and exponent
      const [mantissa, exponentStr] = num.toExponential().split("e")
      const exponent = parseInt(exponentStr)
      multiplier = pow(10, exponent)
      scientificExponent = exponent
      num = parseFloat(mantissa)
      resultMultiplier = scientificString
      resultExponent = exponent >= 0 ? "+" + exponent : String(exponent)
    } else if (metric) {
      let metricStr = ""
      for (const prefix in metricScale) {
        const metricMult = metricScale[prefix]
        if (
          (metricMult <= metricMax || !metricMax) &&
          metricMult >= metricMin &&
          num >= metricMult * metricFudge
        ) {
          num /= metricMult
          multiplier = metricMult
          metricStr = prefix
          break
        }
      }

      metricStr = fill(padString, metricStr.length, metricPad) + metricStr

      resultMultiplier = metricStr
    }

    const numberStr = radix == 10 ? plainDecimal(num) : num.toString(radix)
    const split = splitFractional(numberStr)
    resultWhole = split[0]
    resultFract = split[1] || ""
  }

  if ( isObject(radixPrefix) ) {
    for (const key in radixPrefix as { [key: string]: number }) {
      if ( radixPrefix[key] === radix ) {
        resultPrefix += key
        break
      }
    }
  }

  let pointPicked = pointString

  // pointUnit writes the metric prefix, or else the unit, in place of the
  // decimal point: 4700 → "4k7", 3.3 → "3V3"
  let pointFrom: "" | "metric" | "unit" = ""
  if ( pointUnit && metric && resultMultiplier ) {
    pointPicked = resultMultiplier
    resultMultiplier = ""
    pointFrom = "metric"
  } else if ( pointUnit && unit ) {
    pointPicked = unit
    unit = ""
    pointFrom = "unit"
  }

  const decorateWhole = (whole: string) => {
    if (separator) whole = formatNumberWithDigitGroups(whole, separator, separateDigits)
    if (charset) whole = applyCharset(whole, charsetStandard, charset)
    return whole
  }

  const fixedLength =
    resultPrefix.length +
    resultSign.length +
    resultNaN.length +
    resultMultiplier.length +
    resultExponent.length +
    unit.length

  // Characters available for the point and fractional digits
  const digitBudgetFor = (whole: string) =>
    precision == 0
      ? 0
      : precision == 1
        ? length
          ? length - fixedLength - decorateWhole(whole).length
          : precisionMax
        : precision
  const fractionDigitsFor = (budget: number) =>
    budget > pointPicked.length ? Math.floor(budget - pointPicked.length) : 0

  let digitBudget = digitBudgetFor(resultWhole)

  // Round the digits as written, like Intl.NumberFormat (half away from zero)
  {
    let [whole, fract] = roundDigits(resultWhole, resultFract, fractionDigitsFor(digitBudget), radix)

    if (whole.length > resultWhole.length) {
      // Rounding carried into a new digit (9.99 -> 10.0). With metric or
      // scientific notation that can change the prefix or exponent, so
      // format the rounded value from scratch.
      if ((metric || scientific) && radix == 10 && !carried) {
        // Rebuild scientific values from the decimal string so that
        // 10 * 1e-5 does not come out just below 1e-4
        const roundedStr = numberStrOf(whole, fract)
        const rounded = scientificExponent === null
          ? parseFloat(roundedStr) * multiplier
          : parseFloat(`${roundedStr}e${scientificExponent}`)
        return formatParts(sign * rounded, config, true)
      }
      // A longer whole part can leave less room for the fraction
      const budget = digitBudgetFor(whole)
      if (budget != digitBudget) {
        digitBudget = budget
        ;[whole, fract] = roundDigits(resultWhole, resultFract, fractionDigitsFor(digitBudget), radix)
      }
    }

    resultWhole = whole
    resultFract = fract
    // Adaptive precision does not show trailing zeros
    if (precision == 1) resultFract = resultFract.replace(/0+$/, "")
  }

  // A negative value that rounds to zero is unsigned, like -0 itself:
  // -0.00001 is "0", not "-0", unless signZero is set
  let signFreed = 0
  if (sign < 0 && !signZero && !resultNaN && /^0*$/.test(resultWhole + resultFract)) {
    signFreed = resultSign.length - positive.length
    resultSign = positive
  }

  resultWhole = decorateWhole(resultWhole)
  if (charset) resultFract = applyCharset(resultFract, charsetStandard, charset)

  let lengthSoFar = fixedLength - signFreed + resultWhole.length

  if (digitBudget > pointPicked.length) {
    if (padZero && !padStart) {
      resultFract += fill(zeroString, resultFract.length, digitBudget)
    }

    if (precision > 1) {
      resultFract += fill(zeroString, resultFract.length, precision - 1)
    }
    resultFract = resultFract.substring(0, fractionDigitsFor(digitBudget))
    if (resultFract) resultPoint = pointPicked
  } else {
    resultFract = ""
  }

  // A whole number has no point, so put the prefix or unit back: "4k", "3V"
  if ( !resultPoint && pointFrom == "metric" ) resultMultiplier = pointPicked
  if ( !resultPoint && pointFrom == "unit" ) unit = pointPicked

  lengthSoFar += resultPoint.length + resultFract.length

  if (padStart && padZero && zeroString && length) {
    resultWhole = fill(zeroString, lengthSoFar, length) + resultWhole
  } else if (padStart && length) {
    resultPadding = fill(padString, lengthSoFar, length)
  }

  return parts()
}


function formatNumberWithDigitGroups(
  numberString: string,
  separator: string,
  separateDigits: number | number[]
) {
  if (!Array.isArray(separateDigits)) separateDigits = [separateDigits]

  let formattedNumber = ""
  let groupIndex = 0
  let groupDigits = separateDigits[groupIndex]

  for (let i = numberString.length - 1; i >= 0; i--) {
    const digit = numberString[i]
    formattedNumber = digit + formattedNumber

    if (!--groupDigits && i > 0) {
      formattedNumber = separator + formattedNumber

      if (groupIndex < separateDigits.length - 1) groupIndex++

      groupDigits = separateDigits[groupIndex]
    }
  }

  return formattedNumber
}


function numberStrOf(whole: string, fract: string) {
  return fract ? `${whole}.${fract}` : whole
}

/**
 * Rounds a non-negative number, given as whole and fractional digit strings
 * in `radix`, to `digits` fractional digits, half away from zero.
 */
export function roundDigits(whole: string, fract: string, digits: number, radix: number): [string, string] {
  if (fract.length <= digits) return [whole, fract]

  const rest = fract.substring(digits)
  let roundUp: boolean
  if (radix % 2 == 0) {
    // In an even radix the first dropped digit decides exactly
    roundUp = parseInt(rest[0], radix) * 2 >= radix
  } else {
    let value = 0
    for (let i = rest.length - 1; i >= 0; i--) value = (value + parseInt(rest[i], radix)) / radix
    roundUp = value >= 0.5
  }

  const kept = (whole + fract.substring(0, digits)).split("")
  if (roundUp) {
    let i = kept.length - 1
    for (; i >= 0; i--) {
      const digit = parseInt(kept[i], radix) + 1
      if (digit < radix) {
        kept[i] = digit.toString(radix)
        break
      }
      kept[i] = "0"
    }
    if (i < 0) kept.unshift("1")
  }

  const wholeDigits = kept.length - digits
  return [kept.slice(0, wholeDigits).join(""), kept.slice(wholeDigits).join("")]
}

/**
 * Writes a non-negative number in plain decimal digits, never exponential
 * notation: 1.5e300 becomes "15" followed by 299 zeros.
 */
export function plainDecimal(value: number): string {
  const str = String(value)
  const e = str.indexOf("e")
  if (e == -1) return str

  const [whole, fract = ""] = str.substring(0, e).split(".")
  const digits = whole + fract
  const point = whole.length + parseInt(str.substring(e + 1))

  if (point <= 0) return "0." + "0".repeat(-point) + digits
  if (point >= digits.length) return digits + "0".repeat(point - digits.length)
  return digits.substring(0, point) + "." + digits.substring(point)
}
