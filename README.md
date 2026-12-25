# Rehab Resilience — Application Web de Préparation Sportive

Application web responsive (ordinateur, tablette, mobile) centralisant la préparation physique, le suivi d’intensité et la planification d’endurance :

- **Programme (16 semaines)** : choix du programme en cours (hanche, genou, cheville, bas du dos, fascia plantaire), dont toutes les séances suivent la structure ; bouton « Changer » pour placer n’importe quel jour une séance d’un autre programme, une fois ou chaque semaine ; bouton « Ajouter une séance » pour aller au-delà des séances prévues (jusqu’à 7 par semaine). Échauffement et blocs optionnels, lignes personnalisées, suivi douleur / règle des 24h, mode Focus mobile (échauffement et exercices entièrement modifiables), minuteur/chrono isométrique.
- **Modèles de séances** : éditeur visuel des séances de chaque programme (blocs, catégories, réorganisation, application sur une plage de semaines).
- **Base & Critères** : catalogue complet et 100 % personnalisable des exercices, niveaux, critères de progression et liens vidéo, organisé par zone du corps (hanche, genou, cheville, bas du dos, fascia plantaire), puis par type de mouvement. Une base séparée par zone dans `src/data/exercises/`.
- **ChronoRPE (Vélo & Course)** : chronomètre haute précision, échelle de Borg CR10, analyse 3 zones (TID), courbe SVG, export PDF vectoriel et historique synchronisé.
- **Course × Vélo** : planificateur macro hybride (périodisation Canova, affûtage configurable 1–4 sem., équivalence vélo Menges 1,76× / 2,0×, garde-fou sortie longue BJSM 2025, séance qualité ~25 %, sorties faciles et fréquence personnalisable par semaine, zones 3Z/5Z, convertisseurs & table d’allures Canova).

## Stack technique

- **Frontend** : React + TypeScript + Vite + Tailwind CSS + Lucide Icons + Recharts + jsPDF
- **Backend / Données** : Firebase Auth (Google Sign-In) + Cloud Firestore (`hip-resilience-db`, règles dans `firestore.rules`)
- **Hébergement** : Google Cloud Run (`server.js` sert le build statique `dist/`)

## Développement local

```bash
npm install
npm run dev
```

## Compilation & Déploiement

```bash
# Build TypeScript + Vite
npm run build

# Déploiement sur Google Cloud Run (nécessite gcloud authentifié sur le projet GCP)
npm run deploy
```

Pour publier la dernière version de `main` depuis Google Cloud Shell :

```bash
D=$(mktemp -d) && git clone --depth 1 https://github.com/Kezakoko/hip-resilience.git "$D" && (cd "$D" && npm run deploy)
```

GitHub vérifie que chaque modification compile (`.github/workflows/verification.yml`), mais ne publie pas : le projet GCP est géré par Google et ne permet pas de créer de clé de publication.

> Les règles de sécurité Firestore se trouvent dans `firestore.rules` et le schéma dans `firebase-blueprint.json`.

## Installer sur iPhone

Dans Safari : **Partager → Sur l’écran d’accueil**. L’app s’ouvre en plein écran et se met à jour à chaque déploiement.
