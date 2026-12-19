// Roman numerals. A scale maps symbols to values, largest first, like the
// metric scales. Formatting writes each symbol greedily; parsing reads the
// longest symbol at each step and subtracts a symbol that comes before a
// larger one, so additive ("IIII") and subtractive ("IV") forms both parse.
// A symbol worth 0 ("N", the medieval nulla) is used for zero.

export type RomanScale = { [symbol: string]: number }

export const ScaleStandard: RomanScale = Object.freeze({
  M: 1000,
  CM: 900,
  D: 500,
  CD: 400,
  C: 100,
  XC: 90,
  L: 50,
  XL: 40,
  X: 10,
  IX: 9,
  V: 5,
  IV: 4,
  I: 1,
  N: 0,
})

// Clock-face style, without subtraction: 4 is "IIII"
export const ScaleAdditive: RomanScale = Object.freeze({
  M: 1000,
  D: 500,
  C: 100,
  L: 50,
  X: 10,
  V: 5,
  I: 1,
  N: 0,
})

export const ScaleLower: RomanScale = Object.freeze(
  Object.fromEntries(Object.entries(ScaleStandard).map(([symbol, value]) => [symbol.toLowerCase(), value]))
)

// A vinculum (overline, U+0305 on each letter) multiplies by 1000
const bar = (symbol: string) => Array.from(symbol).map((c) => c + "\u0305").join("")

export const ScaleVinculum: RomanScale = Object.freeze({
  [bar("M")]: 1e6,
  [bar("CM")]: 9e5,
  [bar("D")]: 5e5,
  [bar("CD")]: 4e5,
  [bar("C")]: 1e5,
  [bar("XC")]: 9e4,
  [bar("L")]: 5e4,
  [bar("XL")]: 4e4,
  [bar("X")]: 1e4,
  [bar("IX")]: 9e3,
  [bar("V")]: 5e3,
  [bar("IV")]: 4e3,
  ...ScaleStandard,
})

// The Unicode Number Forms block's Roman numerals, accepted when parsing
const unicodeNumerals: RomanScale = {
  ...Object.fromEntries(
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 50, 100, 500, 1000].flatMap((value, i) => [
      [String.fromCharCode(0x2160 + i), value],
      [String.fromCharCode(0x2170 + i), value],
    ])
  ),
  "\u2180": 1000,
  "\u2181": 5000,
  "\u2182": 10000,
  "\u2185": 6,
  "\u2186": 50,
  "\u2187": 50000,
  "\u2188": 100000,
}

// Formatting gives up (nanString) rather than repeat a symbol more often
const maxRepeat = 1000

function sortedEntries(scale: RomanScale) {
  return Object.entries(scale)
    .filter(([symbol, value]) => symbol && Number.isFinite(value) && value >= 0)
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
}

/**
 * Writes a non-negative number as a Roman numeral, rounded half away from
 * zero. Values beyond the largest symbol repeat it ("MMMM" for 4000).
 * Returns null when the number cannot be written with the scale.
 */
export function formatRoman(value: number, scale: RomanScale = ScaleStandard): string | null {
  if (!Number.isFinite(value) || value < 0) return null
  let rest = Math.round(value)

  const entries = sortedEntries(scale)
  if (rest === 0) {
    const zero = entries.find(([, v]) => v === 0)
    return zero ? zero[0] : null
  }

  const symbols = entries.filter(([, v]) => v > 0)
  if (!symbols.length || rest / symbols[0][1] > maxRepeat) return null

  let result = ""
  for (const [symbol, v] of symbols) {
    while (rest >= v) {
      result += symbol
      rest -= v
    }
  }

  // Leftover means the scale has no 1
  return rest === 0 ? result : null
}

/**
 * Reads a Roman numeral from the start of a string, ignoring case.
 * Returns the numeral as written and its value, or null if there is none.
 */
export function parseRoman(str: string, scale: RomanScale = ScaleStandard): { text: string; value: number } | null {
  // The scale's own symbols, then other cases of them, then Unicode numerals
  const tokens: RomanScale = {}
  const add = (symbol: string, value: number) => {
    if (symbol && !(symbol in tokens)) tokens[symbol] = value
  }
  const entries = sortedEntries(scale)
  for (const [symbol, value] of entries) add(symbol, value)
  for (const [symbol, value] of entries) {
    add(symbol.toUpperCase(), value)
    add(symbol.toLowerCase(), value)
  }
  for (const symbol in unicodeNumerals) add(symbol, unicodeNumerals[symbol])

  const symbols = Object.keys(tokens).sort((a, b) => b.length - a.length)

  const values: number[] = []
  let text = ""
  while (true) {
    const symbol = symbols.find((s) => str.startsWith(s, text.length))
    if (!symbol) break
    values.push(tokens[symbol])
    text += symbol
  }
  if (!values.length) return null

  let value = 0
  values.forEach((v, i) => {
    value += i + 1 < values.length && v < values[i + 1] ? -v : v
  })

  return { text, value }
}
