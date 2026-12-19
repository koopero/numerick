import { NumerickConfig, FractionResult, ConfigIssue, ParseResult } from "./types"
export type { NumerickConfig, FractionResult, ConfigIssue, ParseResult }
import { Config } from "./config"
import * as MetricScales from "./metric"

export const Metric = Object.freeze({ ...MetricScales })

import { ScaleStandard, ScaleAdditive, ScaleLower, ScaleVinculum } from "./roman"
import type { RomanScale } from "./roman"
export type { RomanScale }

export const Roman = Object.freeze({ ScaleStandard, ScaleAdditive, ScaleLower, ScaleVinculum })


import { normToNumber, numberToNorm, numberToNumber } from "./normal"
import { stringToNumber, numberToString, normToString, stringToNorm } from "./convert"
import { checkConfig } from "./checkConfig"
import { parseValue } from "./parse"
import { numberFormat } from "./format"

export {
  Config,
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

