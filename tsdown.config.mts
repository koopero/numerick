import { defineConfig } from "tsdown"

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  // No Node APIs are used, so the output works in browsers too
  platform: "neutral",
  target: "es2020",
  fixedExtension: true,
  dts: true,
  sourcemap: false,
  // Keep package.json "main", "module", "types" and "exports" in sync with the output
  exports: true,
  publint: true,
  attw: { profile: "node16" },
})
