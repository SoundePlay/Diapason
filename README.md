# 🎧 Diapason

Outil de training auditif pour étudiants en ingénierie du son : plusieurs modules d'exercices pour développer l'oreille — reconnaissance de tessiture, d'instruments, de rôles dans un mix, détection de présence, identification de fréquences (ear training EQ), égalisation d'une batterie et pratique de la compression.

Pas de compte utilisateur. Pas de base de données. La progression reste dans le `localStorage` du navigateur.

## Stack

- **Backend** (`backend/`) — Go, stdlib `net/http` uniquement (pas de framework, pas de dépendance externe). Sert les métadonnées d'exercices depuis des fichiers JSON plats et les fichiers audio statiques des modules 1–4.
- **Frontend** (`frontend/`) — React + TypeScript + Vite, routage avec `react-router-dom`. Tout le traitement/génération audio passe par la Web Audio API (`AudioContext`, `BiquadFilterNode`, `DynamicsCompressorNode`) — jamais une simple balise `<audio>`.
- **Déploiement** — deux conteneurs indépendants (`backend/Dockerfile`, `frontend/Dockerfile`), pensés pour Coolify + Traefik sur le même VPS que track241/Tune241.

## Démarrer en local

```bash
# Backend — API sur :8080
cd backend
go run ./cmd/server

# Frontend — Vite dev server sur :5173, proxy /api et /audio vers :8080
cd frontend
npm install
npm run dev
```

Ou avec Docker Compose (smoke-test local, pas utilisé par Coolify) :

```bash
docker compose up --build
```

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — arborescence des dossiers, choix de structure backend/frontend
- [`docs/API.md`](docs/API.md) — endpoints REST, schémas JSON par module, notes sur le grading
- [`docs/METADATA_SCHEMA.md`](docs/METADATA_SCHEMA.md) — structure des métadonnées d'exercices pour les modules 1 à 4 (banque de samples)

## Module 5 — Identification de fréquences

C'est le cœur technique du projet, implémenté de bout en bout :

- `backend/data/exercises/frequency-id.json` — 8 exercices : 4 scénarios de défauts typiques (nasillard, sibilance, criard, boueux) en QCM, et 4 exercices slider (dont un sur extrait musical plutôt que bruit rose)
- `frontend/src/audio/AudioEngine.ts` — génération de bruit rose en direct (algorithme de Paul Kellet), `FilteredVoice` pour piloter un `BiquadFilterNode` en temps réel sans zipper noise
- `frontend/src/modules/frequency-id/FrequencyIdModule.tsx` — écoute de la référence, sweep d'une sonde de comparaison (même principe que la technique enseignée en cours : booster une bande étroite et la balayer jusqu'à match perceptif), slider log-scale 20 Hz–20 kHz ou QCM selon l'exercice
- Le grading (y compris la tolérance en octaves) est fait côté serveur dans `backend/internal/exercises/grading.go`

## Assets audio

Les modules 1 à 4 ont besoin d'une vraie banque de samples (voir `backend/data/audio/README.md` et `docs/METADATA_SCHEMA.md`) — les fichiers référencés dans les JSON d'exercices sont des placeholders à remplacer par des enregistrements libres de droits avant la mise en production. Les modules 5 à 7 ne nécessitent aucun sample : tout est synthétisé en direct par la Web Audio API (bruit rose, boucle de batterie synthétisée par oscillateurs/bruit filtré).

## Déploiement Coolify/Traefik

Chaque service (`backend/`, `frontend/`) a son propre `Dockerfile` et se déploie comme **deux applications Coolify distinctes** pointant sur ce repo (build context = sous-dossier `backend/` ou `frontend/`).

**Un sous-domaine par service** — c'est l'approche recommandée : Traefik route nativement chaque sous-domaine vers son service sans configuration additionnelle, contrairement à un routing par chemin (`/api/*` vs le reste) sur un domaine unique, qui demanderait d'écrire des règles Traefik custom dans Coolify.

| Service | Domaine (exemple) | Port |
|---|---|---|
| Frontend | `diapason.example.com` | 80 |
| Backend | `api.diapason.example.com` | 8080 |

Variables d'env à définir dans Coolify :

- Backend : `DIAPASON_ALLOWED_ORIGIN=https://diapason.example.com` (l'origine du frontend, pour CORS — s'applique à `/api/*` et `/audio/*`)
- Frontend (build-time) : `VITE_API_BASE_URL=https://api.diapason.example.com` (l'URL du backend — **jamais** la même valeur que le domaine du frontend : les deux services se disputeraient alors le même hostname et Traefik ne saurait plus lequel router, ce qui se manifeste par une erreur "no available server")

Après tout changement sur `VITE_API_BASE_URL`, redéployer le frontend : c'est une variable build-time, compilée dans le bundle JS, pas lue à l'exécution.

---

_Diapason fait partie de l'écosystème SoundePlay._
