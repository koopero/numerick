import { NumerickConfig, ParseResult } from "./types"
import { Config, pointUnitEnable } from "./config"
import { isArray, pow, charsetStandard, applyCharset, regexEscape, charsetChars, alternation, embedRegex } from "./math"
import { cleanConfig } from "./clean"
import { MatchCharacter, MatchUnit } from "./types"
import { ScaleParse } from "./metric"
import { parseFractionMatch, fractionToNumber } from "./fraction"
import { parseRoman, RomanScale } from "./roman"

import { isRegex, isString } from "./math"

function matchReplaceCharacters( str:string, match:MatchCharacter, replace = "" ) {
  if ( isArray(match) ) {
    for ( const m of match as Array<string> ) {
      str = matchReplaceCharacters( str, m, replace )
    }
    return str
  } else if ( match instanceof RegExp ) {
    const flags = match.flags.indexOf("g") == -1 ? match.flags + "g" : match.flags
    return str.replace( new RegExp( match.source, flags ), replace )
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
  return matchReplaceCharacters( str, separators )
}

/**
 * Normalises the separators option: true means the defaults, false none.
 * The decimal point is never a separator.
 */
function separatorChars(separators: MatchCharacter, point: string): { chars: string[], patterns: RegExp[] } {
  if ( separators === true ) separators = Config.separators as MatchCharacter
  const chars: string[] = []
  const patterns: RegExp[] = []
  const add = ( item: unknown ) => {
    if ( isString(item) ) chars.push( ...Array.from(item as string) )
    else if ( isRegex(item) ) patterns.push( item as RegExp )
  }
  if ( isArray(separators) ) (separators as unknown[]).forEach( add )
  else add( separators )
  return { chars: chars.filter( (c) => c !== point ), patterns }
}


// A pattern for the unit option, wrapped in a group so alternatives stay together
function unitConfigToRegex( unitConfig: MatchUnit ): string {
  const source = ( item: MatchUnit ): string[] => {
    if ( isArray(item) ) return ( item as MatchUnit[] ).flatMap( source )
    // Surrounding spaces are for formatting ("5 kg"); parsing allows any
    if ( isString(item) ) return ( item as string ).trim() ? [ regexEscape( ( item as string ).trim() ) ] : []
    if ( isRegex(item) ) return [ embedRegex( item as RegExp ) ]
    return []
  }
  const alternatives = source( unitConfig )
  return alternatives.length ? `(?:${alternatives.join("|")})` : ""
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
    metric = Config.metric,
    metricScale = ScaleParse,
    pointUnit = Config.pointUnit,
    fractions = Config.fractions,
    fractionSeparator = Config.fractionSeparator,
  } = config





  const digits = charsetChars(charset).slice(0, radix)
  // The standard charset is case-insensitive: accept "FF" as well as "ff"
  if ( charset === charsetStandard && radix > 10 ) {
    digits.push( ...charsetChars(charsetStandard.toUpperCase()).slice(0, radix) )
  }
  const seps = separatorChars( separators, point )

  let pointReg = ""
  if ( pointUnit === true ) {
    pointReg = (pointUnitEnable as RegExp).source
  } else if ( isString(pointUnit) ) {
    pointReg = regexEscape(pointUnit as string)
  } else if ( isRegex(pointUnit) ) { 
    pointReg = embedRegex(pointUnit as RegExp)
  } else {
    pointReg = regexEscape(point)
  }

  // User patterns are embedded afresh at each use, so their named groups
  // get unique names and never clash
  const digitP = () => `(?:${[alternation([...digits, ...seps.chars]), ...seps.patterns.map( embedRegex )].filter(Boolean).join("|")})`

  // The exponent marker is case-insensitive ("1E3"), unless either case is a digit
  const scientificCases = [scientificString, scientificString.toLowerCase(), scientificString.toUpperCase()]
  const scientificReg =
    scientific && scientificCases.every( (c) => digits.indexOf(c) == -1 )
      ? `(?<exponent>(?:${alternation(scientificCases.filter( (c, i, all) => all.indexOf(c) == i ))})[\\-\\+]?\\d+)?`
      : ""


  // Metric prefixes are only read with metric on
  const metricReg = metric ? `(?:${alternation(Object.keys(metricScale).filter(Boolean))})?` : ""

  // With metric on, a bare prefix is a unit too ("5k" when unit is "m")
  const bareMetric = metric ? `|${alternation(Object.keys(metricScale).filter(Boolean))}` : ""
  
  // Add negative lookahead to prevent matching numbers followed by fraction separator and digits
  // when fractions are disabled (but allow numerical mischief when enabled!)
  let negativeLookahead = ""
  if (!fractions && radix === 10) {
    negativeLookahead = `(?!\\s*${regexEscape(fractionSeparator)}\\s*[0-9])`
  }
  
  // A number starts with a digit, or with the decimal point and a digit (".5")
  // The whole part is matched atomically (lookahead + backreference), so it
  // cannot backtrack to fewer digits to dodge the fraction lookahead
  const whole = `(?:(?=(?<whole>${digitP()}+))\\k<whole>|(?=${regexEscape(point)}${digitP()}))`
  // Named groups, since pointUnit and unit regexes may bring their own groups
  const source = `^${whole}(?:(?<point>${pointReg})(?<fraction>${digitP()}*))?${scientificReg}${negativeLookahead}\\s*(?<unit>${metricReg}${unitConfigToRegex(unit)}|${unitConfigToRegex(unit)}${bareMetric})?`

  return new RegExp(source)
}


export function parseString(str: string, config: NumerickConfig = {}): ParseResult {
  config = cleanConfig(config)
  // Strict parsing accepts a unit only when the unit option names one
  const strict = !!config.strict
  if ( strict && config.unit === undefined ) config = { ...config, unit: false }
  const {
    radixPrefix = Config.radixPrefix,
    separators = Config.separators,
    pointString = Config.pointString,
    negative = Config.negative,
    positive = Config.positive,
    metricScale = ScaleParse,
    nanValue = Config.nanValue,
    nanString = Config.nanString,
    scientificString = Config.scientificString,
    infinityString = Config.infinityString,
    charset,
    prefix:prefixConfig = Config.prefix,
    unit:unitConfig = Config.unit,
    fractions = Config.fractions,
    padString = Config.padString,
    roman = Config.roman,
    romanScale = Config.romanScale,
  } = config

  let { 
    radix = Config.radix,
    metric = Config.metric,
  } = config

  // Roman numerals use M, D and m for themselves, so metric prefixes are off
  if ( roman && metric ) {
    metric = false
    config = { ...config, metric }
  }


  let _metric = ""
  let unit = ""
  // const remainder = ""
  let prefix = ""
  let romanText = ""
  let radixPrefixed = false
  // Whether any number (digits, a fraction, a numeral, Infinity) was read
  let numberRead = false

  // The units the unit option names, if it names them as strings
  const units = isString(unitConfig)
    ? [( unitConfig as string ).trim()]
    : isArray(unitConfig) && (unitConfig as unknown[]).every(isString) ? ( unitConfig as string[] ).map( (u) => u.trim() ) : null

  // Reads a unit after a fraction or a Roman numeral
  const readUnit = () => {
    const unitReg = unitConfigToRegex( unitConfig )
    const unitMatch = unitReg && new RegExp( `^\\s*(?:${unitReg})` ).exec( str )
    if ( unitMatch && unitMatch[0].trim() ) {
      unit = unitMatch[0].trim()
      str = str.substring( unitMatch[0].length )
    }
  }

  const paddingReg = new RegExp(`^[\\s${regexEscape(padString)}]+`)
  str = str.replace(paddingReg, "")

  // Parsing is lenient: besides the configured signs, accept "+" and, when
  // the negative sign is "-", the Unicode minus sign (U+2212)
  const negatives = [ negative, negative === "-" ? "\u2212" : "" ].filter( Boolean )
  const positives = [ positive, "+" ].filter( (s) => s && negatives.indexOf(s) == -1 )

  const readSigns = () => {
    let sign = 1
    while ( true ) {
      const neg = negatives.find( (s) => str.startsWith(s) )
      if ( neg ) {
        sign = -sign
        str = str.substring(neg.length)
        continue
      }
      const pos = positives.find( (s) => str.startsWith(s) )
      if ( pos ) {
        str = str.substring(pos.length)
        continue
      }
      break
    }
    return sign
  }

  let sign = readSigns()
  str = str.replace(paddingReg, "")

  // Replace prefix
  if ( isRegex( prefixConfig ) ) {
    // Only a match at the start is a prefix
    // A copy without g or y, which would carry lastIndex between calls
    const re = prefixConfig as RegExp
    const match = new RegExp( re.source, re.flags.replace( /[gy]/g, "" ) ).exec(str)
    if ( match && match.index === 0 ) {
      prefix = match[0]
      str = str.substring(prefix.length)
    }
  } else if ( isArray( prefixConfig ) ) {
    // The longest matching entry wins, so "C$" beats "C"; only one is read
    const items = [ ...prefixConfig as Array<string> ].sort( (a, b) => b.length - a.length )
    const item = items.find( (item) => item && str.startsWith(item) )
    if ( item ) {
      prefix = item
      str = str.substring(item.length)
    }
  } else if ( isString( prefixConfig ) ) {
    if ( str.startsWith(prefixConfig as string) ) {
      prefix = prefixConfig as string
      str = str.substring(prefix.length)
    }
  }

  str = str.replace(paddingReg, "")

  // A sign may come before or after the prefix: "-$5", "$-5"
  sign *= readSigns()


  // Replace radixPrefix
  if (radixPrefix) {
    for (const item in radixPrefix) {
      if (item && str.startsWith(item)) {
        radix = radixPrefix[item]
        config = { ...config, radix }
        prefix += item
        radixPrefixed = true
        str = str.substring(item.length)
        // Leniently accept a sign after the radix prefix too ("0x-ff")
        sign *= readSigns()
        break
      }
    }
  }

  let match = null
  let value = NaN
  let fractionMatched = false

  // Try fraction parsing first if enabled (works with any radix for delicious numerical mischief)
  if (fractions) {
    // Each component is parsed with the master parser (without NaN replacement)
    // so radix prefixes, charsets and separators work inside fraction components.
    // Fractions are off for the parts, so parsing never recurses.
    // A part is a bare number: units, metric prefixes and strictness belong
    // to the fraction as a whole, so whatever follows the number is "rest"
    const parsePart = ( part: string ) => {
      const parsed = parseString( part, { ...config, nanValue: NaN, fractions: false, unit: false, metric: false, strict: false } )
      return { value: parsed.value, rest: parsed.remainder }
    }

    const fractionMatch = parseFractionMatch( str, config, parsePart )
    if ( fractionMatch ) {
      // The value may be NaN ("0/0"); it is still the fraction's value
      fractionMatched = true
      str = str.substring( fractionMatch.length )
      value = fractionToNumber( fractionMatch.result )

      numberRead = true
      // Continue parsing the remaining string for units
      str = str.trim()
      readUnit()
    }
  }

  if (isNaN(value) && !fractionMatched) {
    if ( str.startsWith(infinityString) ) {
      str = str.substring(infinityString.length)
      value = Infinity
      numberRead = true
      readUnit()
    } else if (
      roman && radix == 10 && !radixPrefixed &&
      // "NaN" is not N (nulla) followed by text: it stays NaN and round-trips
      !( nanString && str.startsWith(nanString) ) &&
      parseRoman( str, romanScale as RomanScale )
    ) {
      // A Roman numeral; otherwise digits are read as usual ("XII" or "12")
      const numeral = parseRoman( str, romanScale as RomanScale )!
      romanText = numeral.text
      value = numeral.value
      str = str.substring( romanText.length )
      numberRead = true
      readUnit()
    } else {
      const regex = parseNumberRegex(config)
      match = regex.exec(str)
    }
  }

  // Separators alone are not a number: "," is NaN, not 0
  if ( match ) {
    const seps = separatorChars( separators, pointString )
    const onlySeparators = ( part: string ) => !removeSeparators(
      seps.patterns.reduce( ( p, pattern ) => removeSeparators( p, pattern ), part ),
      seps.chars.join(""),
    )
    const groups = match.groups || {}
    if ( onlySeparators( groups.whole || "" ) && onlySeparators( groups.fraction || "" ) ) match = null
  }

  if ( match ) {
    const groups = match.groups || {}
    const parsedWhole = groups.whole || ""
    const parsedPoint = groups.point || ""
    const parsedFractional = groups.fraction || ""
    const parsedUnit = groups.unit || ""
    let parsedExponent = groups.exponent || ""
    let mult = 1

    // With pointUnit the "point" may be a unit ("3V3")
    unit = parsedPoint && parsedPoint != pointString ? parsedPoint : parsedUnit

    // Separators and the charset are handled per part, so neither can be
    // confused with the decimal point
    const seps = separatorChars( separators, pointString )
    const clean = ( part: string ) => {
      part = removeSeparators( part, seps.chars.join("") )
      for ( const pattern of seps.patterns ) part = removeSeparators( part, pattern )
      return charset ? applyCharset( part, charset, charsetStandard ) : part
    }
    const parsed = ( clean(parsedWhole) || "0" ) + ( parsedPoint ? "." + clean(parsedFractional) : "" )

    if (parsedExponent) {
      parsedExponent = parsedExponent.substring(scientificString.length)
      const factor = parseInt(parsedExponent)
      if (!isNaN(factor)) mult *= pow(10, factor)
    }

    numberRead = true
    // When the unit option names the units, an exact unit is not a prefix:
    // with unit "m", "5m" is 5 metres and "5mm" is 5 millimetres

    if (metric && unit && !(units && units.indexOf(unit) != -1)) {
      const prefixes = Object.keys(metricScale).sort( (a, b) => b.length - a.length )
      for (const prefix of prefixes) {
        const rest = unit.substring(prefix.length)
        if (prefix && unit.startsWith(prefix) && (!units || !rest || units.indexOf(rest) != -1)) {
          mult *= metricScale[prefix]
          _metric = prefix
          unit = unit.substring(prefix.length)
          break
        }
      }
    }

    value = parseFloatWithRadix(parsed, radix)
    value *= mult

    str = str.substring(match[0].length)
  }

  value *= sign

  if (isNaN(value)) value = nanValue


  // Strict parsing: the whole input must be one number, with a known unit
  let error: string | undefined
  if ( strict ) {
    if ( !numberRead ) error = "Not a number"
    else if ( str.trim() ) error = "Unexpected text"
    else if ( unit && units && units.indexOf(unit) == -1 ) error = "Unknown unit"
    if ( error ) value = nanValue
  }

  const result: ParseResult = { prefix, value, unit, metric: _metric, remainder: str }
  if ( error ) result.error = error
  if ( roman ) result.roman = romanText
  return result
}



export function parseValue( value: unknown, config: NumerickConfig = {} ) : ParseResult {
  config = cleanConfig(config)
  // Unwrap Number and String objects; bigints convert to numbers
  if ( value instanceof Number || value instanceof String ) value = value.valueOf()
  if ( typeof value === "bigint" ) value = Number( value )

  if ( typeof value === "string" ) return parseString( value, config )

  const { nanValue = Config.nanValue } = config
  let number = NaN
  if ( typeof value === "number" ) number = value
  else if ( typeof value === "boolean" ) number = value ? 1 : 0

  // What is not a number (null, an object, NaN itself) is nanValue, as a
  // string that fails to parse is
  if ( isNaN(number) ) number = nanValue

  return { prefix: "", value: number, unit: "", metric: "", remainder: "" }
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


