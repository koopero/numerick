import { readFileSync } from "fs"
import { join } from "path"
import * as numerick from "../src"
import { stringToNumber, numberToString, normToNumber, numberToNorm } from "../src"
import { ScaleAscii } from "../src/metric"

describe("examples from readme", () => {
  test("Parsing", () => {
    expect(stringToNumber("1.234k", { metric: true })).toBe(1234)
    expect(stringToNumber("1110.01", { radix: 2 })).toBe(14.25)
  })
  test("Formatting", () => {
    expect(
      numberToString(1234, {
        separator: ",",
        padStart: true,
        length: 8,
        unit: "u",
      })
    ).toBe("  1,234u")
  })

  test("Normalized Numbers", () => {
    const range = { min: -200, max: 200, expo: 1 }

    expect(normToNumber(0, range)).toBe(-200)
    expect(normToNumber(0.25, range)).toBe(-50)
    expect(normToNumber(0.5, range)).toBe(0)
    expect(normToNumber(0.75, range)).toBe(50)
    expect(normToNumber(1, range)).toBe(200)

    expect(numberToNorm(50, range)).toBe(0.75)
  })

  test("Metric", () => {
    // Read number with metric notation.
    expect(stringToNumber("1M", { metric: true })).toBe(1e6)
    expect(stringToNumber("1m", { metric: true })).toBe(1e-3)

    // Format numbers to metric
    expect(numberToString(1e-3, { metric: true })).toBe("1m")
    expect(numberToString(1e-6, { metric: true })).toBe("1μ")

    // Optionally, avoid using the μ character
    expect(
      numberToString(1e-6, { metric: true, metricScale: ScaleAscii })
    ).toBe("1u") // Use only a given range within metric scale

    expect(
      numberToString(1e-3, { metric: true, metricMin: 1, metricMax: 1000 })
    ).toBe("0.001")
    expect(
      numberToString(1e3, { metric: true, metricMin: 1, metricMax: 1000 })
    ).toBe("1k")
    expect(
      numberToString(1e6, { metric: true, metricMin: 1, metricMax: 1000 })
    ).toBe("1000k")
  })
})

// Every `expression == expected` line in the README's javascript code blocks
// is evaluated against the library, so the documentation cannot drift.
describe("README code blocks", () => {
  const lines = readFileSync(join(__dirname, "../README.md"), "utf8").split("\n")
  const blocks: { start: number; lines: [number, string][] }[] = []
  let current: { start: number; lines: [number, string][] } | null = null
  lines.forEach((line, index) => {
    if (line.startsWith("```")) {
      if (current) {
        blocks.push(current)
        current = null
      } else if (line === "```javascript") {
        current = { start: index + 1, lines: [] }
      } else {
        current = { start: -1, lines: [] }
      }
    } else if (current) {
      current.lines.push([index + 1, line])
    }
  })

  for (const block of blocks.filter((b) => b.start > 0)) {
    test(`block at README.md:${block.start}`, () => {
      const checks: { line: number; actual: unknown; expected: unknown; literal: string }[] = []
      let source = ""
      for (const [lineNumber, line] of block.lines) {
        if (/^\s*import /.test(line)) continue
        const match = line.match(/^\s*([^/\s].*?)\s+==\s+(.+?);?\s*(\/\/.*)?$/)
        if (match && !/^\s*(const|let)\s/.test(line)) {
          source += `__check(${lineNumber}, ${match[1]}, ${match[2]}, ${JSON.stringify(match[2])});\n`
        } else {
          source += line + "\n"
        }
      }
      const api = { ...numerick }
      new Function(...Object.keys(api), "__check", source)(
        ...Object.values(api),
        (line: number, actual: unknown, expected: unknown, literal: string) =>
          checks.push({ line, actual, expected, literal })
      )
      expect(checks.length).toBeGreaterThan(0)
      for (const { line, actual, expected, literal } of checks) {
        const where = `README.md:${line}`
        if (typeof expected === "number" && Number.isFinite(expected) && !Number.isInteger(expected)) {
          // Allow for numbers written with fewer decimals than the result
          const decimals = (literal.split(".")[1] || "").length
          expect({ where, ok: Math.abs((actual as number) - expected) <= 0.5 * 10 ** -decimals, actual }).toEqual({ where, ok: true, actual })
        } else {
          expect({ where, actual }).toEqual({ where, actual: expected })
        }
      }
    })
  }
})
