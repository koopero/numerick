# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

### Testing
- `npm test` - Run all tests using Jest
- `npm run test-watch` - Run tests in watch mode for development

### Code Quality
- `npm run lint` - Run ESLint on src and test directories
- `npm run prettier` - Format code with Prettier

### Building
- `npm run build` - Build the project using Parcel (outputs to dist/)
- `npm run clean` - Remove build artifacts (dist/, .parcel-cache)

## Project Architecture

**numerick** is a TypeScript library for bidirectional conversion between human-readable number strings and JavaScript numbers. The architecture is modular with clear separation of concerns:

### Core Modules

- **`src/index.ts`** - Main entry point, exports all public APIs
- **`src/types.ts`** - TypeScript type definitions, especially `NumerickConfig`
- **`src/config.ts`** - Configuration management and defaults
- **`src/convert.ts`** - Main conversion functions (`stringToNumber`, `numberToString`, `normToString`, `stringToNorm`)
- **`src/normal.ts`** - Normalization functions (`normToNumber`, `numberToNorm`) for mapping values to 0-1 range
- **`src/parse.ts`** - Low-level parsing utilities, including `parseValue`
- **`src/format.ts`** - Number formatting utilities, including `numberFormat` for detailed formatting
- **`src/fraction.ts`** - Fraction parsing, formatting and quantization (mixed, proper, improper fractions)
- **`src/math.ts`** - Mathematical utilities and helpers
- **`src/metric.ts`** - Metric prefix handling (k, M, G, Ki, Mi, Gi, etc.)
- **`src/checkConfig.ts`** - Configuration validation

### Key Design Patterns

1. **Configuration-Driven**: All functions accept an optional `NumerickConfig` object that controls parsing/formatting behavior
2. **Bidirectional Operations**: Most operations are reversible (e.g., `stringToNumber` ↔ `numberToString`)
3. **Modular Architecture**: Each module handles a specific aspect (parsing, formatting, metrics, normalization)
4. **Type Safety**: Full TypeScript support with comprehensive type definitions

### Testing Strategy

- Tests are in `test/` directory with `.test.ts` extension
- Uses Jest testing framework with TypeScript support
- Test files mirror the source structure and focus on:
  - Configuration validation (`config.*.test.ts`)
  - Core functionality (`numeric.test.ts`, `parse.test.ts`)
  - Edge cases and error handling
  - README examples verification (`readme.test.ts`)

### Build System

- **Parcel** for building and bundling
- **TypeScript** compilation with declaration files
- **ESLint** for code linting
- **Prettier** for code formatting
- Outputs: CommonJS (`dist/index.js`), ES modules (`dist/module.js`), and TypeScript declarations (`dist/index.d.ts`)

### Workflow Directory

The `workflow/` directory contains `.tpy` files for automated documentation and code analysis tasks using various AI models. These are not part of the main codebase but are used for project maintenance and improvement.

## Key Concepts

- **Metric Scales**: Support for both standard (k, M, G) and binary (Ki, Mi, Gi) metric prefixes
- **Normalization**: Converting values to/from 0-1 range with support for exponential scaling, deadzones, and custom origins
- **Flexible Parsing**: Handles various number formats, radix, separators, scientific notation
- **Detailed Formatting**: `numberFormat` returns array of formatted parts for custom rendering (useful for HTML/React)
- **Configuration Validation**: `checkConfig` ensures configuration objects are valid and warns about potential issues