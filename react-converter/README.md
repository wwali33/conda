# React Converter

Convertissez vos composants React JSX/TSX en fichiers HTML standalone fonctionnels.

## ✨ Fonctionnalités

- **Preview Temps Réel** - Visualisez le résultat avant export
- **Optimisation Auto** - Tree-shaking et minification inclus  
- **CDN ou Inline** - Choisissez votre mode d'export
- **API REST** - Intégration CI/CD automatique
- **CLI Professionnel** - Utilisable en ligne de commande
- **Support TypeScript** - Supprime automatiquement les annotations
- **Détection Auto** - Détecte et extrait les hooks React automatiquement
- **Navigation Fluide** - Cliquez sur les étapes pour naviguer librement

## 🚀 Installation

```bash
cd react-converter
npm install
```

## 📖 Usage

### Interface Web

```bash
# Lancer le frontend
npm run dev

# Lancer l'API (dans un autre terminal)
npm run server
```

Ouvrez http://localhost:3000

### Workflow

1. **Upload** - Glissez-déposez votre fichier JSX/TSX ou cliquez pour sélectionner
2. **Analyse** - Visualisez les stats (lignes, composants, hooks, complexité)
3. **Conversion** - Preview en temps réel avec options d'optimisation
4. **Export** - Téléchargez le fichier HTML standalone

💡 **Astuce**: Cliquez sur n'importe quel titre d'étape pour y revenir!

### CLI

```bash
# Fichier unique
npm run convert -- MonComposant.jsx -o output.html

# Plusieurs fichiers
npm run convert -- src/*.jsx --outdir dist/

# Avec minification
npm run convert -- App.jsx -o app.html --minify

# Mode verbose
npm run convert -- Component.tsx -o comp.html -v
```

### API REST

```bash
# Démarrer le serveur
npm run server

# Convertir un fichier
curl -X POST \
  -F "file=@Component.jsx" \
  -F "minify=true" \
  -F "treeShaking=true" \
  http://localhost:3001/api/convert

# Health check
curl http://localhost:3001/api/health
```

## 🎯 Comment ça marche

L'application utilise **Babel Standalone** pour compiler le JSX dans le navigateur au lieu de faire une conversion manuelle cassée.

### Transformation

```javascript
// Avant (votre code React)
import React, { useState } from 'react';

export default function Counter() {
  const [count, setCount] = useState(0);
  
  return (
    <div>
      <h1>Count: {count}</h1>
      <button onClick={() => setCount(count + 1)}>+</button>
    </div>
  );
}
```

```javascript
// Après (code transformé)
const { useState } = React;

function Counter() {
  const [count, setCount] = useState(0);
  
  return (
    <div>
      <h1>Count: {count}</h1>
      <button onClick={() => setCount(count + 1)}>+</button>
    </div>
  );
}

window.Counter = Counter;
```

Le JSX reste intact et Babel le compile dans le HTML généré avec `<script type="text/babel">`.

## 📁 Structure

```
react-converter/
├── src/
│   ├── components/
│   │   ├── FileUpload.jsx      # Étape 1: Upload
│   │   ├── Analysis.jsx        # Étape 2: Analyse
│   │   ├── Conversion.jsx      # Étape 3: Preview + Options
│   │   └── Export.jsx          # Étape 4: Export
│   ├── utils/
│   │   └── converter.js        # Logique de transformation
│   ├── App.jsx                 # Application principale
│   ├── main.jsx                # Point d'entrée
│   └── index.css               # Styles
├── server/
│   └── index.js                # API Express
├── bin/
│   └── react-converter.js      # CLI
├── package.json
└── vite.config.js
```

## 🔧 API CLI

### Options

| Option | Description |
|--------|-------------|
| `-o, --output <file>` | Fichier de sortie |
| `--outdir <dir>` | Répertoire de sortie |
| `-m, --minify` | Minifier le code |
| `--inline` | Mode inline |
| `-v, --verbose` | Affichage détaillé |
| `-h, --help` | Aide |

## 🌐 API REST

### Endpoints

#### `POST /api/convert`

Convertit un fichier React unique.

**Paramètres:**
- `file` - Fichier JSX/TSX (multipart/form-data)
- `minify` - Boolean (optionnel)
- `treeShaking` - Boolean (optionnel)
- `removeComments` - Boolean (optionnel)
- `mode` - `cdn` ou `inline` (optionnel)

**Réponse:**
```json
{
  "success": true,
  "code": "// Exported component: Counter\n...",
  "stats": {
    "originalSize": 1024,
    "convertedSize": 512,
    "savings": "50.0%"
  }
}
```

#### `POST /api/convert/batch`

Convertit plusieurs fichiers (max 10).

#### `POST /api/analyze`

Analyse un fichier sans conversion.

#### `GET /api/health`

Health check pour CI/CD.

## 🐛 Corrections des bugs

Cette version corrige tous les bugs:

✅ **Navigation** - Cliquez sur les titres pour naviguer entre les étapes  
✅ **React/ReactDOM CDN** - Toujours inclus  
✅ **Pattern matching hooks** - Gère `import React, { useState }` et `import { useState }`  
✅ **Babel in-browser** - Utilise `type="text/babel"` au lieu de conversion manuelle  
✅ **Détection composant** - Détecte automatiquement le nom du composant exporté  
✅ **Minification sûre** - Ne casse pas la syntaxe JSX  

## 📦 Technologies

- **React 18** - UI Framework
- **Vite** - Build tool
- **Babel Standalone** - JSX compilation in-browser
- **Express** - API REST
- **Multer** - Upload de fichiers

## 🤝 Contribution

Ce projet fait partie du repository conda (package manager).

## 📝 Licence

BSD-3-Clause (même licence que le projet parent conda)

---

**Créé avec Claude Code** 🤖
