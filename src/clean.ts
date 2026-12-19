import { NumerickConfig } from "./types"

// Every function accepts any config without throwing or hanging: a value of
// the wrong type is dropped, so the default applies, and checkConfig reports
// it. Booleans are read as truthy or falsy, so any value is accepted for them.

const isNumber = (v: unknown) => typeof v === "number"
const isString = (v: unknown) => typeof v === "string"
const isRegExp = (v: unknown) => v instanceof RegExp
const isPlainObject = (v: unknown) => v !== null && typeof v === "object" && !Array.isArray(v) && !isRegExp(v)
const arrayOf = (test: (v: unknown) => boolean) => (v: unknown) => Array.isArray(v) && v.every(test)
const either = (...tests: ((v: unknown) => boolean)[]) => (v: unknown) => tests.some((test) => test(v))
const isFalse = (v: unknown) => v === false
const isBoolean = (v: unknown) => typeof v === "boolean"

const isMatchUnit = (v: unknown): boolean =>
  isBoolean(v) || isString(v) || isRegExp(v) || (Array.isArray(v) && v.every(isMatchUnit))

export const optionTypes: { [key: string]: (v: unknown) => boolean } = {
  min: isNumber,
  max: isNumber,
  origin: isNumber,
  step: isNumber,
  quant: isNumber,
  bias: isNumber,
  deadzone: isNumber,
  expo: isNumber,
  length: isNumber,
  digits: isNumber,
  radix: isNumber,
  precision: isNumber,
  precisionMax: isNumber,
  scientificMin: isNumber,
  scientificMax: isNumber,
  metricFudge: isNumber,
  metricMin: isNumber,
  metricMax: isNumber,
  metricPad: isNumber,
  nanValue: isNumber,
  fractionTolerance: isNumber,

  padString: isString,
  zeroString: isString,
  nanString: isString,
  infinityString: isString,
  scientificString: isString,
  separator: isString,
  negative: isString,
  positive: isString,
  pointString: isString,
  fractionSeparator: isString,

  metricScale: isPlainObject,
  romanScale: isPlainObject,
  radixPrefix: either(isFalse, isPlainObject),
  prefix: either(isFalse, isString, isRegExp, arrayOf(isString)),
  charset: either(isString, arrayOf(isString)),
  unit: isMatchUnit,
  pointUnit: isMatchUnit,
  separators: either(isBoolean, isString, isRegExp, arrayOf(either(isString, isRegExp))),
  separateDigits: either(isNumber, arrayOf(isNumber)),
  fractionDenominators: arrayOf(isNumber),
}

/** The keys whose values have the wrong type */
export function wrongTypes(config: object): string[] {
  return Object.keys(config).filter((key) => {
    const value = (config as { [key: string]: unknown })[key]
    return value !== undefined && key in optionTypes && !optionTypes[key](value)
  })
}

/**
 * The config with wrongly typed values removed. Anything that is not an
 * object (null, a number) is an empty config.
 */
export function cleanConfig(config: unknown): NumerickConfig {
  if (config === null || typeof config !== "object") return {}
  const wrong = wrongTypes(config)
  if (!wrong.length) return config as NumerickConfig
  const result = { ...config } as { [key: string]: unknown }
  for (const key of wrong) delete result[key]
  return result as NumerickConfig
}

/** Any input as a number: bigints convert, and what cannot convert is NaN */
export function toNumber(value: unknown): number {
  if (typeof value === "number") return value
  if (typeof value === "symbol") return NaN
  try {
    return Number(value)
  } catch {
    // Objects whose valueOf or toString throws
    return NaN
  }
}
