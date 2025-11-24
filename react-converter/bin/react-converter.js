#!/usr/bin/env node

/**
 * React Converter CLI
 * Converts React JSX/TSX components to standalone HTML files
 *
 * Usage:
 *   npx react-converter input.jsx -o output.html
 *   npx react-converter src/*.jsx --outdir dist/
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Parse command line arguments
function parseArgs(args) {
  const options = {
    input: [],
    output: null,
    outdir: null,
    minify: false,
    cdn: true,
    watch: false,
    help: false,
    verbose: false
  }

  let i = 0
  while (i < args.length) {
    const arg = args[i]

    switch (arg) {
      case '-o':
      case '--output':
        options.output = args[++i]
        break
      case '--outdir':
        options.outdir = args[++i]
        break
      case '-m':
      case '--minify':
        options.minify = true
        break
      case '--inline':
        options.cdn = false
        break
      case '-w':
      case '--watch':
        options.watch = true
        break
      case '-v':
      case '--verbose':
        options.verbose = true
        break
      case '-h':
      case '--help':
        options.help = true
        break
      default:
        if (!arg.startsWith('-')) {
          options.input.push(arg)
        }
    }
    i++
  }

  return options
}

// Show help
function showHelp() {
  console.log(`
React Converter CLI - Convert JSX/TSX to standalone HTML

Usage:
  react-converter <input> [options]

Arguments:
  input                 Input file(s) - JSX, TSX, JS, or TS

Options:
  -o, --output <file>   Output file (for single input)
  --outdir <dir>        Output directory (for multiple inputs)
  -m, --minify          Minify the output
  --inline              Bundle React inline (default: use CDN)
  -w, --watch           Watch for changes
  -v, --verbose         Verbose output
  -h, --help            Show this help

Examples:
  react-converter App.jsx -o app.html
  react-converter src/*.jsx --outdir dist/
  react-converter Component.tsx -o component.html --minify
`)
}

// Transform React imports for browser use
function transformImportsForBrowser(code) {
  const hooks = []

  // Pattern 1: import { useState, useEffect } from 'react'
  const hooksOnlyMatch = code.match(/import\s+\{([^}]+)\}\s+from\s+['"]react['"]/)
  if (hooksOnlyMatch) {
    const hooksList = hooksOnlyMatch[1].split(',').map(h => h.trim())
    hooks.push(...hooksList)
  }

  // Pattern 2: import React, { useState, useEffect } from 'react'
  const reactWithHooksMatch = code.match(/import\s+React\s*,\s*\{([^}]+)\}\s+from\s+['"]react['"]/)
  if (reactWithHooksMatch) {
    const hooksList = reactWithHooksMatch[1].split(',').map(h => h.trim())
    hooks.push(...hooksList)
  }

  // Remove all React imports
  code = code.replace(/import\s+React\s*,\s*\{[^}]*\}\s+from\s+['"]react['"]\s*;?\n?/g, '')
  code = code.replace(/import\s+React\s+from\s+['"]react['"]\s*;?\n?/g, '')
  code = code.replace(/import\s+\{[^}]*\}\s+from\s+['"]react['"]\s*;?\n?/g, '')

  // Add hooks destructuring at the top
  if (hooks.length > 0) {
    const hooksDestructure = `const { ${hooks.join(', ')} } = React;\n\n`
    code = hooksDestructure + code
  }

  // Comment out other imports
  code = code.replace(
    /import\s+(\{[^}]+\}|\w+)\s+from\s+['"]([^'"]+)['"]\s*;?/g,
    '// Dependency: $2 ($1)'
  )

  return code
}

// Remove TypeScript annotations
function removeTypeAnnotations(code) {
  code = code.replace(/import\s+type\s+\{[^}]*\}\s+from\s+['"][^'"]+['"]\s*;?/g, '')
  code = code.replace(/interface\s+\w+\s*\{[^}]*\}/gs, '')
  code = code.replace(/type\s+\w+\s*=\s*[^;]+;/g, '')
  code = code.replace(/:\s*\w+(\[\])?(?=\s*[,)=])/g, '')
  code = code.replace(/<\w+(\s*,\s*\w+)*>(?=\s*\()/g, '')
  return code
}

// Transform exports
function transformExports(code) {
  let componentName = 'Component'

  // Find default export variable
  const defaultExportMatch = code.match(/export\s+default\s+(\w+)\s*;?/)
  if (defaultExportMatch) {
    componentName = defaultExportMatch[1]
    code = code.replace(/export\s+default\s+(\w+)\s*;?/g, `window.$1 = $1;`)
  }

  // Find export default function
  const defaultFuncMatch = code.match(/export\s+default\s+function\s+(\w+)/)
  if (defaultFuncMatch) {
    componentName = defaultFuncMatch[1]
    code = code.replace(/export\s+default\s+function\s+(\w+)/g, `function $1`)
    code += `\nwindow.${componentName} = ${componentName};`
  }

  // Transform named exports
  code = code.replace(/export\s+\{([^}]+)\}\s*;?/g, (match, names) => {
    return names.split(',').map(n => `window.${n.trim()} = ${n.trim()};`).join('\n')
  })

  // Transform export function/const
  code = code.replace(/export\s+function\s+(\w+)/g, 'function $1')
  code = code.replace(/export\s+const\s+(\w+)/g, 'const $1')

  return { code, componentName }
}

// Minify code (light minification)
function minifyCode(code) {
  // Remove comments
  code = code.replace(/\/\/(?!\s*Exported component:).*$/gm, '')
  code = code.replace(/\/\*[\s\S]*?\*\//g, '')

  // Trim lines and remove extra blank lines
  code = code.split('\n').map(line => line.trim()).filter(line => line).join('\n')
  code = code.replace(/\n{2,}/g, '\n')

  return code
}

// Convert a single file
function convertFile(inputPath, options) {
  const code = fs.readFileSync(inputPath, 'utf-8')
  const fileName = path.basename(inputPath, path.extname(inputPath))

  // Transform the code
  let result = removeTypeAnnotations(code)
  result = transformImportsForBrowser(result)
  const { code: transformedCode, componentName } = transformExports(result)

  // Add component marker
  result = `// Exported component: ${componentName}\n${transformedCode}`

  // Minify if requested
  if (options.minify) {
    result = minifyCode(result)
  }

  // Generate HTML
  const html = generateHTML(result, componentName, fileName, options)

  return { html, componentName, fileName }
}

// Generate HTML output
function generateHTML(code, componentName, fileName, options) {
  const reactVersion = '18'
  const reactMode = options.minify ? 'production.min' : 'development'

  return `<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${fileName} - React Component</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0;
            padding: 20px;
        }
        * { box-sizing: border-box; }
    </style>
</head>
<body>
    <div id="root"></div>

    <!-- React ${reactVersion} -->
    <script crossorigin src="https://unpkg.com/react@${reactVersion}/umd/react.${reactMode}.js"></script>
    <script crossorigin src="https://unpkg.com/react-dom@${reactVersion}/umd/react-dom.${reactMode}.js"></script>

    <!-- Babel Standalone for JSX -->
    <script src="https://unpkg.com/@babel/standalone@7.23.0/babel.min.js"></script>

    <!-- Component -->
    <script type="text/babel" data-presets="react">
    ${code}

    // Render component
    (function() {
        const Component = window['${componentName}'];
        if (Component) {
            const root = ReactDOM.createRoot(document.getElementById('root'));
            root.render(<Component />);
        } else {
            document.getElementById('root').innerHTML =
                '<p style="color: red;">Error: Component ${componentName} not found</p>';
        }
    })();
    </script>
</body>
</html>`
}

// Main function
function main() {
  const args = process.argv.slice(2)
  const options = parseArgs(args)

  if (options.help || options.input.length === 0) {
    showHelp()
    process.exit(options.help ? 0 : 1)
  }

  // Process each input file
  for (const inputPath of options.input) {
    if (!fs.existsSync(inputPath)) {
      console.error(`Error: File not found: ${inputPath}`)
      continue
    }

    try {
      const { html, componentName, fileName } = convertFile(inputPath, options)

      // Determine output path
      let outputPath
      if (options.output && options.input.length === 1) {
        outputPath = options.output
      } else if (options.outdir) {
        if (!fs.existsSync(options.outdir)) {
          fs.mkdirSync(options.outdir, { recursive: true })
        }
        outputPath = path.join(options.outdir, `${fileName}.html`)
      } else {
        outputPath = inputPath.replace(/\.(jsx|tsx|js|ts)$/, '.html')
      }

      // Write output
      fs.writeFileSync(outputPath, html)

      if (options.verbose) {
        console.log(`✓ Converted: ${inputPath} → ${outputPath}`)
        console.log(`  Component: ${componentName}`)
        console.log(`  Size: ${(html.length / 1024).toFixed(2)} KB`)
      } else {
        console.log(`✓ ${outputPath}`)
      }
    } catch (error) {
      console.error(`Error converting ${inputPath}:`, error.message)
    }
  }
}

main()
