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

  test("built-in scales are frozen", () => {
    expect(Object.isFrozen(Metric)).toBe(true)
    expect(Object.isFrozen(Roman)).toBe(true)
    for (const scale of [...Object.values(Metric), ...Object.values(Roman)]) expect(Object.isFrozen(scale)).toBe(true)
    expect(() => {
      ;(Metric.ScaleFormat as { [key: string]: number }).k = 1024
    }).toThrow(TypeError)
    expect(numberToString(1000, { metric: true })).toBe("1k")
    // A copy can be changed
    const scale = { ...Metric.ScaleFormat, k: 1024 }
    expect(numberToString(2048, { metric: true, metricScale: scale })).toBe("2k")
  })

  test("Roman scales are exported", () => {
    expect(Object.keys(Roman).sort()).toEqual(["ScaleAdditive", "ScaleLower", "ScaleStandard", "ScaleVinculum"])
    expect(numberToString(1994, { roman: true, romanScale: Roman.ScaleLower })).toBe("mcmxciv")
  })
})
