import { ConfigIssue, NumerickConfig } from "./types"
import { Config } from "./config"
import { isRealNumber, charsetStandard, charsetChars } from "./math"
import { cleanConfig, wrongTypes } from "./clean"

// Every documented option, for spotting typos
const knownKeys = [
  "min", "max", "origin", "step", "quant", "clamp", "bias", "logarithmic",
  "deadzone", "expo", "length", "digits", "prefix", "radix", "radixPrefix",
  "precision", "precisionMax", "padStart", "padZero", "padString", "zeroString",
  "signZero", "nanString", "infinityString", "nanValue", "scientific",
  "scientificString", "scientificMin", "scientificMax", "metric", "metricFudge",
  "metricScale", "metricMin", "metricMax", "metricPad", "roman", "romanScale", "strict",
  "unit", "separator",
  "negative", "positive", "pointString", "pointUnit", "separators",
  "separateDigits", "charset", "fractions", "fractionDenominators",
  "fractionTolerance", "fractionMixed", "fractionSeparator",
]

export function checkConfig(input: NumerickConfig): ConfigIssue[] {
  const result: ConfigIssue[] = []

  // No config means the defaults
  if (input === undefined || input === null) return result
  if (typeof input !== "object" || Array.isArray(input)) {
    result.push({ key: "", type: "error", message: "Config must be an object" })
    return result
  }

  function addError(key: string, message: string) {
    result.push({ key, type: "error", message })
  }

  function addWarning(key: string, message: string) {
    result.push({ key, type: "warning", message })
  }

  for (const key of Object.keys(input)) {
    if (knownKeys.indexOf(key) == -1) addWarning(key, "Unknown option")
  }

  // Wrongly typed values are ignored by every function; check the rest
  for (const key of wrongTypes(input)) addError(key, "Wrong type; ignored")
  const config = cleanConfig(input)

  const nonNegative = ["precision", "precisionMax", "length", "step", "quant", "deadzone", "fractionTolerance"] as const
  for (const key of nonNegative) {
    const value = config[key]
    if (value !== undefined && !(isRealNumber(value) && value >= 0)) addError(key, "Must be a number >= 0")
  }

  for (const key of ["precision", "precisionMax"] as const) {
    const value = config[key]
    if (isRealNumber(value) && value >= 0 && !Number.isInteger(value)) addWarning(key, "Not an integer; rounded down")
  }

  const { fractionSeparator = Config.fractionSeparator, fractionMixed = Config.fractionMixed } = config
  if (!fractionSeparator) addError("fractionSeparator", "Empty")
  else if (fractionMixed && /\s/.test(fractionSeparator))
    addError("fractionSeparator", "Whitespace clashes with mixed fractions")

  if (config.negative !== undefined && config.negative === config.positive)
    addError("positive", "Same as negative")

  if (config.fractionDenominators && config.fractionDenominators.some((d) => !(isRealNumber(d) && d > 0 && Number.isInteger(d))))
    addError("fractionDenominators", "Must be positive integers")

  const {
    min = Config.min,
    max = Config.max,
    bias = Config.bias,
    origin = Config.origin,
    radix = Config.radix,
    metric = Config.metric,
    metricScale = Config.metricScale,
    scientific,
    scientificString = Config.scientificString,
    logarithmic = Config.logarithmic,
  } = config

  const { charset } = config

  if (!isRealNumber(min)) addError("min", "Invalid value")
  if (!isRealNumber(max)) addError("max", "Invalid value")
  if (min == max) addError("max", "min value is equal to max")

  if (!isRealNumber(bias)) addError("bias", "Invalid value")
  if (bias < 0 || bias > 1) addWarning("bias", "Out of range")

  if (!isRealNumber(radix)) addError("radix", "Invalid value")
  if (radix < 2 || radix > 36) addError("radix", "Outside valid range")

  // The default origin (0) is often below a positive range, as it should be
  if (config.origin !== undefined && (origin < Math.min(min, max) || origin > Math.max(min, max)))
    addWarning("origin", "Outside min-max range")

  const { deadzone = Config.deadzone } = config
  // A side with no width (origin at min or max) has nothing to cover
  const sides = [max - origin, origin - min].map(Math.abs).filter((side) => side > 0)
  if (deadzone > 0 && sides.some((side) => deadzone >= side))
    addWarning("deadzone", "Covers a whole side of the range")

  // Count by code point, so emoji are one character each
  const chars = charsetChars(charset || charsetStandard)
  if (charset) {
    if (chars.length < radix) addError("charset", "Length is less than radix")
    if (new Set(chars).size != chars.length) addError("charset", "Duplicate entries")
  }

  if (scientific && chars.slice(0, radix).indexOf(scientificString) != -1)
    addError("scientificString", "is included in charset")

  if (metric) {
    let lowest = Infinity
    let hasOne = false

    for (const key in metricScale) {
      const value = metricScale[key]

      if (!isRealNumber(value)) {
        addError("metricScale", `Non-numeric value for key ${key}`)
        break
      }

      if (value == 1) hasOne = true

      if (value > lowest) {
        addError("metricScale", "Values are not correctly ordered")
        break
      }
      lowest = value
    }

    if (lowest < 1 && !hasOne)
      addWarning("metricScale", "No value for 1 provided")
  }

  if (config.roman) {
    if (metric) addWarning("metric", "Ignored with roman")
    if (radix != 10) addWarning("radix", "Ignored with roman")

    const { romanScale = Config.romanScale } = config
    const values = Object.entries(romanScale || {})
    if (!values.length) addError("romanScale", "Empty")
    for (const [symbol, value] of values) {
      if (!symbol) addError("romanScale", "Empty symbol")
      else if (!(isRealNumber(value) && value >= 0)) addError("romanScale", `Value for ${symbol} must be a number >= 0`)
    }
    if (values.length && !values.some(([, value]) => value === 1))
      addWarning("romanScale", "No value for 1; some numbers cannot be written")
  }

  if (logarithmic) {
    if (min - origin <= 0) {
      addError("logarithmic", "Invalid min")
    }

    if (max - origin <= 0) {
      addError("logarithmic", "Invalid max")
    }
  }

  return result
}
