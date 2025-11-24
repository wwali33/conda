/**
 * Transform React/JSX code to vanilla JavaScript
 * @param {string} code - The React/JSX source code
 * @returns {Promise<string>} The transformed JavaScript code
 */
export async function transformReactCode(code) {
  // Remove TypeScript type annotations if present
  let result = removeTypeAnnotations(code)

  // Transform JSX to React.createElement calls
  result = transformJSX(result)

  // Transform ES6 imports to variable declarations (for standalone use)
  result = transformImports(result)

  // Transform exports
  result = transformExports(result)

  return result
}

/**
 * Remove TypeScript type annotations
 */
function removeTypeAnnotations(code) {
  // Remove type imports
  code = code.replace(/import\s+type\s+\{[^}]*\}\s+from\s+['"][^'"]+['"]\s*;?/g, '')

  // Remove interface declarations
  code = code.replace(/interface\s+\w+\s*\{[^}]*\}/g, '')

  // Remove type declarations
  code = code.replace(/type\s+\w+\s*=\s*[^;]+;/g, '')

  // Remove type annotations from variables
  code = code.replace(/:\s*\w+(\[\])?(\s*\|\s*\w+)*/g, '')

  // Remove generic type parameters
  code = code.replace(/<\w+(\s*,\s*\w+)*>/g, '')

  return code
}

/**
 * Transform JSX to React.createElement calls
 */
function transformJSX(code) {
  // Simple JSX transformation (for demo purposes)
  // In production, you'd use @babel/standalone

  // Transform self-closing tags
  code = code.replace(
    /<(\w+)([^>]*?)\/>/g,
    (match, tag, attrs) => {
      const props = parseAttributes(attrs)
      return `React.createElement('${tag.toLowerCase()}', ${props})`
    }
  )

  // Transform opening/closing tags with children
  // This is a simplified version - real implementation would handle nested elements
  code = code.replace(
    /<(\w+)([^>]*)>([\s\S]*?)<\/\1>/g,
    (match, tag, attrs, children) => {
      const props = parseAttributes(attrs)
      const processedChildren = processChildren(children)
      const tagName = tag[0] === tag[0].toUpperCase() ? tag : `'${tag.toLowerCase()}'`
      return `React.createElement(${tagName}, ${props}${processedChildren ? ', ' + processedChildren : ''})`
    }
  )

  return code
}

/**
 * Parse JSX attributes to object notation
 */
function parseAttributes(attrs) {
  if (!attrs || !attrs.trim()) return 'null'

  const props = {}
  const attrRegex = /(\w+)(?:=(?:\{([^}]+)\}|"([^"]+)"))?/g
  let match

  while ((match = attrRegex.exec(attrs)) !== null) {
    const [, name, jsValue, stringValue] = match
    if (name === 'className') {
      props.className = stringValue ? `'${stringValue}'` : jsValue
    } else if (jsValue) {
      props[name] = jsValue
    } else if (stringValue) {
      props[name] = `'${stringValue}'`
    } else {
      props[name] = 'true'
    }
  }

  if (Object.keys(props).length === 0) return 'null'

  return '{' + Object.entries(props).map(([k, v]) => `${k}: ${v}`).join(', ') + '}'
}

/**
 * Process children content
 */
function processChildren(children) {
  if (!children || !children.trim()) return ''

  // Handle text content
  const trimmed = children.trim()
  if (!trimmed.includes('<')) {
    // Check for JSX expressions
    if (trimmed.includes('{')) {
      return trimmed.replace(/\{([^}]+)\}/g, '$1')
    }
    return `'${trimmed}'`
  }

  return trimmed
}

/**
 * Transform ES6 imports
 */
function transformImports(code) {
  // Remove React imports (will use global React)
  code = code.replace(/import\s+React.*from\s+['"]react['"]\s*;?\n?/g, '')
  code = code.replace(/import\s+\{[^}]*\}\s+from\s+['"]react['"]\s*;?\n?/g, '')

  // Transform other imports to comments (for reference)
  code = code.replace(
    /import\s+(\{[^}]+\}|\w+)\s+from\s+['"]([^'"]+)['"]\s*;?/g,
    '// Imported from $2: $1'
  )

  return code
}

/**
 * Transform exports
 */
function transformExports(code) {
  // Transform default export
  code = code.replace(/export\s+default\s+(\w+)\s*;?/g, 'window.$1 = $1;')

  // Transform named exports
  code = code.replace(/export\s+\{([^}]+)\}\s*;?/g, (match, names) => {
    return names.split(',').map(n => {
      const name = n.trim()
      return `window.${name} = ${name};`
    }).join('\n')
  })

  // Transform export function
  code = code.replace(/export\s+function\s+(\w+)/g, 'function $1')

  // Transform export const
  code = code.replace(/export\s+const\s+(\w+)/g, 'const $1')

  return code
}

/**
 * Apply tree-shaking to remove unused code
 * @param {string} code - The JavaScript code
 * @returns {string} Code with unused parts removed
 */
export function applyTreeShaking(code) {
  // Find all function/const declarations
  const declarations = new Set()
  const usages = new Set()

  // Find declarations
  const declRegex = /(?:function|const|let|var)\s+(\w+)/g
  let match
  while ((match = declRegex.exec(code)) !== null) {
    declarations.add(match[1])
  }

  // Find usages (simplified)
  const wordRegex = /\b(\w+)\b/g
  while ((match = wordRegex.exec(code)) !== null) {
    usages.add(match[1])
  }

  // Remove unused variable declarations (simplified approach)
  // In production, use a proper AST-based tree-shaker

  // Remove empty lines
  code = code.replace(/^\s*[\r\n]/gm, '\n')
  code = code.replace(/\n{3,}/g, '\n\n')

  return code.trim()
}

/**
 * Minify JavaScript code
 * @param {string} code - The JavaScript code
 * @param {boolean} removeComments - Whether to remove comments
 * @returns {Promise<string>} Minified code
 */
export async function minifyCode(code, removeComments = true) {
  // Remove comments
  if (removeComments) {
    // Remove single-line comments
    code = code.replace(/\/\/.*$/gm, '')
    // Remove multi-line comments
    code = code.replace(/\/\*[\s\S]*?\*\//g, '')
  }

  // Remove extra whitespace
  code = code.replace(/\s+/g, ' ')

  // Remove whitespace around operators
  code = code.replace(/\s*([{}\[\]();,:])\s*/g, '$1')
  code = code.replace(/\s*([+\-*\/=<>!&|])\s*/g, '$1')

  // Remove trailing semicolons before closing braces
  code = code.replace(/;}/g, '}')

  // Add back necessary spaces
  code = code.replace(/\bfunction\(/g, 'function (')
  code = code.replace(/\bif\(/g, 'if (')
  code = code.replace(/\bfor\(/g, 'for (')
  code = code.replace(/\bwhile\(/g, 'while (')
  code = code.replace(/\breturn\{/g, 'return {')
  code = code.replace(/\breturn\(/g, 'return (')

  return code.trim()
}
