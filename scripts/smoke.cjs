// Checks the built package on older Node versions than the tooling runs on,
// to back the engines field. Run after npm run build: node scripts/smoke.cjs
const assert = require("assert")
const path = require("path")
const n = require(path.join(__dirname, "../dist/index.cjs"))

const checks = [
  [n.numberToString(1234.5678), "1234.5678"],
  [n.numberToString(4700, { metric: true, pointUnit: true }), "4k7"],
  [n.numberToString(1994, { roman: true }), "MCMXCIV"],
  [n.stringToNumber("MCMXCIV", { roman: true }), 1994],
  [n.stringToNumber("\u216b", { roman: true }), 12],
  [n.numberToString(5000, { roman: true, romanScale: n.Roman.ScaleVinculum }), "V\u0305"],
  [n.numberToString(0.75, { fractions: true }), "3/4"],
  [n.stringToNumber("0x-ff"), -255],
  [n.stringToNumber("1\u202f234,5", { pointString: "," }), 1234.5],
  [n.stringToNumber("1.5k", { metric: true }), 1500],
  [n.numberToString(1e-5, { scientific: true }), "1e-5"],
  [n.numberToString(255, { radix: 16, radixPrefix: { "0x": 16 } }), "0xff"],
  [n.normToNumber(0.5, { min: 0, max: 10 }), 5],
  [n.numberFormat(-1234.5, { prefix: "$" }).join("|"), "|-|$||1234|.|5||||"],
  [n.checkConfig({ radixx: 1 }).length, 1],
  [Object.isFrozen(n.Config), true],
  [n.stringToNumber("\u{1F600}\u{1F601}", { radix: 3, charset: "\u{1F600}\u{1F601}\u{1F602}" }), 1],
]

for (const [actual, expected] of checks) assert.strictEqual(actual, expected)

import(path.join(__dirname, "../dist/index.mjs")).then((esm) => {
  assert.strictEqual(esm.numberToString(1994, { roman: true }), "MCMXCIV")
  console.log(`smoke: ${checks.length + 1} checks passed on Node ${process.version}`)
})
