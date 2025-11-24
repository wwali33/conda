import express from 'express'
import multer from 'multer'
import cors from 'cors'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const app = express()
const PORT = process.env.PORT || 3001

// Middleware
app.use(cors())
app.use(express.json())

// Configure multer for file uploads
const storage = multer.memoryStorage()
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedExtensions = ['.jsx', '.tsx', '.js', '.ts']
    const ext = '.' + file.originalname.split('.').pop().toLowerCase()
    if (allowedExtensions.includes(ext)) {
      cb(null, true)
    } else {
      cb(new Error('Invalid file type. Only .jsx, .tsx, .js, .ts files are allowed.'))
    }
  }
})

/**
 * Health check endpoint
 */
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  })
})

/**
 * Convert React file endpoint
 */
app.post('/api/convert', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file uploaded'
      })
    }

    const code = req.file.buffer.toString('utf-8')
    const options = {
      minify: req.body.minify !== 'false',
      treeShaking: req.body.treeShaking !== 'false',
      removeComments: req.body.removeComments !== 'false',
      mode: req.body.mode || 'inline'
    }

    // Transform the code
    let result = await transformReactCode(code)

    // Apply tree-shaking
    if (options.treeShaking) {
      result = applyTreeShaking(result)
    }

    // Apply minification
    if (options.minify) {
      result = await minifyCode(result, options.removeComments)
    }

    res.json({
      success: true,
      code: result,
      stats: {
        originalSize: code.length,
        convertedSize: result.length,
        savings: ((1 - result.length / code.length) * 100).toFixed(1) + '%'
      },
      options
    })
  } catch (error) {
    console.error('Conversion error:', error)
    res.status(500).json({
      success: false,
      error: error.message
    })
  }
})

/**
 * Batch convert endpoint
 */
app.post('/api/convert/batch', upload.array('files', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No files uploaded'
      })
    }

    const options = {
      minify: req.body.minify !== 'false',
      treeShaking: req.body.treeShaking !== 'false',
      removeComments: req.body.removeComments !== 'false',
      mode: req.body.mode || 'inline'
    }

    const results = await Promise.all(
      req.files.map(async (file) => {
        const code = file.buffer.toString('utf-8')
        let result = await transformReactCode(code)

        if (options.treeShaking) {
          result = applyTreeShaking(result)
        }

        if (options.minify) {
          result = await minifyCode(result, options.removeComments)
        }

        return {
          filename: file.originalname,
          code: result,
          stats: {
            originalSize: code.length,
            convertedSize: result.length,
            savings: ((1 - result.length / code.length) * 100).toFixed(1) + '%'
          }
        }
      })
    )

    res.json({
      success: true,
      results,
      options
    })
  } catch (error) {
    console.error('Batch conversion error:', error)
    res.status(500).json({
      success: false,
      error: error.message
    })
  }
})

/**
 * Analyze file endpoint
 */
app.post('/api/analyze', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file uploaded'
      })
    }

    const code = req.file.buffer.toString('utf-8')
    const analysis = analyzeCode(code, req.file.originalname)

    res.json({
      success: true,
      analysis
    })
  } catch (error) {
    console.error('Analysis error:', error)
    res.status(500).json({
      success: false,
      error: error.message
    })
  }
})

// Utility functions (same as frontend but for server-side use)

function transformReactCode(code) {
  let result = removeTypeAnnotations(code)
  result = transformJSXSimple(result)
  result = transformImports(result)
  const { code: transformedCode, componentName } = transformExportsWithName(result)
  result = `// Exported component: ${componentName}\n${transformedCode}`
  return result
}

function removeTypeAnnotations(code) {
  code = code.replace(/import\s+type\s+\{[^}]*\}\s+from\s+['"][^'"]+['"]\s*;?/g, '')
  code = code.replace(/interface\s+\w+\s*\{[^}]*\}/g, '')
  code = code.replace(/type\s+\w+\s*=\s*[^;]+;/g, '')
  code = code.replace(/:\s*\w+(\[\])?(\s*\|\s*\w+)*/g, '')
  code = code.replace(/<\w+(\s*,\s*\w+)*>/g, '')
  return code
}

function transformJSXSimple(code) {
  // Transform self-closing tags
  code = code.replace(
    /<(\w+)([^>]*?)\/>/g,
    (match, tag, attrs) => {
      const props = parseAttributes(attrs)
      const tagName = /^[A-Z]/.test(tag) ? tag : `"${tag}"`
      return `React.createElement(${tagName}, ${props})`
    }
  )

  // Transform opening/closing tags iteratively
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

function processChildren(children) {
  if (!children || !children.trim()) return ''
  const trimmed = children.trim()
  if (!trimmed.includes('<')) {
    if (trimmed.includes('{')) {
      return trimmed.replace(/\{([^}]+)\}/g, '$1')
    }
    return `'${trimmed}'`
  }
  return trimmed
}

function transformImports(code) {
  code = code.replace(/import\s+React.*from\s+['"]react['"]\s*;?\n?/g, '')
  code = code.replace(/import\s+\{[^}]*\}\s+from\s+['"]react['"]\s*;?\n?/g, '')
  code = code.replace(
    /import\s+(\{[^}]+\}|\w+)\s+from\s+['"]([^'"]+)['"]\s*;?/g,
    '// Imported from $2: $1'
  )
  return code
}

function transformExportsWithName(code) {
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
    return names.split(',').map(n => `window.${n.trim()} = ${n.trim()};`).join('\n')
  })

  // Transform export function
  code = code.replace(/export\s+function\s+(\w+)/g, 'function $1')

  // Transform export const
  code = code.replace(/export\s+const\s+(\w+)/g, 'const $1')

  return { code, componentName }
}

function applyTreeShaking(code) {
  code = code.replace(/^\s*[\r\n]/gm, '\n')
  code = code.replace(/\n{3,}/g, '\n\n')
  return code.trim()
}

function minifyCode(code, removeComments = true) {
  if (removeComments) {
    // Remove single-line comments (but preserve component name comment)
    code = code.replace(/\/\/(?!\s*Exported component:).*$/gm, '')
    code = code.replace(/\/\*[\s\S]*?\*\//g, '')
  }

  // Normalize whitespace (but preserve necessary spaces)
  code = code.split('\n').map(line => line.trim()).filter(line => line).join('\n')

  // Remove extra blank lines
  code = code.replace(/\n{2,}/g, '\n')

  // Safe minification: only remove clearly unnecessary whitespace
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

function analyzeCode(code, filename) {
  return {
    fileName: filename,
    fileSize: (code.length / 1024).toFixed(2) + ' KB',
    lines: code.split('\n').length,
    components: (code.match(/function\s+[A-Z]\w*|const\s+[A-Z]\w*\s*=/g) || []).length,
    hooks: (code.match(/use[A-Z]\w*/g) || []).length,
    imports: (code.match(/import\s+/g) || []).length,
    exports: (code.match(/export\s+/g) || []).length,
    hasJSX: /<[A-Z]|<[a-z]+/.test(code),
    hasTypeScript: filename.endsWith('.tsx') || filename.endsWith('.ts'),
    dependencies: extractDependencies(code),
    complexity: calculateComplexity(code)
  }
}

function extractDependencies(code) {
  const deps = []
  const importMatches = code.matchAll(/import\s+.*?\s+from\s+['"]([^'"]+)['"]/g)
  for (const match of importMatches) {
    if (!match[1].startsWith('.')) {
      deps.push(match[1])
    }
  }
  return [...new Set(deps)]
}

function calculateComplexity(code) {
  const conditions = (code.match(/if\s*\(|&&|\|\||\?/g) || []).length
  const loops = (code.match(/for\s*\(|while\s*\(|\.map\(|\.forEach\(/g) || []).length
  const score = conditions + loops * 2

  if (score < 5) return { level: 'Simple', score }
  if (score < 15) return { level: 'Modéré', score }
  return { level: 'Complexe', score }
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err)
  res.status(500).json({
    success: false,
    error: err.message
  })
})

// Start server
app.listen(PORT, () => {
  console.log(`React Converter API server running on port ${PORT}`)
  console.log(`Health check: http://localhost:${PORT}/api/health`)
  console.log(`Convert endpoint: POST http://localhost:${PORT}/api/convert`)
})
