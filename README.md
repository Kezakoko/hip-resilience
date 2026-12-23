# Hip Resilience — Application Web de Préparation Sportive

Application web responsive (ordinateur, tablette, mobile) centralisant la préparation physique, le suivi d’intensité et la planification d’endurance :

- **Programme (16 semaines)** : suivi structuré de renforcement, mobilité et contrôle de la hanche (Séances A / B en alternance, échauffement dynamique WU optionnel par séance, ajout de lignes personnalisées, suivi douleur / règle des 24h, mode Focus mobile, minuteur/chrono isométrique).
- **Personnaliser A & B** : éditeur visuel des modèles de séances (blocs, catégories, réorganisation, application sur une plage de semaines).
- **Base & Critères** : catalogue complet et 100 % personnalisable des exercices, niveaux, critères de progression et liens vidéo.
- **ChronoRPE (Vélo & Course)** : chronomètre haute précision, échelle de Borg CR10, analyse 3 zones (TID), courbe SVG, export PDF vectoriel et historique synchronisé.
- **Course × Vélo** : planificateur macro hybride (périodisation Canova, affûtage configurable 1–4 sem., équivalence vélo Menges 1,76× / 2,0×, garde-fou sortie longue BJSM 2025, séance qualité ~25 %, sorties faciles et fréquence personnalisable par semaine, zones 3Z/5Z, convertisseurs & table d’allures Canova).

## Stack technique

- **Frontend** : React + TypeScript + Vite + Tailwind CSS + Lucide Icons + Recharts + jsPDF
- **Backend / Données** : Firebase Auth (Google Sign-In) + Cloud Firestore (`hip-resilience-db`, règles dans `firestore.rules`)
- **Hébergement** : Firebase Hosting (`firebase.json`), publié automatiquement depuis `main`. L’ancien hébergement Google Cloud Run (`server.js`) reste déployable à la main

## Développement local

```bash
npm install
npm run dev
```

## Publication automatique

Chaque modification qui arrive sur `main` est compilée puis publiée sur Firebase Hosting par `.github/workflows/deploy.yml`. Les branches `claude/**` et les pull requests sont seulement compilées. Si la compilation échoue, rien n’est publié.

Le site est hébergé dans un projet Firebase séparé : `articulate-bulwark-km2sj`, qui garde les données et la connexion Google, est géré par Google et ne permet pas de créer de clé de publication. Le projet cible est lu dans la clé.

Prérequis : Firebase Hosting activé sur ce projet séparé, son domaine `*.web.app` ajouté aux domaines autorisés de Firebase Authentication dans `articulate-bulwark-km2sj`, et un secret GitHub Actions `FIREBASE_SERVICE_ACCOUNT` contenant la clé JSON d’un compte de service (rôles *Firebase Hosting Admin* et *API Keys Viewer*). Ne jamais ajouter cette clé au dépôt, qui est public.

Les règles Firestore (`firestore.rules`) ne sont **pas** publiées automatiquement.

## Compilation & Déploiement manuel (Cloud Run)

```bash
# Build TypeScript + Vite
npm run build

# Déploiement sur Google Cloud Run (nécessite gcloud authentifié sur le projet GCP)
npm run deploy
```

> Les règles de sécurité Firestore se trouvent dans `firestore.rules` et le schéma dans `firebase-blueprint.json`.
