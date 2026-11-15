import React, { useState, useCallback } from 'react'
import FileUpload from './components/FileUpload'
import Analysis from './components/Analysis'
import Conversion from './components/Conversion'
import Export from './components/Export'

const STEPS = [
  { id: 1, label: 'Upload' },
  { id: 2, label: 'Analyse' },
  { id: 3, label: 'Conversion' },
  { id: 4, label: 'Export' }
]

const FEATURES = [
  {
    icon: '👁️',
    title: 'Preview Temps Réel',
    description: 'Visualisez le résultat avant export'
  },
  {
    icon: '⚡',
    title: 'Optimisation Auto',
    description: 'Tree-shaking et minification inclus'
  },
  {
    icon: '🌐',
    title: 'CDN ou Inline',
    description: "Choisissez votre mode d'export"
  },
  {
    icon: '🔌',
    title: 'API REST',
    description: 'Intégration CI/CD automatique'
  }
]

function App() {
  const [currentStep, setCurrentStep] = useState(1)
  const [fileData, setFileData] = useState(null)
  const [analysisResult, setAnalysisResult] = useState(null)
  const [conversionResult, setConversionResult] = useState(null)
  const [exportOptions, setExportOptions] = useState({
    mode: 'inline',
    minify: true,
    treeShaking: true,
    removeComments: true
  })

  const handleFileUpload = useCallback((file, content) => {
    setFileData({ file, content })
    setCurrentStep(2)
  }, [])

  const handleAnalysisComplete = useCallback((result) => {
    setAnalysisResult(result)
  }, [])

  const handleConversionComplete = useCallback((result) => {
    setConversionResult(result)
  }, [])

  const goToStep = (step) => {
    // Permet de naviguer vers n'importe quelle étape accessible
    if (step === 1) {
      // Toujours accessible
      setCurrentStep(step)
    } else if (step === 2 && fileData) {
      // Accessible si un fichier est uploadé
      setCurrentStep(step)
    } else if (step === 3 && fileData && analysisResult) {
      // Accessible si fichier uploadé et analysé
      setCurrentStep(step)
    } else if (step === 4 && fileData && analysisResult && conversionResult) {
      // Accessible si tout est complété
      setCurrentStep(step)
    }
  }

  const canProceed = () => {
    switch (currentStep) {
      case 1:
        return fileData !== null
      case 2:
        return analysisResult !== null
      case 3:
        return conversionResult !== null
      default:
        return false
    }
  }

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <FileUpload
            onUpload={handleFileUpload}
          />
        )
      case 2:
        return (
          <Analysis
            fileData={fileData}
            onAnalysisComplete={handleAnalysisComplete}
            onNext={() => setCurrentStep(3)}
            onBack={() => setCurrentStep(1)}
          />
        )
      case 3:
        return (
          <Conversion
            fileData={fileData}
            analysisResult={analysisResult}
            exportOptions={exportOptions}
            setExportOptions={setExportOptions}
            onConversionComplete={handleConversionComplete}
            onNext={() => setCurrentStep(4)}
            onBack={() => setCurrentStep(2)}
          />
        )
      case 4:
        return (
          <Export
            fileData={fileData}
            conversionResult={conversionResult}
            exportOptions={exportOptions}
            onBack={() => setCurrentStep(3)}
            onReset={() => {
              setCurrentStep(1)
              setFileData(null)
              setAnalysisResult(null)
              setConversionResult(null)
            }}
          />
        )
      default:
        return null
    }
  }

  const isStepAccessible = (step) => {
    if (step === 1) return true
    if (step === 2) return fileData !== null
    if (step === 3) return fileData !== null && analysisResult !== null
    if (step === 4) return fileData !== null && analysisResult !== null && conversionResult !== null
    return false
  }

  return (
    <div className="app">
      {/* Stepper */}
      <div className="stepper">
        {STEPS.map((step) => {
          const accessible = isStepAccessible(step.id)
          return (
            <div
              key={step.id}
              className={`step ${currentStep === step.id ? 'active' : ''} ${currentStep > step.id ? 'completed' : ''} ${!accessible ? 'disabled' : ''}`}
              onClick={() => goToStep(step.id)}
              style={{ cursor: accessible ? 'pointer' : 'not-allowed', opacity: accessible ? 1 : 0.5 }}
            >
              <div className="step-number">
                {currentStep > step.id ? '✓' : step.id}
              </div>
              <span className="step-label">{step.label}</span>
            </div>
          )
        })}
      </div>

      {/* Main Content */}
      {renderStep()}

      {/* Features Grid - Show only on first step */}
      {currentStep === 1 && (
        <div className="features-grid">
          {FEATURES.map((feature, index) => (
            <div key={index} className="feature-card">
              <div className="feature-icon">{feature.icon}</div>
              <h3 className="feature-title">{feature.title}</h3>
              <p className="feature-description">{feature.description}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default App
