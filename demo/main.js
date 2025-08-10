// Import numerick functions from parent directory
import { 
    stringToNumber, 
    numberToString, 
    parseValue, 
    numberFormat,
    numberToNorm,
    normToNumber,
    stringToNorm,
    normToString
} from '../dist/module.js';

// Example configurations for common use cases
const examples = {
    // Parsing examples
    'simple-fraction': {
        type: 'parsing',
        input: '3/4',
        config: { fractions: true },
        description: 'Basic fraction parsing'
    },
    'mixed-fraction': {
        type: 'parsing',
        input: '2 1/2',
        config: { fractions: true, fractionMixed: true },
        description: 'Mixed number with whole and fractional parts'
    },
    'hex-numbers': {
        type: 'parsing',
        input: '0xFF',
        config: { radixPrefix: true },
        description: 'Hexadecimal numbers with 0x prefix'
    },
    'scientific': {
        type: 'parsing',
        input: '1.23e-4',
        config: { scientific: true },
        description: 'Scientific notation for very small/large numbers'
    },
    'percentage': {
        type: 'parsing',
        input: '85%',
        config: { unit: '%' },
        description: 'Percentage values with unit parsing'
    },
    
    // Formatting examples
    'format-fraction': {
        type: 'formatting',
        number: 0.75,
        config: { fractions: true },
        description: 'Convert decimals to fractions'
    },
    'format-hex': {
        type: 'formatting',
        number: 255,
        config: { radix: 16, radixPrefix: true },
        description: 'Convert to hexadecimal'
    },
    'format-precision': {
        type: 'formatting',
        number: 3.14159,
        config: { precision: 2 },
        description: 'Control decimal places'
    },
    'format-padding': {
        type: 'formatting',
        number: 42,
        config: { length: 4, padZero: true },
        description: 'Pad with leading zeros'
    },
    'format-units': {
        type: 'formatting',
        number: 0.85,
        config: { unit: '%', min: 0, max: 1 },
        description: 'Add unit suffixes'
    }
};

// State management
let currentConfig = {
    // Parsing options
    radix: 10,
    charset: '',
    radixPrefix: { '0x': 16, '0b': 2, '0o': 8 },
    metric: false,
    scientific: true,
    
    // Formatting options
    precision: 1,
    separator: '',
    unit: '',
    positive: '',
    padStart: false,
    length: 0,
    
    // Fraction options
    fractions: true,
    fractionMixed: true,
    fractionImproper: false,
    fractionSeparator: '/',
    fractionTolerance: 0.01,
    fractionDenominators: [2, 3, 4, 5, 8, 16, 32, 64],
    
    // Normalization options
    min: 0,
    max: 100,
    origin: 0,
    expo: 0,
    deadzone: 0,
    logarithmic: false,
    clamp: false
};

// DOM elements
const inputString = document.getElementById('input-string');
const formatNumber = document.getElementById('format-number');
const parsedValue = document.getElementById('parsed-value');
const formattedString = document.getElementById('formatted-string');
const normalizedValue = document.getElementById('normalized-value');
const normFormatted = document.getElementById('norm-formatted');
const formatParts = document.getElementById('format-parts');
const parseDetails = document.getElementById('parse-details');
const normSlider = document.getElementById('norm-slider');
const normDisplay = document.getElementById('norm-display');
const normToNumberDisplay = document.getElementById('norm-to-number');

// Initialize the demo
document.addEventListener('DOMContentLoaded', () => {
    initializeTabs();
    initializeConfigInputs();
    initializeExamples();
    initializeNormalizationSlider();
    updateOutput();
    
    // Listen for input changes
    inputString.addEventListener('input', updateParsingOutput);
    formatNumber.addEventListener('input', updateFormattingOutput);
    
    // Listen for config changes
    document.querySelectorAll('.config-group input').forEach(input => {
        input.addEventListener('change', handleConfigChange);
        input.addEventListener('input', handleConfigChange);
    });
});

function initializeTabs() {
    const tabBtns = document.querySelectorAll('.demo-tabs .tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    const exampleTabs = document.querySelectorAll('.examples-tab-content');
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.dataset.tab;
            
            // Update tab buttons
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            // Update tab contents
            tabContents.forEach(content => {
                content.classList.remove('active');
                if (content.id === `${targetTab}-tab`) {
                    content.classList.add('active');
                }
            });
            
            // Update example tabs
            exampleTabs.forEach(exampleTab => {
                exampleTab.classList.remove('active');
                if (exampleTab.id === `${targetTab}-examples`) {
                    exampleTab.classList.add('active');
                }
            });
        });
    });
}

function initializeNormalizationSlider() {
    normSlider.addEventListener('input', () => {
        const normValue = parseFloat(normSlider.value);
        normDisplay.textContent = normValue.toFixed(2);
        
        try {
            const cleanConfig = getCleanConfig();
            const numberValue = normToNumber(normValue, cleanConfig);
            normToNumberDisplay.textContent = numberValue.toFixed(2);
            
            // Update the formatting input field
            formatNumber.value = numberValue;
            updateFormattingOutput();
        } catch (error) {
            normToNumberDisplay.textContent = 'Error';
        }
    });
    
    // Initialize display
    const initialNorm = parseFloat(normSlider.value);
    normDisplay.textContent = initialNorm.toFixed(2);
    
    try {
        const cleanConfig = getCleanConfig();
        const numberValue = normToNumber(initialNorm, cleanConfig);
        normToNumberDisplay.textContent = numberValue.toFixed(2);
        
        // Initialize the formatting input field
        formatNumber.value = numberValue;
        updateFormattingOutput();
    } catch (error) {
        normToNumberDisplay.textContent = 'Error';
    }
}

function initializeConfigInputs() {
    // Set initial values from currentConfig using actual API keys
    Object.keys(currentConfig).forEach(key => {
        const input = document.getElementById(key);
        if (input) {
            const value = currentConfig[key];
            
            if (input.type === 'checkbox') {
                input.checked = Boolean(value);
            } else if (input.type === 'number') {
                input.value = Number(value);
            } else if (Array.isArray(value)) {
                input.value = value.join(',');
            } else if (typeof value === 'object' && value !== null) {
                // Skip complex objects like radixPrefix for now
            } else {
                input.value = String(value);
            }
        }
    });
    
    // Special handling for radix prefix checkbox
    const radixPrefixInput = document.getElementById('radixPrefix');
    if (radixPrefixInput) {
        radixPrefixInput.checked = Boolean(currentConfig.radixPrefix);
    }
}

function initializeExamples() {
    const exampleCards = document.querySelectorAll('.example-card');
    
    exampleCards.forEach(card => {
        card.addEventListener('click', () => {
            const exampleKey = card.dataset.example;
            const exampleType = card.dataset.type;
            const example = examples[exampleKey];
            
            if (example) {
                // Update config
                currentConfig = { ...currentConfig, ...example.config };
                
                if (example.type === 'parsing') {
                    // Switch to parsing tab if not already active
                    const parsingTab = document.querySelector('[data-tab="parsing"]');
                    if (!parsingTab.classList.contains('active')) {
                        parsingTab.click();
                    }
                    
                    // Update parsing input
                    inputString.value = example.input;
                    updateParsingOutput();
                } else if (example.type === 'formatting') {
                    // Switch to formatting tab if not already active
                    const formattingTab = document.querySelector('[data-tab="formatting"]');
                    if (!formattingTab.classList.contains('active')) {
                        formattingTab.click();
                    }
                    
                    // Update formatting input
                    formatNumber.value = example.number;
                    updateFormattingOutput();
                }
                
                // Update UI
                updateConfigUI();
                
                // Highlight active example within the same type
                const typeCards = document.querySelectorAll(`[data-type="${exampleType}"]`);
                typeCards.forEach(c => c.classList.remove('active'));
                card.classList.add('active');
            }
        });
    });
}

function handleConfigChange(event) {
    const input = event.target;
    const key = input.id;
    
    let value;
    
    if (input.type === 'checkbox') {
        value = input.checked;
        
        // Special handling for radix prefix
        if (key === 'radixPrefix') {
            value = value ? { '0x': 16, '0b': 2, '0o': 8 } : false;
        }
    } else if (input.type === 'number') {
        value = parseFloat(input.value) || 0;
    } else if (key === 'fractionDenominators') {
        value = input.value.split(',').map(n => parseInt(n.trim())).filter(n => !isNaN(n));
    } else {
        value = input.value;
    }
    
    currentConfig[key] = value;
    updateOutput();
    
    // Update normalization slider if normalization config changed
    if (['min', 'max', 'origin', 'expo', 'deadzone', 'logarithmic', 'clamp'].includes(key)) {
        initializeNormalizationSlider();
    }
}

function updateConfigUI() {
    Object.keys(currentConfig).forEach(key => {
        const input = document.getElementById(key);
        if (input) {
            const value = currentConfig[key];
            
            if (input.type === 'checkbox') {
                input.checked = Boolean(value);
            } else if (input.type === 'number') {
                input.value = Number(value);
            } else if (Array.isArray(value)) {
                input.value = value.join(',');
            } else if (typeof value === 'object' && value !== null) {
                // Skip complex objects
            } else {
                input.value = String(value);
            }
        }
    });
    
    // Special handling for radix prefix
    const radixPrefixInput = document.getElementById('radixPrefix');
    if (radixPrefixInput) {
        radixPrefixInput.checked = Boolean(currentConfig.radixPrefix);
    }
    
    // Update normalization slider
    initializeNormalizationSlider();
}

function updateParsingOutput() {
    const input = inputString.value.trim();
    
    if (!input) {
        clearParsingOutput();
        return;
    }
    
    try {
        // Add updating animation
        document.querySelector('.demo-section').classList.add('updating');
        
        // Clean config for API calls
        const cleanConfig = getCleanConfig();
        
        // Parse the input
        const parsed = stringToNumber(input, cleanConfig);
        const parseResult = parseValue(input, cleanConfig);
        
        // Calculate normalized value
        let normalized = 'N/A';
        if (!isNaN(parsed)) {
            try {
                normalized = numberToNorm(parsed, cleanConfig).toFixed(4);
            } catch (e) {
                normalized = 'Error';
            }
        }
        
        // Update parsing output displays
        updateParsingDisplay(parsed, normalized);
        updateParseDetails(parseResult, parsed, cleanConfig);
        
        // Remove updating animation
        setTimeout(() => {
            document.querySelector('.demo-section').classList.remove('updating');
        }, 300);
        
    } catch (error) {
        showParsingError(error.message);
    }
}

function updateFormattingOutput() {
    const number = parseFloat(formatNumber.value);
    
    if (isNaN(number)) {
        clearFormattingOutput();
        return;
    }
    
    try {
        // Add updating animation
        document.querySelector('.demo-section').classList.add('updating');
        
        // Clean config for API calls
        const cleanConfig = getCleanConfig();
        
        // Format the number
        const formatted = numberToString(number, cleanConfig);
        
        // Format normalized value
        let normFormattedValue = 'N/A';
        try {
            const norm = numberToNorm(number, cleanConfig);
            normFormattedValue = normToString(norm, cleanConfig);
        } catch (e) {
            normFormattedValue = 'Error';
        }
        
        // Update formatting output displays
        updateFormattingDisplay(formatted, normFormattedValue);
        updateFormatBreakdown(number, cleanConfig);
        
        // Remove updating animation
        setTimeout(() => {
            document.querySelector('.demo-section').classList.remove('updating');
        }, 300);
        
    } catch (error) {
        showFormattingError(error.message);
    }
}

function updateOutput() {
    updateParsingOutput();
    updateFormattingOutput();
}

function getCleanConfig() {
    const config = { ...currentConfig };
    
    // Remove empty strings and convert to appropriate types
    Object.keys(config).forEach(key => {
        if (config[key] === '') {
            delete config[key];
        }
    });
    
    return config;
}

function updateParsingDisplay(parsed, normalized) {
    parsedValue.textContent = isNaN(parsed) ? 'NaN' : parsed.toString();
    parsedValue.className = `output-value ${isNaN(parsed) ? 'error' : 'success'}`;
    
    normalizedValue.textContent = normalized;
    normalizedValue.className = `output-value ${normalized === 'Error' ? 'error' : 'success'}`;
}

function updateFormattingDisplay(formatted, normFormattedValue) {
    formattedString.textContent = formatted;
    formattedString.className = 'output-value success';
    
    normFormatted.textContent = normFormattedValue;
    normFormatted.className = `output-value ${normFormattedValue === 'Error' ? 'error' : 'success'}`;
}

function updateFormatBreakdown(value, config) {
    if (isNaN(value)) {
        formatParts.innerHTML = '<span class="error">Cannot format NaN</span>';
        return;
    }
    
    try {
        const parts = numberFormat(value, config);
        const labels = ['prefix', 'sign', 'nan', 'whole', 'point', 'fract', 'fraction', 'multiplier', 'exponent', 'unit'];
        
        formatParts.innerHTML = '';
        
        parts.forEach((part, index) => {
            const partElement = document.createElement('div');
            partElement.className = `format-part ${part === '' ? 'empty' : ''}`;
            
            const labelElement = document.createElement('div');
            labelElement.className = 'label';
            labelElement.textContent = labels[index];
            
            const valueElement = document.createElement('div');
            valueElement.className = 'value';
            valueElement.textContent = part === '' ? '∅' : part;
            
            partElement.appendChild(labelElement);
            partElement.appendChild(valueElement);
            formatParts.appendChild(partElement);
        });
    } catch (error) {
        formatParts.innerHTML = `<span class="error">Format error: ${error.message}</span>`;
    }
}

function updateParseDetails(parseResult, parsedValue, config) {
    const details = {
        'Input String': inputString.value,
        'Configuration': cleanConfigForDisplay(config),
        'Parse Result': parseResult,
        'Parsed Value': parsedValue,
        'Type': typeof parsedValue,
        'Is Valid': !isNaN(parsedValue)
    };
    
    // Add normalization details if applicable
    if (!isNaN(parsedValue)) {
        try {
            const norm = numberToNorm(parsedValue, config);
            const backToValue = normToNumber(norm, config);
            
            details['Normalization'] = {
                'To Normalized (0-1)': norm,
                'Back to Value': backToValue,
                'Round-trip Error': Math.abs(parsedValue - backToValue)
            };
        } catch (e) {
            details['Normalization'] = `Error: ${e.message}`;
        }
    }
    
    parseDetails.innerHTML = `<pre>${JSON.stringify(details, null, 2)}</pre>`;
}

function cleanConfigForDisplay(config) {
    const clean = { ...config };
    
    // Remove default values to reduce noise
    Object.keys(clean).forEach(key => {
        if (clean[key] === '' || 
            clean[key] === 0 || 
            clean[key] === false ||
            (Array.isArray(clean[key]) && clean[key].length === 0)) {
            delete clean[key];
        }
    });
    
    return clean;
}

function clearParsingOutput() {
    parsedValue.textContent = '—';
    parsedValue.className = 'output-value';
    
    normalizedValue.textContent = '—';
    normalizedValue.className = 'output-value';
    
    parseDetails.innerHTML = '<pre>Enter a value to see parse details</pre>';
}

function clearFormattingOutput() {
    formattedString.textContent = '—';
    formattedString.className = 'output-value';
    
    normFormatted.textContent = '—';
    normFormatted.className = 'output-value';
    
    formatParts.innerHTML = '<span>Enter a number to see format breakdown</span>';
}

function clearOutput() {
    clearParsingOutput();
    clearFormattingOutput();
}

function showParsingError(message) {
    parsedValue.textContent = 'Error';
    parsedValue.className = 'output-value error';
    
    normalizedValue.textContent = 'Error';
    normalizedValue.className = 'output-value error';
    
    parseDetails.innerHTML = `<pre class="error">Error: ${message}</pre>`;
    
    document.querySelector('.demo-section').classList.remove('updating');
}

function showFormattingError(message) {
    formattedString.textContent = 'Error';
    formattedString.className = 'output-value error';
    
    normFormatted.textContent = 'Error';
    normFormatted.className = 'output-value error';
    
    formatParts.innerHTML = `<span class="error">${message}</span>`;
    
    document.querySelector('.demo-section').classList.remove('updating');
}

function showError(message) {
    showParsingError(message);
    showFormattingError(message);
}

// Add some helpful keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + Enter to focus input
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        inputString.focus();
        inputString.select();
    }
});

// Export functions for debugging in console
window.numerickDemo = {
    stringToNumber,
    numberToString,
    parseValue,
    numberFormat,
    numberToNorm,
    normToNumber,
    stringToNorm,
    normToString,
    currentConfig,
    examples
};