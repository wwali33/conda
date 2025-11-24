import React, { useState } from 'react'
import { extractComponentName } from '../utils/converter'

function Export({ fileData, conversionResult, exportOptions, onBack, onReset }) {
  const [isExporting, setIsExporting] = useState(false)
  const [exportSuccess, setExportSuccess] = useState(false)
  const [showApiInfo, setShowApiInfo] = useState(false)

  const handleDownload = () => {
    setIsExporting(true)

    setTimeout(() => {
      const content = generateExportContent()
      const blob = new Blob([content], { type: 'text/html' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')

      const originalName = fileData.file.name.replace(/\.(jsx|tsx|js|ts)$/, '')
      a.href = url
      a.download = `${originalName}-converted.html`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      setIsExporting(false)
      setExportSuccess(true)
    }, 500)
  }

  const generateExportContent = () => {
    // Extract component name from the code
    const componentName = extractComponentName(conversionResult.code)

    // Always include React CDN for the exported file
    const reactScripts = exportOptions.mode === 'cdn'
      ? `<script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
    <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>`
      : `<script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
    <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
    <!-- Mode inline: React inclus via CDN pour compatibilité -->`

    return `<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${fileData.file.name.replace(/\.(jsx|tsx|js|ts)$/, '')} - React Converted</title>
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
    ${reactScripts}
    <script>
    ${conversionResult.code}

    // Auto-render component: ${componentName}
    (function() {
        var Component = window['${componentName}'] ||
                       (typeof ${componentName} !== 'undefined' ? ${componentName} : null);

        if (Component && typeof ReactDOM !== 'undefined') {
            var root = ReactDOM.createRoot(document.getElementById('root'));
            root.render(React.createElement(Component));
        } else {
            document.getElementById('root').innerHTML = '<p style="color: red;">Erreur: Composant ${componentName} non trouvé</p>';
        }
    })();
    </script>
</body>
</html>`
  }

  const copyApiCommand = (command) => {
    navigator.clipboard.writeText(command)
  }

  return (
    <div className="card">
      <h2 className="card-title">Étape 4 : Export</h2>

      {exportSuccess && (
        <div className="success-message">
          Export réussi ! Le fichier a été téléchargé.
        </div>
      )}

      {/* Export Summary */}
      <div className="analysis-results" style={{ marginBottom: '1.5rem' }}>
        <div className="analysis-item">
          <span className="analysis-label">Fichier original</span>
          <span className="analysis-value">{fileData.file.name}</span>
        </div>
        <div className="analysis-item">
          <span className="analysis-label">Mode d'export</span>
          <span className="analysis-value">
            {exportOptions.mode === 'cdn' ? 'CDN' : 'Inline'}
          </span>
        </div>
        <div className="analysis-item">
          <span className="analysis-label">Optimisations</span>
          <span className="analysis-value">
            {[
              exportOptions.minify && 'Minifié',
              exportOptions.treeShaking && 'Tree-shaking',
              exportOptions.removeComments && 'Sans commentaires'
            ].filter(Boolean).join(', ') || 'Aucune'}
          </span>
        </div>
        <div className="analysis-item">
          <span className="analysis-label">Taille originale</span>
          <span className="analysis-value">{conversionResult.originalSize} octets</span>
        </div>
        <div className="analysis-item">
          <span className="analysis-label">Taille finale</span>
          <span className="analysis-value">{conversionResult.convertedSize} octets</span>
        </div>
        <div className="analysis-item">
          <span className="analysis-label">Réduction</span>
          <span className="analysis-value" style={{ color: '#10b981' }}>
            {conversionResult.savings}%
          </span>
        </div>
      </div>

      {/* Download Section */}
      <div className="download-section">
        <button
          className="btn btn-primary download-btn"
          onClick={handleDownload}
          disabled={isExporting}
        >
          {isExporting ? 'Export en cours...' : 'Télécharger le fichier HTML'}
        </button>
      </div>

      {/* API Section */}
      <div className="api-section">
        <div
          className="api-title"
          style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          onClick={() => setShowApiInfo(!showApiInfo)}
        >
          <span>API REST pour CI/CD</span>
          <span>{showApiInfo ? '▼' : '▶'}</span>
        </div>

        {showApiInfo && (
          <div style={{ marginTop: '1rem' }}>
            <p style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '1rem' }}>
              Intégrez la conversion dans votre pipeline CI/CD avec notre API REST.
            </p>

            <div className="api-endpoint">
              <span className="api-method">POST</span>
              <span className="api-url">/api/convert</span>
              <button
                className="btn btn-secondary copy-btn"
                onClick={() => copyApiCommand('curl -X POST -F "file=@Component.jsx" http://localhost:3001/api/convert')}
              >
                Copier
              </button>
            </div>

            <div style={{ background: '#1e1e1e', borderRadius: '6px', padding: '1rem', marginTop: '0.75rem' }}>
              <pre style={{ color: '#d4d4d4', fontSize: '0.8rem', margin: 0, whiteSpace: 'pre-wrap' }}>
{`# Exemple avec curl
curl -X POST \\
  -F "file=@Component.jsx" \\
  -F "minify=true" \\
  -F "treeShaking=true" \\
  -F "mode=cdn" \\
  http://localhost:3001/api/convert

# Réponse JSON
{
  "success": true,
  "code": "...",
  "stats": {
    "originalSize": 1024,
    "convertedSize": 512,
    "savings": "50.0%"
  }
}`}
              </pre>
            </div>

            <div className="api-endpoint" style={{ marginTop: '1rem' }}>
              <span className="api-method" style={{ background: '#3b82f6' }}>GET</span>
              <span className="api-url">/api/health</span>
            </div>

            <p style={{ color: '#6b7280', fontSize: '0.85rem', marginTop: '0.5rem' }}>
              Vérification de l'état du serveur pour les health checks.
            </p>
          </div>
        )}
      </div>

      <div className="actions">
        <button className="btn btn-secondary" onClick={onBack}>
          Retour
        </button>
        <button className="btn btn-primary" onClick={onReset}>
          Nouvelle conversion
        </button>
      </div>
    </div>
  )
}

export default Export
