/**
 * Transform React/JSX code to vanilla JavaScript using Babel
 * @param {string} code - The React/JSX source code
 * @returns {Promise<string>} The transformed JavaScript code
 */
export async function transformReactCode(code) {
  // Load Babel if not already loaded
  if (typeof window !== 'undefined' && !window.Babel) {
    await loadBabel()
  }

  // Remove TypeScript type annotations if present
  let result = removeTypeAnnotations(code)

  // Transform using Babel if available
  if (typeof window !== 'undefined' && window.Babel) {
    try {
      const output = window.Babel.transform(result, {
        presets: ['react'],
        plugins: []
      })
      result = output.code
    } catch (error) {
      console.error('Babel transform error:', error)
      // Fallback to simple transformation
      result = transformJSXSimple(result)
    }
  } else {
    // Server-side or no Babel: use simple transformation
    result = transformJSXSimple(result)
  }

  // Transform ES6 imports to work standalone
  result = transformImports(result)

  // Transform exports and extract component name
  const { code: transformedCode, componentName } = transformExports(result)

  // Store component name for later use
  result = transformedCode
  result = `// Exported component: ${componentName}\n${result}`

  return result
}

/**
 * Load Babel standalone script
 */
async function loadBabel() {
  return new Promise((resolve, reject) => {
    if (window.Babel) {
      resolve()
      return
    }

    const script = document.createElement('script')
    script.src = 'https://unpkg.com/@babel/standalone@7.23.0/babel.min.js'
    script.onload = resolve
    script.onerror = reject
    document.head.appendChild(script)
  })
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

  // Remove type annotations from function parameters and returns
  code = code.replace(/:\s*\w+(\[\])?\s*(?=[,)\]=])/g, '')

  // Remove generic type parameters from function calls
  code = code.replace(/<\w+(\s*,\s*\w+)*>\s*\(/g, '(')

  return code
}

/**
 * Simple JSX transformation fallback (when Babel is not available)
 */
function transformJSXSimple(code) {
  // This is a basic fallback - Babel should be used for proper transformation

  // Transform self-closing tags
  code = code.replace(
    /<(\w+)([^>]*?)\/>/g,
    (match, tag, attrs) => {
      const props = parseAttributes(attrs)
      const tagName = /^[A-Z]/.test(tag) ? tag : `"${tag}"`
      return `React.createElement(${tagName}, ${props})`
    }
  )

  // Transform simple opening/closing tags
  let iterations = 0
  const maxIterations = 100

  while (/<(\w+)([^>]*)>([^<]*)<\/\1>/.test(code) && iterations < maxIterations) {
    code = code.replace(
      /<(\w+)([^>]*)>([^<]*)<\/\1>/g,
      (match, tag, attrs, children) => {
        const props = parseAttributes(attrs)
        const tagName = /^[A-Z]/.test(tag) ? tag : `"${tag}"`
        const childContent = children.trim()

        if (!childContent) {
          return `React.createElement(${tagName}, ${props})`
        }

        // Handle text with expressions
        if (childContent.includes('{')) {
          const processed = childContent.replace(/\{([^}]+)\}/g, ', $1')
          const textParts = childContent.split(/\{[^}]+\}/)
          const exprParts = [...childContent.matchAll(/\{([^}]+)\}/g)].map(m => m[1])

          let result = `React.createElement(${tagName}, ${props}`
          for (let i = 0; i < textParts.length; i++) {
            if (textParts[i].trim()) {
              result += `, "${textParts[i].trim()}"`
            }
            if (exprParts[i]) {
              result += `, ${exprParts[i]}`
            }
          }
          return result + ')'
        }

        return `React.createElement(${tagName}, ${props}, "${childContent}")`
      }
    )
    iterations++
  }

  return code
}

/**
 * Parse JSX attributes to object notation
 */
function parseAttributes(attrs) {
  if (!attrs || !attrs.trim()) return 'null'

  const props = {}

  // Match different attribute patterns
  const patterns = [
    /(\w+)=\{([^}]+)\}/g,  // JSX expression: attr={value}
    /(\w+)="([^"]+)"/g,     // String: attr="value"
    /(\w+)='([^']+)'/g,     // String: attr='value'
  ]

  for (const pattern of patterns) {
    let match
    while ((match = pattern.exec(attrs)) !== null) {
      const [, name, value] = match
      if (pattern.source.includes('{')) {
        props[name] = value
      } else {
        props[name] = `"${value}"`
      }
    }
  }

  // Boolean attributes
  const booleanMatch = attrs.match(/(?:^|\s)(\w+)(?=\s|$|\/)/g)
  if (booleanMatch) {
    booleanMatch.forEach(attr => {
      const name = attr.trim()
      if (name && !props[name]) {
        props[name] = 'true'
      }
    })
  }

  if (Object.keys(props).length === 0) return 'null'

  return '{ ' + Object.entries(props).map(([k, v]) => `${k}: ${v}`).join(', ') + ' }'
}

/**
 * Transform ES6 imports
 */
function transformImports(code) {
  // Remove React imports (will use global React)
  code = code.replace(/import\s+React\s*,?\s*\{[^}]*\}\s+from\s+['"]react['"]\s*;?\n?/g, '')
  code = code.replace(/import\s+React\s+from\s+['"]react['"]\s*;?\n?/g, '')
  code = code.replace(/import\s+\{[^}]*\}\s+from\s+['"]react['"]\s*;?\n?/g, '')

  // Transform other imports to comments
  code = code.replace(
    /import\s+(\{[^}]+\}|\w+)\s+from\s+['"]([^'"]+)['"]\s*;?/g,
    '// Dependency: $2'
  )

  return code
}

/**
 * Transform exports and extract component name
 */
function transformExports(code) {
  let componentName = 'Component'

  // Find and transform default export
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
    return names.split(',').map(n => {
      const name = n.trim()
      return `window.${name} = ${name};`
    }).join('\n')
  })

  // Transform export function
  code = code.replace(/export\s+function\s+(\w+)/g, 'function $1')

  // Transform export const
  code = code.replace(/export\s+const\s+(\w+)/g, 'const $1')

  return { code, componentName }
}

/**
 * Extract component name from code
 */
export function extractComponentName(code) {
  // Check for comment with component name
  const commentMatch = code.match(/\/\/\s*Exported component:\s*(\w+)/)
  if (commentMatch) {
    return commentMatch[1]
  }

  // Check for window assignment
  const windowMatch = code.match(/window\.(\w+)\s*=\s*\1\s*;/)
  if (windowMatch) {
    return windowMatch[1]
  }

  // Check for function declaration with capital letter
  const funcMatch = code.match(/function\s+([A-Z]\w*)\s*\(/)
  if (funcMatch) {
    return funcMatch[1]
  }

  // Check for const with capital letter
  const constMatch = code.match(/const\s+([A-Z]\w*)\s*=/)
  if (constMatch) {
    return constMatch[1]
  }

  return 'Component'
}

/**
 * Apply tree-shaking to remove unused code
 */
export function applyTreeShaking(code) {
  // Remove empty lines
  code = code.replace(/^\s*[\r\n]/gm, '')
  code = code.replace(/\n{3,}/g, '\n\n')

  // Remove unused imports (commented out)
  code = code.replace(/\/\/\s*Dependency:.*\n/g, '')

  return code.trim()
}

/**
 * Minify JavaScript code (safe minification)
 */
export async function minifyCode(code, removeComments = true) {
  // Remove comments
  if (removeComments) {
    // Remove single-line comments (but not URLs)
    code = code.replace(/(?<!:)\/\/(?!.*unpkg|.*cdn).*$/gm, '')
    // Remove multi-line comments
    code = code.replace(/\/\*[\s\S]*?\*\//g, '')
  }

  // Normalize whitespace (but preserve necessary spaces)
  code = code.split('\n').map(line => line.trim()).filter(line => line).join('\n')

  // Remove extra blank lines
  code = code.replace(/\n{2,}/g, '\n')

  // Safe minification: only remove clearly unnecessary whitespace
  // Remove spaces around specific operators
  code = code.replace(/\s*([{}();,:])\s*/g, '$1')

  // Add back necessary spaces
  code = code.replace(/\bfunction\s*\(/g, 'function(')
  code = code.replace(/\)\s*\{/g, '){')
  code = code.replace(/\}\s*else\s*\{/g, '}else{')
  code = code.replace(/\bif\s*\(/g, 'if(')
  code = code.replace(/\bfor\s*\(/g, 'for(')
  code = code.replace(/\bwhile\s*\(/g, 'while(')
  code = code.replace(/\breturn\s+/g, 'return ')
  code = code.replace(/\bconst\s+/g, 'const ')
  code = code.replace(/\blet\s+/g, 'let ')
  code = code.replace(/\bvar\s+/g, 'var ')

  return code.trim()
}
