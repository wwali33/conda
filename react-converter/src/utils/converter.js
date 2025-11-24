/**
 * Transform React/JSX code for standalone use
 * Uses Babel in-browser compilation instead of manual JSX transformation
 *
 * @param {string} code - The React/JSX source code
 * @returns {Promise<string>} The transformed code ready for browser
 */
export async function transformReactCode(code) {
  // Remove TypeScript type annotations if present
  let result = removeTypeAnnotations(code)

  // Extract React hooks from imports and add destructuring
  result = transformImportsForBrowser(result)

  // Transform exports to window assignments
  const { code: transformedCode, componentName } = transformExports(result)

  // Add component name marker
  result = `// Exported component: ${componentName}\n${transformedCode}`

  return result
}

/**
 * Remove TypeScript type annotations
 */
function removeTypeAnnotations(code) {
  // Remove type imports
  code = code.replace(/import\s+type\s+\{[^}]*\}\s+from\s+['"][^'"]+['"]\s*;?/g, '')

  // Remove interface declarations
  code = code.replace(/interface\s+\w+\s*\{[^}]*\}/gs, '')

  // Remove type declarations
  code = code.replace(/type\s+\w+\s*=\s*[^;]+;/g, '')

  // Remove inline type annotations (simplified)
  code = code.replace(/:\s*\w+(\[\])?(?=\s*[,)=])/g, '')

  return code
}

/**
 * Transform imports for browser use
 * Converts ES6 imports to work with global React
 */
function transformImportsForBrowser(code) {
  // Find React hooks being imported - handle multiple patterns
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

  // Add hooks destructuring at the top if hooks were imported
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

/**
 * Transform exports and extract component name
 */
function transformExports(code) {
  let componentName = 'Component'

  // Find and transform default export (variable name)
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

  // Find export default arrow function with const
  const arrowFuncMatch = code.match(/const\s+(\w+)\s*=\s*\([^)]*\)\s*=>/)
  if (arrowFuncMatch && !componentName.match(/^[A-Z]/)) {
    // If we haven't found a proper component name yet, use this one
    const potentialName = arrowFuncMatch[1]
    if (potentialName[0] === potentialName[0].toUpperCase()) {
      componentName = potentialName
    }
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
 * Extract component name from transformed code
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

  // Check for const with capital letter (arrow function)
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

  // Remove dependency comments
  code = code.replace(/\/\/\s*Dependency:.*\n/g, '')

  return code.trim()
}

/**
 * Light minification that doesn't break code
 * For JSX code, we only do safe transformations
 */
export async function minifyCode(code, removeComments = true) {
  if (removeComments) {
    // Remove single-line comments (but preserve component name marker)
    code = code.replace(/\/\/(?!\s*Exported component:).*$/gm, '')
    // Remove multi-line comments
    code = code.replace(/\/\*[\s\S]*?\*\//g, '')
  }

  // Only trim lines and remove extra blank lines
  // Don't aggressively minify as it can break JSX
  code = code.split('\n').map(line => line.trimEnd()).join('\n')
  code = code.replace(/\n{3,}/g, '\n\n')

  return code.trim()
}
