# Numerick Interactive Demo 🎪

An interactive playground for the numerick library featuring live configuration editing and examples of numerical mischief!

## Features

- **Live Configuration**: Edit all numerick config options in real-time
- **Interactive Examples**: Click example cards to see different scenarios
- **Format Breakdown**: Visual breakdown of number formatting components
- **Parse Details**: Detailed parsing information and normalization data
- **Mischievous Examples**: Cross-radix fractions, emoji number systems, and more!

## Quick Start

```bash
# From the numerick root directory
npm run demo
```

This will:
1. Build the main numerick library
2. Install demo dependencies
3. Start the development server at http://localhost:3000

## Manual Setup

If you want to run the demo independently:

```bash
cd demo
npm install
npm run dev
```

## Building for Production

```bash
# From numerick root
npm run demo:build

# Or from demo directory
npm run build
```

## Demo Sections

### 1. Input/Output Panel
- **Input String**: Enter any number string to parse
- **Parsed Value**: Shows the numeric result
- **Formatted String**: Shows the formatted output
- **Normalized Value**: Shows the 0-1 normalized value

### 2. Configuration Tabs

#### Parsing Tab
- Radix (number base)
- Custom charset
- Radix prefixes (0x, 0b, 0o)
- Metric prefixes
- Scientific notation

#### Formatting Tab
- Precision control
- Digit separators
- Units and signs
- Padding options

#### Fractions Tab
- Enable/disable fractions
- Mixed vs improper fractions
- Custom separators
- Tolerance and denominators

#### Normalization Tab
- Min/max range
- Origin point
- Exponential scaling
- Deadzone and clamping

### 3. Example Gallery
Click any example card to instantly load:
- **Cross-Radix Fractions**: `0xf/0b11` (hex/binary)
- **DNA System**: `GC/AT` (ATGC base-4)
- **Musical Notes**: `D/C` (ABCDEFG base-7)
- **Card Suits**: `♦ ♥/♣` (suits base-4)
- **ASCII Art**: `#/.#` (binary art)
- **Normalized**: Range scaling examples

### 4. Technical Details
- Complete parse result breakdown
- Round-trip normalization testing
- Configuration object display
- Error handling and validation

## Keyboard Shortcuts

- **Ctrl/Cmd + Enter**: Focus and select input field

## Development

The demo uses:
- **Vite** for fast development and building
- **Vanilla JavaScript** for simplicity
- **CSS Grid/Flexbox** for responsive layout
- **ES6 Modules** for clean imports

## Browser Compatibility

Works in all modern browsers that support:
- ES6 modules
- CSS Grid
- Fetch API

## Contributing

The demo is designed to showcase all numerick features. When adding new functionality to the main library, consider adding corresponding examples and config options to the demo!