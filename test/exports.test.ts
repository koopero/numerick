import { Metric, Roman, numberToString } from "../src"

describe("exports", () => {
  test("Metric scales are exported", () => {
    expect(Object.keys(Metric).sort()).toEqual([
      "ScaleAscii",
      "ScaleBinary",
      "ScaleBinaryParse",
      "ScaleBinaryShort",
      "ScaleFormat",
      "ScaleParse",
    ])
    expect(numberToString(4096, { metric: true, metricScale: Metric.ScaleBinary })).toBe("4Ki")
  })

  test("Roman scales are exported", () => {
    expect(Object.keys(Roman).sort()).toEqual(["ScaleAdditive", "ScaleLower", "ScaleStandard", "ScaleVinculum"])
    expect(numberToString(1994, { roman: true, romanScale: Roman.ScaleLower })).toBe("mcmxciv")
  })
})
