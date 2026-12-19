import { Metric, numberToString } from "../src"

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
})
