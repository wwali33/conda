import React, { useState, useRef } from 'react'

const EXAMPLE_CODE = `import React, { useState } from 'react';

function Counter() {
  const [count, setCount] = useState(0);

  return (
    <div className="counter">
      <h1>Compteur: {count}</h1>
      <button onClick={() => setCount(count + 1)}>
        Incrémenter
      </button>
      <button onClick={() => setCount(count - 1)}>
        Décrémenter
      </button>
    </div>
  );
}

export default Counter;`

function FileUpload({ onUpload }) {
  const [isDragOver, setIsDragOver] = useState(false)
  const fileInputRef = useRef(null)

  const handleDragOver = (e) => {
    e.preventDefault()
    setIsDragOver(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    setIsDragOver(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file) {
      processFile(file)
    }
  }

  const handleFileSelect = (e) => {
    const file = e.target.files[0]
    if (file) {
      processFile(file)
    }
  }

  const processFile = (file) => {
    const validExtensions = ['.jsx', '.tsx', '.js', '.ts']
    const extension = '.' + file.name.split('.').pop().toLowerCase()

    if (!validExtensions.includes(extension)) {
      alert('Veuillez sélectionner un fichier .jsx ou .tsx')
      return
    }

    const reader = new FileReader()
    reader.onload = (e) => {
      onUpload(file, e.target.result)
    }
    reader.readAsText(file)
  }

  const loadExample = () => {
    const fakeFile = new File([EXAMPLE_CODE], 'Counter.jsx', { type: 'text/javascript' })
    onUpload(fakeFile, EXAMPLE_CODE)
  }

  return (
    <div className="card">
      <h2 className="card-title">Étape 1 : Upload de votre fichier React</h2>

      <div
        className={`upload-zone ${isDragOver ? 'dragover' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <p>Glissez votre fichier .jsx ou .tsx ici</p>
        <small>ou cliquez pour sélectionner</small>

        <input
          ref={fileInputRef}
          type="file"
          accept=".jsx,.tsx,.js,.ts"
          onChange={handleFileSelect}
          style={{ display: 'none' }}
        />

        <div style={{ marginTop: '1rem' }}>
          <button className="btn btn-primary" onClick={(e) => e.stopPropagation()}>
            Choisir un fichier
          </button>
        </div>
      </div>

      <a
        href="#"
        className="example-link"
        onClick={(e) => {
          e.preventDefault()
          loadExample()
        }}
      >
        Essayer avec un exemple
      </a>
    </div>
  )
}

export default FileUpload
