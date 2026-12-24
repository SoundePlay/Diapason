# 🎧 Diapason

Outil de training auditif pour étudiants en ingénierie du son : plusieurs modules d'exercices pour développer l'oreille — reconnaissance de tessiture, d'instruments, de rôles dans un mix, détection de présence, identification de fréquences (ear training EQ), égalisation d'une batterie et pratique de la compression.

Pas de compte utilisateur, pas de base de données, pas de serveur : c'est un **site statique**. Les exercices sont embarqués dans le bundle, la correction et tout l'audio tournent dans le navigateur, la progression reste dans le `localStorage`.

## Stack

- **Site** (`frontend/`) — React + TypeScript + Vite, routage avec `react-router-dom`. Tout le traitement/génération audio passe par la Web Audio API (`BiquadFilterNode`, `DynamicsCompressorNode`, `AudioWorklet` pour le gate…). Les exercices sont dans `frontend/src/data/`, les samples des modules 1–4 dans `frontend/public/audio/`, la correction dans `frontend/src/api/grading.ts`.
- **Outils d'import** (`backend/`) — deux commandes Go (stdlib uniquement) qui téléchargent des samples depuis Freesound et Zenodo et tracent leur licence dans `frontend/public/audio/SOURCES.json`. Elles ne tournent pas en production.
- **Déploiement** — Cloudflare Pages (voir [Déploiement](#déploiement-cloudflare-pages)).

## Démarrer en local

### Prérequis

- Node.js 20+ (npm)
- Go 1.24+ — seulement pour les outils d'import de samples

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
npm run check    # vérifie la correction des exercices et les défis console
npm run build    # produit frontend/dist/, le site à publier
```

### Devcontainer

Le dépôt fournit un [devcontainer](.devcontainer/devcontainer.json) qui embarque Node 20 (le site) et Go 1.24 (les outils d'import), et la CLI GitHub.

Ouvrir le dossier dans VS Code → **Reopen in Container** (ou `devcontainer up --workspace-folder .` avec la CLI). Le script [`post-create.sh`](.devcontainer/post-create.sh) télécharge les modules Go et installe les dépendances npm.

Port forwardé : `5173` (Vite). Dans le conteneur, lancer Vite avec `--host` pour qu'il écoute sur toutes les interfaces :

```bash
cd frontend && npm run dev -- --host
```

**Claude Code** est installé dans le conteneur via la feature officielle `ghcr.io/anthropics/devcontainer-features/claude-code` — la commande `claude` est disponible directement dans le terminal, et l'extension VS Code `anthropic.claude-code` est ajoutée automatiquement.

L'authentification (`claude login`) et l'historique sont stockés dans `~/.claude`, monté sur un volume Docker nommé scopé au projet : un rebuild du conteneur ne fait pas perdre la session. Si `ANTHROPIC_API_KEY` est exportée sur la machine hôte, elle est reprise dans le conteneur via `remoteEnv`.

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — arborescence des dossiers, choix de structure
- [`docs/METADATA_SCHEMA.md`](docs/METADATA_SCHEMA.md) — structure des métadonnées d'exercices pour les modules 1 à 4 (banque de samples)

## Module 5 — Identification de fréquences

C'est le cœur technique du projet, implémenté de bout en bout :

- `frontend/src/data/exercises/frequency-id.json` — 8 exercices : 4 scénarios de défauts typiques (nasillard, sibilance, criard, boueux) en QCM, et 4 exercices slider (dont un sur extrait musical plutôt que bruit rose)
- `frontend/src/audio/AudioEngine.ts` — génération de bruit rose en direct (algorithme de Paul Kellet), `FilteredVoice` pour piloter un `BiquadFilterNode` en temps réel sans zipper noise
- `frontend/src/modules/frequency-id/FrequencyIdModule.tsx` — écoute de la référence, sweep d'une sonde de comparaison (même principe que la technique enseignée en cours : booster une bande étroite et la balayer jusqu'à match perceptif), slider log-scale 20 Hz–20 kHz ou QCM selon l'exercice
- Le grading (y compris la tolérance en octaves) est fait dans le navigateur, dans `frontend/src/api/grading.ts`

## Assets audio

Les modules 1 à 4 ont besoin d'une vraie banque de samples (voir `frontend/public/audio/README.md` et `docs/METADATA_SCHEMA.md`) — les fichiers référencés dans les JSON d'exercices sont des placeholders à remplacer par des enregistrements libres de droits avant la mise en production. Les modules 5 à 9 et la console ne nécessitent aucun sample : tout est synthétisé en direct par la Web Audio API (bruit rose, boucle de batterie synthétisée par oscillateurs/bruit filtré).

## Mises à jour des dépendances

[Renovate](renovate.json) surveille npm, Go modules, les features du devcontainer et les GitHub Actions.

**Plafond : 5 PR par semaine.** Il est obtenu par la combinaison de trois réglages dans `renovate.json` :

| Réglage | Valeur | Effet |
|---|---|---|
| `schedule` | `before 06:00 on monday` | une seule fenêtre d'ouverture de PR par semaine |
| `prHourlyLimit` | `5` | 5 PR maximum par exécution |
| `prConcurrentLimit` | `5` | jamais plus de 5 PR Renovate ouvertes en même temps |

Les mises à jour sont regroupées (frontend non-major, Go, images Docker, devcontainer, Actions) pour rester bien en dessous du plafond ; les majeures npm restent isolées pour pouvoir traiter les breaking changes une par une. Un [Dependency Dashboard](https://docs.renovatebot.com/key-concepts/dashboard/) listant tout ce qui est en attente est ouvert comme issue.

Ce fichier est uniquement la **configuration** : il ne déclenche rien par lui-même. Pour que Renovate tourne, il faut soit activer l'[app GitHub Renovate](https://github.com/apps/renovate) sur le dépôt, soit l'exécuter en self-hosted (`renovatebot/github-action` ou l'image `renovate/renovate`) depuis la CI. Dans les deux cas `renovate.json` est lu à l'identique — la fenêtre hebdomadaire du `schedule` suppose juste que le runner déclenche au moins une fois entre 00:00 et 06:00 le lundi.

## Déploiement Cloudflare Pages

Le site est statique : Cloudflare Pages construit `frontend/` à chaque push sur `main` et sert `frontend/dist/` depuis son réseau. Rien ne tourne côté serveur, donc rien ne s'endort ni ne tombe.

**Créer le projet** : tableau de bord Cloudflare → *Workers & Pages* → *Create* → *Pages* → *Connect to Git* → choisir ce dépôt.

| Réglage | Valeur |
|---|---|
| Production branch | `main` |
| Framework preset | `React (Vite)` (ou *None*) |
| Root directory | `frontend` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Variables d'environnement | aucune |

Les routes du site (`/console`, `/gate-match`…) marchent sans réglage : sans `404.html`, Pages renvoie `index.html` pour toute URL inconnue et React Router prend le relais.

**Sous-domaine chez IONOS** (le domaine reste chez IONOS, rien n'est transféré) :

1. Dans le projet Pages → *Custom domains* → *Set up a custom domain* → `diapason.kernel-it.com`. Cloudflare affiche le CNAME à créer.
2. Chez IONOS, dans le DNS de `kernel-it.com` : un enregistrement `CNAME` `diapason` → `<projet>.pages.dev` (remplacer l'éventuel enregistrement `A` vers l'ancien VPS).
3. Cloudflare vérifie le DNS et émet le certificat HTTPS.

Faire l'étape 1 avant la 2 : un CNAME qui pointe vers Pages avant que le domaine y soit déclaré renvoie une erreur.

**Limites du plan gratuit** à garder en tête : 500 builds par mois pour tout le compte, 20 000 fichiers et 25 Mo par fichier. Si la banque de samples grossit (stems WAV…), la placer sur Cloudflare R2 et faire pointer les `audioUrl` des exercices vers R2.

---

_Diapason fait partie de l'écosystème SoundePlay._

## Licence

Code sous licence [GNU AGPL-3.0 ou ultérieure](LICENSE).

Les sons de `frontend/public/audio` gardent leur licence d'origine (CC0 ou CC BY), indiquée pour chacun dans `frontend/public/audio/SOURCES.json`.
