# 🎧 Diapason

Outil de training auditif pour étudiants en ingénierie du son : plusieurs modules d'exercices pour développer l'oreille — reconnaissance de tessiture, d'instruments, de rôles dans un mix, détection de présence, identification de fréquences (ear training EQ), égalisation d'une batterie et pratique de la compression.

Pas de compte utilisateur. Pas de base de données. La progression reste dans le `localStorage` du navigateur.

## Stack

- **Backend** (`backend/`) — Go, stdlib `net/http` uniquement (pas de framework, pas de dépendance externe). Sert les métadonnées d'exercices depuis des fichiers JSON plats et les fichiers audio statiques des modules 1–4.
- **Frontend** (`frontend/`) — React + TypeScript + Vite, routage avec `react-router-dom`. Tout le traitement/génération audio passe par la Web Audio API (`AudioContext`, `BiquadFilterNode`, `DynamicsCompressorNode`) — jamais une simple balise `<audio>`.
- **Déploiement** — deux conteneurs indépendants (`backend/Dockerfile`, `frontend/Dockerfile`), pensés pour Coolify + Traefik sur le même VPS que track241/Tune241.

## Démarrer en local

### Prérequis

- Go 1.24+
- Node.js 20+ (npm)

### Backend — API sur `:8080`

```bash
cd backend
go run ./cmd/server
```

Zéro config nécessaire : tout a une valeur par défaut, surchargeable par variable d'env si besoin.

| Variable | Défaut | Rôle |
|---|---|---|
| `DIAPASON_ADDR` | `:8080` | adresse d'écoute du serveur HTTP. `PORT`, si la plateforme l'injecte, est prioritaire |
| `DIAPASON_DATA_DIR` | `./data` | dossier contenant `modules.json`, `exercises/*.json` et `audio/*` |
| `DIAPASON_ALLOWED_ORIGIN` | `*` | origine autorisée en CORS (à restreindre en production) |
| `DIAPASON_STATIC_DIR` | *(vide)* | dossier du bundle React à servir sur `/` ; vide = API seule (le dev local laisse Vite servir le front) |

### Frontend — Vite dev server sur `:5173`

```bash
cd frontend
npm install
npm run dev
```

Le backend doit tourner en parallèle : Vite proxifie `/api` et `/audio` vers `http://localhost:8080` (voir `frontend/vite.config.ts`).

Ouvrir [http://localhost:5173](http://localhost:5173) — la page d'accueil liste les modules d'exercices.

### Avec Docker Compose

Smoke-test local des deux images Docker, pas utilisé par Coolify (voir [Déploiement](#déploiement-coolifytraefik) plus bas) :

```bash
docker compose up --build
```

Sert le frontend sur `http://localhost:5173` et l'API sur `http://localhost:8080`.

### Devcontainer

Le dépôt fournit un [devcontainer](.devcontainer/devcontainer.json) qui embarque les deux toolchains (Go 1.24 + Node 20, alignés sur les `Dockerfile`), Docker-in-Docker pour `docker compose`, et la CLI GitHub.

Ouvrir le dossier dans VS Code → **Reopen in Container** (ou `devcontainer up --workspace-folder .` avec la CLI). Le script [`post-create.sh`](.devcontainer/post-create.sh) télécharge les modules Go et installe les dépendances npm.

Ports forwardés : `8080` (API) et `5173` (Vite). Dans le conteneur, lancer Vite avec `--host` pour qu'il écoute sur toutes les interfaces :

```bash
cd frontend && npm run dev -- --host
```

**Claude Code** est installé dans le conteneur via la feature officielle `ghcr.io/anthropics/devcontainer-features/claude-code` — la commande `claude` est disponible directement dans le terminal, et l'extension VS Code `anthropic.claude-code` est ajoutée automatiquement.

L'authentification (`claude login`) et l'historique sont stockés dans `~/.claude`, monté sur un volume Docker nommé scopé au projet : un rebuild du conteneur ne fait pas perdre la session. Si `ANTHROPIC_API_KEY` est exportée sur la machine hôte, elle est reprise dans le conteneur via `remoteEnv`.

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

## Mises à jour des dépendances

[Renovate](renovate.json) surveille npm, Go modules, les images Docker, les features du devcontainer et les GitHub Actions.

**Plafond : 5 PR par semaine.** Il est obtenu par la combinaison de trois réglages dans `renovate.json` :

| Réglage | Valeur | Effet |
|---|---|---|
| `schedule` | `before 06:00 on monday` | une seule fenêtre d'ouverture de PR par semaine |
| `prHourlyLimit` | `5` | 5 PR maximum par exécution |
| `prConcurrentLimit` | `5` | jamais plus de 5 PR Renovate ouvertes en même temps |

Les mises à jour sont regroupées (frontend non-major, Go, images Docker, devcontainer, Actions) pour rester bien en dessous du plafond ; les majeures npm restent isolées pour pouvoir traiter les breaking changes une par une. Un [Dependency Dashboard](https://docs.renovatebot.com/key-concepts/dashboard/) listant tout ce qui est en attente est ouvert comme issue.

Ce fichier est uniquement la **configuration** : il ne déclenche rien par lui-même. Pour que Renovate tourne, il faut soit activer l'[app GitHub Renovate](https://github.com/apps/renovate) sur le dépôt, soit l'exécuter en self-hosted (`renovatebot/github-action` ou l'image `renovate/renovate`) depuis la CI. Dans les deux cas `renovate.json` est lu à l'identique — la fenêtre hebdomadaire du `schedule` suppose juste que le runner déclenche au moins une fois entre 00:00 et 06:00 le lundi.

## Déploiement Coolify (Railpack, une seule application)

Le repo se déploie comme **une seule application Coolify**. Railpack construit le frontend et le backend dans la même image, et le serveur Go sert le bundle React en plus de l'API : un conteneur, un domaine, pas de CORS.

C'est [`railpack.json`](railpack.json) à la racine qui décrit ce build : deux étapes (`web` — `npm ci` puis `vite build` ; `api` — `go build ./cmd/server`) fusionnées dans l'image finale via `deploy.inputs`.

| Champ Coolify | Valeur |
|---|---|
| Build strategy | Railpack |
| Base directory | `/` |
| Ports exposes | `8080` — et si Coolify injecte un `PORT`, mets la même valeur des deux côtés (l'app suit `PORT`) |
| Port mappings | *(vide — Traefik route par domaine)* |
| Health check path | `/healthz` — la sonde dédiée (sur `/`, c'est le SPA qui répond) |
| Watch paths | `backend/**`, `frontend/**`, `railpack.json` |

**Aucune variable d'environnement à définir** : `railpack.json` fixe déjà `DIAPASON_DATA_DIR` et `DIAPASON_STATIC_DIR` pour le runtime, et le port suit `PORT` ou `:8080` à défaut.

`VITE_API_BASE_URL` n'a aucun effet ici, et c'est voulu : l'étape `web` de `railpack.json` build avec `env VITE_API_BASE_URL= `, ce qui neutralise la variable même si elle traîne encore dans l'environnement Coolify. Le frontend tape donc toujours en relatif sur sa propre origine (`frontend/src/api/client.ts`), ce qui est le but du déploiement mono-conteneur.

Ce garde-fou est nécessaire parce que la variable est figée dans le bundle au moment du `vite build` : une valeur oubliée pointant vers un sous-domaine `api.` désormais inexistant produit un « Failed to fetch » côté navigateur, alors que le conteneur, lui, va parfaitement bien. (Un `variables` d'étape ne suffit pas : il ne masque pas l'environnement de la plateforme.)

### Repasser à deux services

`backend/Dockerfile` et `frontend/Dockerfile` restent valides — ils servent au `docker compose up` local, et permettent de déployer **deux applications Coolify distinctes** (un sous-domaine chacune) si l'API et le front doivent évoluer séparément. Dans ce cas, et seulement dans ce cas :

- Backend : `DIAPASON_ALLOWED_ORIGIN=https://diapason.example.com` (l'origine du frontend, pour CORS), et `DIAPASON_STATIC_DIR` laissée vide
- Frontend (**build-time**) : `VITE_API_BASE_URL=https://api.diapason.example.com` — jamais la même valeur que le domaine du frontend, sinon les deux services se disputent le même hostname et Traefik renvoie « no available server »

`VITE_API_BASE_URL` étant compilée dans le bundle, tout changement impose un redéploiement du frontend.

---

_Diapason fait partie de l'écosystème SoundePlay._
