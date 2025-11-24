import React, { useState, useEffect, useRef } from 'react'
import { transformReactCode, minifyCode, applyTreeShaking, extractComponentName } from '../utils/converter'

function Conversion({ fileData, analysisResult, exportOptions, setExportOptions, onConversionComplete, onNext, onBack }) {
  const [isConverting, setIsConverting] = useState(false)
  const [convertedCode, setConvertedCode] = useState('')
  const [previewError, setPreviewError] = useState(null)
  const previewRef = useRef(null)

  useEffect(() => {
    if (fileData) {
      convertCode()
    }
  }, [fileData, exportOptions])

  const convertCode = async () => {
    setIsConverting(true)
    setPreviewError(null)

    try {
      // Transform React/JSX to vanilla JS
      let result = await transformReactCode(fileData.content)

      // Apply tree-shaking if enabled
      if (exportOptions.treeShaking) {
        result = applyTreeShaking(result)
      }

      // Apply minification if enabled
      if (exportOptions.minify) {
        result = await minifyCode(result, exportOptions.removeComments)
      }

      setConvertedCode(result)
      onConversionComplete({
        code: result,
        originalSize: fileData.content.length,
        convertedSize: result.length,
        savings: ((1 - result.length / fileData.content.length) * 100).toFixed(1)
      })

      // Update live preview
      updatePreview(result)
    } catch (error) {
      setPreviewError(error.message)
    } finally {
      setIsConverting(false)
    }
  }

  const updatePreview = (code) => {
    if (!previewRef.current) return

    try {
      const previewContent = generatePreviewHTML(code, exportOptions.mode)
      const iframe = previewRef.current
      const doc = iframe.contentDocument || iframe.contentWindow.document
      doc.open()
      doc.write(previewContent)
      doc.close()
    } catch (error) {
      setPreviewError('Erreur de preview: ' + error.message)
    }
  }

  const generatePreviewHTML = (code, mode) => {
    // Extract the component name from the converted code
    const componentName = extractComponentName(code)

    // Always use CDN for preview to ensure React is available
    const reactCDN = `<script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
    <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>`

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: sans-serif; padding: 20px; margin: 0; }
            .counter { text-align: center; }
            button { margin: 5px; padding: 10px 20px; cursor: pointer; }
            * { box-sizing: border-box; }
          </style>
        </head>
        <body>
          <div id="root"></div>
          ${reactCDN}
          <script>
            try {
              ${code}

              // Get the exported component by name
              const componentName = '${componentName}';
              const Component = window[componentName] ||
                               (typeof ${componentName} !== 'undefined' ? ${componentName} : null);

              if (Component && typeof ReactDOM !== 'undefined') {
                const root = ReactDOM.createRoot(document.getElementById('root'));
                root.render(React.createElement(Component));
              } else {
                document.getElementById('root').innerHTML = '<p style="color: orange;">Composant "' + componentName + '" non trouvé</p>';
              }
            } catch (e) {
              console.error('Preview error:', e);
              document.getElementById('root').innerHTML = '<p style="color: red;">Erreur: ' + e.message + '</p>';
            }
          </script>
        </body>
      </html>
    `
  }

  const getInlineReact = () => {
    // Minimal React implementation for inline mode preview
    return `
      window.React = {
        createElement: function(type, props, ...children) {
          return { type, props: { ...props, children } };
        },
        useState: function(initial) {
          return [initial, function() {}];
        }
      };
      window.ReactDOM = {
        createRoot: function(el) {
          return {
            render: function(element) {
              el.innerHTML = '<p>Preview en mode inline</p>';
            }
          };
        }
      };
    `
  }

  const handleOptionChange = (key, value) => {
    setExportOptions(prev => ({ ...prev, [key]: value }))
  }

  return (
    <div className="card">
      <h2 className="card-title">Étape 3 : Conversion et Preview</h2>

      {/* Optimization Options */}
      <div className="optimization-toggles">
        <div className="toggle-item">
          <span className="toggle-label">Minification</span>
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={exportOptions.minify}
              onChange={(e) => handleOptionChange('minify', e.target.checked)}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>

        <div className="toggle-item">
          <span className="toggle-label">Tree-shaking</span>
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={exportOptions.treeShaking}
              onChange={(e) => handleOptionChange('treeShaking', e.target.checked)}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>

        <div className="toggle-item">
          <span className="toggle-label">Supprimer les commentaires</span>
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={exportOptions.removeComments}
              onChange={(e) => handleOptionChange('removeComments', e.target.checked)}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>
      </div>

      {/* Export Mode Selection */}
      <h3 style={{ marginTop: '1.5rem', marginBottom: '1rem', fontSize: '1rem', fontWeight: '600' }}>
        Mode d'export
      </h3>
      <div className="export-options">
        <label className={`export-option ${exportOptions.mode === 'cdn' ? 'selected' : ''}`}>
          <input
            type="radio"
            name="exportMode"
            value="cdn"
            checked={exportOptions.mode === 'cdn'}
            onChange={(e) => handleOptionChange('mode', e.target.value)}
          />
          <div className="export-option-content">
            <div className="export-option-title">CDN</div>
            <div className="export-option-description">
              Utilise React depuis un CDN (unpkg.com). Idéal pour les prototypes.
            </div>
          </div>
        </label>

        <label className={`export-option ${exportOptions.mode === 'inline' ? 'selected' : ''}`}>
          <input
            type="radio"
            name="exportMode"
            value="inline"
            checked={exportOptions.mode === 'inline'}
            onChange={(e) => handleOptionChange('mode', e.target.value)}
          />
          <div className="export-option-content">
            <div className="export-option-title">Inline</div>
            <div className="export-option-description">
              Bundle tout le code dans un seul fichier. Idéal pour la production.
            </div>
          </div>
        </label>
      </div>

      {/* Preview Section */}
      {isConverting ? (
        <div className="loading">
          <div className="spinner"></div>
        </div>
      ) : (
        <>
          {previewError && (
            <div className="error-message">{previewError}</div>
          )}

          <div className="preview-container">
            {/* Code Preview */}
            <div className="preview-panel">
              <div className="preview-header">Code converti</div>
              <div className="preview-content">
                <pre>{convertedCode}</pre>
              </div>
            </div>

            {/* Live Preview */}
            <div className="live-preview-frame">
              <div className="live-preview-header">
                Preview en temps réel
              </div>
              <div className="live-preview-content">
                <iframe
                  ref={previewRef}
                  title="Preview"
                  style={{
                    width: '100%',
                    height: '250px',
                    border: 'none'
                  }}
                />
              </div>
            </div>
          </div>

          {/* Statistics */}
          {convertedCode && (
            <div style={{ marginTop: '1rem', padding: '1rem', background: '#f0fdf4', borderRadius: '8px' }}>
              <p style={{ margin: 0, color: '#166534' }}>
                <strong>Optimisation:</strong> {fileData.content.length} → {convertedCode.length} octets
                ({((1 - convertedCode.length / fileData.content.length) * 100).toFixed(1)}% de réduction)
              </p>
            </div>
          )}
        </>
      )}

      <div className="actions">
        <button className="btn btn-secondary" onClick={onBack}>
          Retour
        </button>
        <button
          className="btn btn-primary"
          onClick={onNext}
          disabled={isConverting || previewError}
        >
          Continuer vers l'export
        </button>
      </div>
    </div>
  )
}

export default Conversion
