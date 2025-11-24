import React, { useState, useEffect } from 'react'

function Analysis({ fileData, onAnalysisComplete, onNext, onBack }) {
  const [isAnalyzing, setIsAnalyzing] = useState(true)
  const [analysis, setAnalysis] = useState(null)

  useEffect(() => {
    if (fileData) {
      analyzeCode(fileData.content)
    }
  }, [fileData])

  const analyzeCode = (code) => {
    setIsAnalyzing(true)

    // Simulate analysis delay for better UX
    setTimeout(() => {
      const result = {
        fileName: fileData.file.name,
        fileSize: (fileData.file.size / 1024).toFixed(2) + ' KB',
        lines: code.split('\n').length,
        components: (code.match(/function\s+[A-Z]\w*|const\s+[A-Z]\w*\s*=/g) || []).length,
        hooks: (code.match(/use[A-Z]\w*/g) || []).length,
        imports: (code.match(/import\s+/g) || []).length,
        exports: (code.match(/export\s+/g) || []).length,
        hasJSX: /<[A-Z]|<[a-z]+/.test(code),
        hasTypeScript: fileData.file.name.endsWith('.tsx') || fileData.file.name.endsWith('.ts'),
        dependencies: extractDependencies(code),
        complexity: calculateComplexity(code)
      }

      setAnalysis(result)
      setIsAnalyzing(false)
      onAnalysisComplete(result)
    }, 1000)
  }

  const extractDependencies = (code) => {
    const deps = []
    const importMatches = code.matchAll(/import\s+.*?\s+from\s+['"]([^'"]+)['"]/g)
    for (const match of importMatches) {
      if (!match[1].startsWith('.')) {
        deps.push(match[1])
      }
    }
    return [...new Set(deps)]
  }

  const calculateComplexity = (code) => {
    const conditions = (code.match(/if\s*\(|&&|\|\||\?/g) || []).length
    const loops = (code.match(/for\s*\(|while\s*\(|\.map\(|\.forEach\(/g) || []).length
    const score = conditions + loops * 2

    if (score < 5) return { level: 'Simple', color: '#10b981' }
    if (score < 15) return { level: 'Modéré', color: '#f59e0b' }
    return { level: 'Complexe', color: '#ef4444' }
  }

  if (isAnalyzing) {
    return (
      <div className="card">
        <h2 className="card-title">Étape 2 : Analyse du code</h2>
        <div className="loading">
          <div className="spinner"></div>
        </div>
        <p style={{ textAlign: 'center', color: '#6b7280' }}>
          Analyse en cours...
        </p>
      </div>
    )
  }

  return (
    <div className="card">
      <h2 className="card-title">Étape 2 : Analyse du code</h2>

      <div className="analysis-results">
        <div className="analysis-item">
          <span className="analysis-label">Fichier</span>
          <span className="analysis-value">{analysis.fileName}</span>
        </div>
        <div className="analysis-item">
          <span className="analysis-label">Taille</span>
          <span className="analysis-value">{analysis.fileSize}</span>
        </div>
        <div className="analysis-item">
          <span className="analysis-label">Lignes de code</span>
          <span className="analysis-value">{analysis.lines}</span>
        </div>
        <div className="analysis-item">
          <span className="analysis-label">Composants détectés</span>
          <span className="analysis-value">{analysis.components}</span>
        </div>
        <div className="analysis-item">
          <span className="analysis-label">Hooks React</span>
          <span className="analysis-value">{analysis.hooks}</span>
        </div>
        <div className="analysis-item">
          <span className="analysis-label">Imports</span>
          <span className="analysis-value">{analysis.imports}</span>
        </div>
        <div className="analysis-item">
          <span className="analysis-label">Dépendances externes</span>
          <span className="analysis-value">
            {analysis.dependencies.length > 0
              ? analysis.dependencies.join(', ')
              : 'Aucune'}
          </span>
        </div>
        <div className="analysis-item">
          <span className="analysis-label">TypeScript</span>
          <span className="analysis-value">
            {analysis.hasTypeScript ? 'Oui' : 'Non'}
          </span>
        </div>
        <div className="analysis-item">
          <span className="analysis-label">Complexité</span>
          <span
            className="analysis-value"
            style={{ color: analysis.complexity.color }}
          >
            {analysis.complexity.level}
          </span>
        </div>
      </div>

      <div className="actions">
        <button className="btn btn-secondary" onClick={onBack}>
          Retour
        </button>
        <button className="btn btn-primary" onClick={onNext}>
          Continuer vers la conversion
        </button>
      </div>
    </div>
  )
}

export default Analysis
