export const EPSILON = 0.000001
export const {
  min,
  max,
  sqrt,
  sin,
  cos,
  asin,
  acos,
  PI,
  abs,
  floor,
  pow,
  round,
  log10,
  log,
  exp,
} = Math
export const minmax = (val: number, lo: number, hi: number) =>
  min(hi, max(val, lo))
export const saturate = (val: number) => (!val ? 0 : minmax(val, 0, 1))
export const isNumber = (val: unknown) => "number" == typeof val

export const distance = (a: number[], b: number[]) => {
  const len = min(a.length, b.length)
  let accum = 0
  for (let index = 0; index < len; index++) {
    const d = a[index] - b[index]
    accum += d * d || 0
  }
  return sqrt(accum)
}

export const fract = (num: number) => num - floor(num)
export const fractDeg = (num: number) => fract(num / 360) * 360
export const isRealNumber = (num: unknown) => "number" == typeof num && !isNaN(num as number)
export const sinDeg = (a: number) => sin((a / 180) * PI)
export const cosDeg = (a: number) => cos((a / 180) * PI)

export const isArray = (value: unknown) => Array.isArray(value)
export function isNegativeZero(value: number) {
  return value === 0 && 1 / value === -Infinity
}


/**
 * The characters of a charset. Strings are split by code point, so emoji
 * outside the Basic Multilingual Plane stay whole.
 */
export function charsetChars(charset: string | string[]): string[] {
  return isArray(charset) ? (charset as string[]) : Array.from(charset as string)
}

/**
 * Builds a regex source that matches any of the given strings, longest first
 * so that multi-character entries win over their prefixes.
 */
export function alternation(items: string[]): string {
  return [...items].sort((a, b) => b.length - a.length).map(regexEscape).join("|")
}

/**
 * Replaces each character of `charset` in `str` with the character at the
 * same position in `to`.
 */
export function applyCharset(
  str: string,
  charset: string | string[],
  to: string | string[]
) {
  const from = charsetChars(charset)
  const target = charsetChars(to)
  if (!from.length) return str

  const ex = new RegExp(alternation(from), "g")
  return str.replace(ex, (match) => target[from.indexOf(match)] ?? "")
}

// "-" is escaped too, so the result is safe inside a character class
export function regexEscape(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&")
}

let embedCount = 0

/**
 * A user's RegExp as source to embed in a larger pattern: wrapped in a
 * group, with its named groups renamed so they cannot clash with ours.
 */
export function embedRegex(re: RegExp): string {
  const tag = `u${embedCount++}_`
  const source = re.source
    .replace(/(?<!\\)\(\?<([A-Za-z_$][\w$]*)>/g, `(?<${tag}$1>`)
    .replace(/\\k<([A-Za-z_$][\w$]*)>/g, `\\k<${tag}$1>`)
  return `(?:${source})`
}

export function splitFractional(str: string) {
  const split = str.split(".")
  return [split[0], split[1] || ""]
}

export const charsetStandard = "0123456789abcdefghijklmnopqrstuvwxyz"

export function isString( value: unknown ) {
  return typeof value === "string"
}

export function isRegex( value: unknown ) {
  return value instanceof RegExp  
}

export function isObject( value: unknown ) {
  return typeof value === "object"
}