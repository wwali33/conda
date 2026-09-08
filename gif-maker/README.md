# GIF Studio

Application web pour assembler un lot d'images en GIF animé.

Tout fonctionne **côté navigateur** : aucune image n'est envoyée sur un serveur,
aucune dépendance externe, aucun build. Le fichier `index.html` est autonome.

## Utilisation

Ouvrir `gif-maker/index.html` dans un navigateur (double-clic, ou
`python -m http.server` puis http://localhost:8000/gif-maker/).

1. **Importer** — glisser-déposer les images sur la zone prévue, ou cliquer sur
   « Choisir des fichiers » (PNG, JPEG, WebP, AVIF, GIF).
2. **Sélectionner dans l'ordre** — cliquer sur les vignettes de la bibliothèque :
   l'ordre des clics devient l'ordre des images du GIF. Une même image peut être
   ajoutée plusieurs fois. Le montage se réordonne ensuite par glisser-déposer ou
   avec les boutons `‹` / `›`, et chaque image peut recevoir sa propre durée.
3. **Régler et lancer** — taille, cadrage, couleur de fond, durée, boucle,
   palette, tramage, aller-retour, puis « Créer le GIF animé ». Le résultat
   s'affiche avec sa taille et un bouton de téléchargement.

## Réglages

| Réglage | Effet |
| --- | --- |
| Taille max | Redimensionne sur le côté le plus long de la 1re image (jamais d'agrandissement) |
| Cadrage | `Contenir` (image entière + fond) ou `Remplir` (rogne pour occuper le cadre) |
| Durée / image | Durée par défaut en ms ; surchargeable image par image dans le montage |
| Lecture | Boucle infinie ou lecture unique |
| Palette | `Par image` (plus fidèle) ou `Globale` (couleurs stables entre images, fichier plus léger) |
| Couleurs | 256 à 32 — moins de couleurs = fichier plus léger |
| Tramage | Diffusion d'erreur Floyd–Steinberg, adoucit les dégradés |
| Aller-retour | Rejoue la séquence à l'envers pour un effet ping-pong |

Le GIF stocke les durées par centièmes de seconde : elles sont arrondies au
multiple de 10 ms le plus proche, avec un minimum de 20 ms.

## Comment c'est fait

L'encodeur GIF89a est écrit à la main dans `index.html` (aucune bibliothèque) :

- quantification des couleurs par **median cut** sur un histogramme 15 bits,
  en palette locale (par image) ou globale ;
- table de correspondance couleur → index précalculée, avec tramage
  **Floyd–Steinberg** optionnel ;
- compression **LZW** (variante GIF, codes de 2 à 12 bits, réinitialisation du
  dictionnaire), écriture des blocs GCE / descripteur d'image / palette locale
  et de l'extension NETSCAPE2.0 pour la boucle.

Le rendu s'exécute image par image en rendant la main au navigateur entre
chacune, ce qui garde l'interface réactive et alimente la barre de progression.

## Tests

L'encodeur et l'interface ont été validés en générant des GIF puis en les
relisant avec un décodeur indépendant (Pillow) : restitution exacte des aplats
de couleur et d'un damier, erreur moyenne des dégradés, comptage et durée des
images, drapeau de boucle, et égalité octet pour octet sur une image de bruit
aléatoire — ce dernier cas force le remplissage et la réinitialisation du
dictionnaire LZW. Un test de bout en bout dans Chromium couvre l'import,
la sélection ordonnée, le réordonnancement par glisser-déposer, les durées par
image, l'aller-retour et le GIF téléchargé.
