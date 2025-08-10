import { NumerickConfig, ParseResult } from "./types"
import { Config, pointUnitEnable } from "./config"
import { isArray, pow, charsetStandard, applyCharset, regexEscape } from "./math"
import { MatchCharacter, MatchUnit } from "./types"
import { ScaleParse } from "./metric"
import { parseFraction, fractionToNumber } from "./fraction"

import { isRegex, isString } from "./math"

function matchReplaceCharacters( str:string, match:MatchCharacter, replace = "" ) {
  if ( isArray(match) ) {
    for ( const m of match as Array<string> ) {
      str = matchReplaceCharacters( str, m, replace )
    }
    return str
  } else if ( match instanceof RegExp ) {
    return str.replace( match, replace )
  } else if ( typeof match === "string" ) {
    if ( match.length == 1 ) {
      return str.split(match).join(replace)
    }
    const chars = match.split("")
    for ( const m of chars ) {
      str = matchReplaceCharacters( str, m, replace )
    }
    return str
  }
  return str
}

function removeSeparators(str: string, separators: MatchCharacter) {
  str = matchReplaceCharacters( str, separators )

  return str
}


function unitConfigToRegex( unitConfig: MatchUnit ) {
  if ( unitConfig === undefined ) return ""
  if ( isArray(unitConfig) ) {
    return `${(unitConfig as Array<string>).map( regexEscape ).join("|")}`
  }
  if ( isString(unitConfig) ) {
    return regexEscape( unitConfig as string )
  }

  if ( isRegex(unitConfig) ) {
    return ( unitConfig as RegExp ).source
  }

  return ""
}


export function parseNumberRegex(config: NumerickConfig = {}) {
  const {
    radix = Config.radix,
    // radixPrefix = Config.radixPrefix,
    pointString: point = Config.pointString,
    separators = Config.separators,
    scientific = true,
    scientificString = Config.scientificString,
    charset = charsetStandard,
    // infinityString = Config.infinityString,
    // padString = Config.padString,
    unit = Config.unit,
    // metric = Config.metric,
    metricScale = ScaleParse,
    pointUnit = Config.pointUnit,
    fractions = Config.fractions,
    fractionSeparator = Config.fractionSeparator,
  } = config





  // const startPadding = `[\\s${regexEscape(padString)}]*`
  // const sign = "[\\-\\+]?"
  const digitOptions = []
  function pushDigitOptions( charset: MatchCharacter ) {
    if ( isArray(charset) ) {
      (charset as Array<string>).slice(0, radix).map( (c) => digitOptions.push(regexEscape(c)) )
    } else {
      (charset as string).substring(0, radix).split("").map( (c) => digitOptions.push(regexEscape(c)) )
    }
  }

  pushDigitOptions( charset )
  pushDigitOptions( separators )

  let pointReg = ""
  if ( pointUnit === true ) {
    pointReg = (pointUnitEnable as RegExp).source
  } else if ( isString(pointUnit) ) {
    pointReg = regexEscape(pointUnit as string)
  } else if ( isRegex(pointUnit) ) { 
    pointReg = (pointUnit as RegExp).source
  } else {
    pointReg = regexEscape(point)
  }

  const digit = `[${digitOptions.join("")}]`

  const scientificReg =
    scientific && digitOptions.indexOf(scientificString) == -1
      ? `(${regexEscape(scientificString)}[\\-\\+]?\\d+)?`
      : "()"


  const metricReg = `(?:${Object.keys(metricScale).join("|")})`
  const unitReg = unitConfigToRegex(unit)
  
  // Add negative lookahead to prevent matching numbers followed by fraction separator and digits
  // when fractions are disabled (but allow numerical mischief when enabled!)
  let negativeLookahead = ""
  if (!fractions && radix === 10) {
    const escapedFractionSeparator = fractionSeparator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    negativeLookahead = `(?!\\s*${escapedFractionSeparator}\\s*[0-9])`
  }
  
  const source = `^(${digit}+)((${pointReg})(${digit}*)?)?${scientificReg}${negativeLookahead}\\s*(${metricReg}${unitReg}|${unitReg})?`

  return new RegExp(source)
}


export function parseString(str: string, config: NumerickConfig = {}): ParseResult {
  const {
    radixPrefix = Config.radixPrefix,
    separators = Config.separators,
    negative = Config.negative,
    positive = Config.positive,
    metric = Config.metric,
    metricScale = ScaleParse,
    nanValue = Config.nanValue,
    scientificString = Config.scientificString,
    infinityString = Config.infinityString,
    charset,
    prefix:prefixConfig = Config.prefix,
    fractions = Config.fractions,
    padString = Config.padString,
  } = config

  let { 
    radix = Config.radix,
  } = config


  let _metric = ""
  let unit = ""
  // const remainder = ""
  let prefix = ""

  const paddingReg = new RegExp(`^[\\s*(${regexEscape(padString)})]+`)
  str = str.replace(paddingReg, "")

  // Replace prefix
  if ( isRegex( prefixConfig ) ) {
    const match = ( prefixConfig as RegExp ).exec(str)
    if ( match ) {
      prefix = match[0]
      str = str.substring(prefix.length)
    }
  } else if ( isArray( prefixConfig ) ) {
    for ( const item of prefixConfig as Array<string> ) {
      if ( str.startsWith(item) ) {
        prefix = item
        str = str.substring(item.length)
      }
    }
  } else if ( isString( prefixConfig ) ) {
    if ( str.startsWith(prefixConfig as string) ) {
      prefix = prefixConfig as string
      str = str.substring(prefix.length)
    }
  }

  str = str.replace(paddingReg, "")

  let sign = 1
  // eslint-disable-next-line no-constant-condition
  while ( true ) {
    if ( negative && str.startsWith(negative) ) {
      sign = -sign
      str = str.substring(negative.length)
      continue
    } else if ( positive && str.startsWith(positive) ) {
      sign = 1
      str = str.substring(positive.length)
      continue
    } 
    break
  }


  // Replace radixPrefix
  if (radixPrefix) {
    for (const item in radixPrefix) {
      if (item && str.startsWith(item)) {
        radix = radixPrefix[item]
        config = { ...config, radix }
        prefix += item
        str = str.substring(item.length)
        break
      }
    }
  }

  let match = null
  let value = NaN

  // Try fraction parsing first if enabled (works with any radix for delicious numerical mischief)
  if (fractions) {
    const fractionResult = parseFraction(str, config)
    if (fractionResult) {
      const fractionValue = fractionToNumber(fractionResult)
      if (!isNaN(fractionValue)) {
        // For advanced fraction parsing, we need to reconstruct what was consumed
        // This is a bit tricky since we need to handle mixed fractions and radix prefixes
        const { fractionSeparator = Config.fractionSeparator, fractionMixed = Config.fractionMixed } = config
        const separator = fractionSeparator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        
        // Try to find fraction patterns that work with radix prefixes
        let fractionMatch = null
        
        if (fractionMixed) {
          // Look for mixed fractions like "0xF 1/0b11" or "1 1/2"
          const mixedRegex = new RegExp(`^\\s*(.+?)\\s+(.+?)\\s*${separator}\\s*(.+?)\\s*(?=\\s|$)`)
          fractionMatch = str.match(mixedRegex)
        }
        
        if (!fractionMatch) {
          // Look for simple fractions like "0xF/0b11" or "1/2"
          const simpleRegex = new RegExp(`^\\s*(.+?)\\s*${separator}\\s*(.+?)\\s*(?=\\s|$)`)
          fractionMatch = str.match(simpleRegex)
        }
        
        if (fractionMatch) {
          str = str.substring(fractionMatch[0].length)
          value = fractionValue
          
          // Continue parsing the remaining string for units
          str = str.trim()
          if (str) {
            const unitMatch = str.match(/^([a-zA-Z][a-zA-Z0-9°]*)/)
            if (unitMatch) {
              unit = unitMatch[1]
              str = str.substring(unitMatch[0].length)
            }
          }
        }
      }
    }
  }

  if (isNaN(value)) {
    if ( str.startsWith(infinityString) ) {
      str = str.substring(infinityString.length)
      value = Infinity
    } else {
      const regex = parseNumberRegex(config)
      match = regex.exec(str)
    }
  }

  if ( match ) {
    const [, parsedWhole = "", , parsedPointOrig = "", parsedFractional = ""  , parsedExponentOrig = "", parsedUnit = ""] = match || []
    let parsedPoint = parsedPointOrig
    let parsedExponent = parsedExponentOrig
    let mult = 1

    if ( parsedPoint && parsedPoint != "." ) {
      unit = parsedPoint
      parsedPoint = "."
    } else {
      unit = parsedUnit
    }

    let parsed = parsedWhole + parsedPoint + parsedFractional


    parsed = removeSeparators(parsed, separators)

    if (parsedExponent) {
      parsedExponent = parsedExponent.substring(scientificString.length)
      const factor = parseInt(parsedExponent)
      if (!isNaN(factor)) mult *= pow(10, factor)
    }

    if (metric && unit) {
      for (const prefix in metricScale) {
        if (prefix && unit.startsWith(prefix)) {
          mult *= metricScale[prefix]
          _metric = prefix
          unit = unit.substring(prefix.length)
          break
        }
      }
    }

    if (charset) parsed = applyCharset(parsed, charset, charsetStandard)
    value = parseFloatWithRadix(parsed, radix)
    value *= mult

    str = str.substring(match[0].length)
  }

  value *= sign

  if (isNaN(value)) value = nanValue


  return { prefix, value, unit, metric: _metric, remainder: str }
}



export function parseValue( value: unknown, config: NumerickConfig = {} ) : ParseResult {

  let result : ParseResult = {
    prefix: "",
    value: NaN,
    unit: "",
    metric: "",
    remainder: "",
    error: undefined
  }

  if ( typeof value === "number" ) {
    result.value = value
  } else if ( typeof value === "boolean" ) {
    result.value = value ? 1 : 0
  } else if ( typeof value === "string" ) {
    result = parseString( value, config )
  }

  return result
}



function parseFloatWithRadix(string: string, radix: number) {
  if (radix == 10) return parseFloat(string)

  // Bugs down below.
  const [integerPart, fractionalPart] = string.split(".")

  if (!radix || radix < 2 || radix > 36) return NaN

  let result = parseInt(integerPart, radix)
  let digits = 0
  if (fractionalPart) {
    for (; digits < fractionalPart.length; digits++) {
      const digit = parseInt(fractionalPart[digits], radix)
      result += (digit / Math.pow(radix, digits + 1)) * 1
    }
  }

  return result
}


