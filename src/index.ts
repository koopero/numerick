import { NumerickConfig, FractionResult } from "./types"
export type { NumerickConfig, FractionResult }
import { Config } from "./config"
import * as Metric from "./metric"


import { normToNumber, numberToNorm, numberToNumber } from "./normal"
import { stringToNumber, numberToString, normToString, stringToNorm } from "./convert"
import { checkConfig } from "./checkConfig"
import { parseValue } from "./parse"
import { numberFormat } from "./format"

export {
  Config,
  Metric,
  numberToNorm,
  stringToNumber,
  numberToString,
  numberToNumber,
  normToNumber,
  checkConfig,
  parseValue,
  normToString,
  stringToNorm,
  numberFormat,
}

