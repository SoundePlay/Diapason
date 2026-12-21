# Structure de métadonnées — modules 1 à 4 (reconnaissance)

Chaque module a son propre fichier `frontend/src/data/exercises/<module>.json` : un tableau d'objets `Exercise`. Le champ `audioUrl` pointe vers un fichier statique servi sous `/audio/...` (dossier `frontend/public/audio/`).

## Champs communs

```ts
interface Exercise {
  id: string;            // unique globalement, tous modules confondus
  module: ModuleId;
  prompt: string;        // question posée à l'utilisateur
  audioUrl: string;      // ex: "/audio/choir/extract_soprano_01.mp3"
  options: { id: string; label: string }[];
  answer: unknown;       // forme dépendante du module, voir frontend/src/api/grading.ts
  explanation: string;   // feedback pédagogique court affiché après réponse
  tolerance?: number;    // inutilisé pour les modules 1-4 (grading exact ou F1)
}
```

## Tags recommandés par fichier audio source

Avant de générer les entrées JSON, il est utile de garder une fiche de métadonnées par fichier audio brut (hors du JSON des exercices, juste pour organiser la banque de samples) :

```json
{
  "file": "choir/extract_soprano_01.mp3",
  "source": "production propre | CC-BY | banque libre de droits (nom)",
  "license": "CC-BY-4.0",
  "durationSec": 12,
  "tessitura": "soprano",              // module 1
  "instrumentsPresent": ["choir"],     // module 2
  "instrumentRoles": {},               // module 3, si applicable
  "notes": "voix soliste mise en avant à partir de 0:03"
}
```

Ce fichier de traçabilité (par ex. `frontend/public/audio/SOURCES.json`, à créer au fur et à mesure de l'ajout de vrais samples) permet de vérifier rapidement la licence de chaque extrait avant mise en prod — il n'est pas lu par le site, contrairement aux fichiers `exercises/*.json`.

## Module 1 — `choir-tessitura`

```json
{
  "id": "choir-1",
  "module": "choir-tessitura",
  "prompt": "Écoute cet extrait choral. Quelle est la tessiture de la voix mise en avant ?",
  "audioUrl": "/audio/choir/extract_soprano_01.mp3",
  "options": [
    { "id": "soprano", "label": "Soprano" },
    { "id": "alto", "label": "Alto" },
    { "id": "tenor", "label": "Ténor" },
    { "id": "bass", "label": "Basse" }
  ],
  "answer": { "optionId": "soprano" },
  "explanation": "…"
}
```

## Module 2 — `instrument-recognition`

`answer.optionIds` liste tous les instruments réellement présents ; `options` peut en proposer davantage (distracteurs). Grading en F1 → crédit partiel si l'utilisateur en trouve une partie sans ajouter de faux positifs.

```json
{
  "id": "instr-rec-1",
  "module": "instrument-recognition",
  "prompt": "Écoute ce mix. Quels instruments reconnais-tu ?",
  "audioUrl": "/audio/mix/rock_band_01.mp3",
  "options": [
    { "id": "electric-guitar", "label": "Guitare électrique" },
    { "id": "bass", "label": "Basse" },
    { "id": "drums", "label": "Batterie" },
    { "id": "piano", "label": "Piano" }
  ],
  "answer": { "optionIds": ["electric-guitar", "bass", "drums"] },
  "explanation": "…"
}
```

## Module 3 — `instrument-role`

Options fixes recommandées (les 5 fonctions citées dans le brief) pour rester cohérent d'un exercice à l'autre :

```json
{
  "id": "instr-role-1",
  "module": "instrument-role",
  "prompt": "Concentre-toi sur la basse dans ce mix. Quelle est sa fonction dans l'arrangement ?",
  "audioUrl": "/audio/mix/pop_track_bass_focus_01.mp3",
  "options": [
    { "id": "melody", "label": "Mélodie" },
    { "id": "harmony", "label": "Harmonie" },
    { "id": "bassline", "label": "Ligne de basse" },
    { "id": "rhythm", "label": "Rythmique" },
    { "id": "texture", "label": "Texture / pad" }
  ],
  "answer": { "optionId": "bassline" },
  "explanation": "…"
}
```

## Module 4 — `presence-detection`

Toujours deux options `yes`/`no` ; `answer.present` est un booléen. Mélanger volontairement des mix positifs et négatifs pour un même instrument-cible évite le biais de réponse ("l'instrument demandé est toujours présent").

```json
{
  "id": "presence-1",
  "module": "presence-detection",
  "prompt": "Est-ce qu'il y a un piano dans cet extrait ?",
  "audioUrl": "/audio/mix/pop_track_01.mp3",
  "options": [
    { "id": "yes", "label": "Oui" },
    { "id": "no", "label": "Non" }
  ],
  "answer": { "present": true },
  "explanation": "…"
}
```

## Outils d'import — `SOURCES.json`

`frontend/public/audio/SOURCES.json` est le registre de provenance/licence de chaque fichier audio — séparé des `exercises/*.json` que lit le site. Chaque entrée :

```ts
interface SourceEntry {
  file: string;          // chemin relatif à frontend/public/audio/, ex: "choir/12345.mp3"
  source: string;        // "freesound" | "zenodo:musdb18" | "zenodo:medleydb"
  sourceId: string;      // id Freesound du son, id du record Zenodo, etc.
  sourceUrl: string;     // lien permanent vers la page d'origine (attribution)
  license: string;       // telle que rapportée par la source, verbatim
  author?: string;       // pseudo/artiste — obligatoire pour respecter une licence CC-BY
  tags?: string[];
  durationSec?: number;
  downloadedAt: string;  // RFC3339
  reviewed: boolean;     // false tant qu'un humain n'a pas écouté et catégorisé le fichier
}
```

Deux CLI dans `backend/cmd/` alimentent ce registre automatiquement — aucun des deux n'écrit dans `exercises/*.json` : catégoriser un extrait (quelle tessiture, quels instruments, quelle bonne réponse) reste une décision humaine après écoute.

### `importer-freesound` — modules 1-4 via l'[API Freesound](https://freesound.org/docs/api/)

```bash
export FREESOUND_API_KEY=xxxx   # clé gratuite : https://freesound.org/apiv2/apply/
cd backend
go run ./cmd/importer-freesound \
  -query "choir soprano solo" \
  -filter 'license:"Creative Commons 0"' \
  -out ../frontend/public/audio/choir \
  -limit 10
```

Télécharge les previews mp3 correspondant à la recherche, et ajoute une entrée par fichier dans `SOURCES.json` (licence, auteur, tags, lien permalien).

### `importer-zenodo` — MUSDB18 / MedleyDB via l'[API Zenodo](https://developers.zenodo.org)

Ces deux datasets sont hébergés sur Zenodo mais leur accès est **soumis à approbation manuelle** — ni cet outil ni un script ne peuvent contourner cette étape, elle passe forcément par un humain connecté sur zenodo.org.

**1. Créer un compte Zenodo** (si pas déjà fait) sur [zenodo.org](https://zenodo.org/) — inscription par email ou via GitHub/ORCID.

**2. Demander l'accès au dataset** :
- Ouvrir la page du record — [MUSDB18](https://zenodo.org/records/1117372) (ou la page MedleyDB correspondante)
- Repérer le formulaire "Request access" sur la page (visible une fois connecté, sur un record à accès restreint)
- Remplir le motif de la demande (usage pédagogique — mentionner Diapason, l'outil de training auditif) et l'email de contact
- Envoyer la demande. L'approbation est manuelle par les mainteneurs du dataset — le délai n'est pas garanti par Zenodo, ça peut prendre de quelques heures à plusieurs jours.

**3. Une fois approuvé, créer un token d'accès personnel** :
- Aller sur [zenodo.org/account/settings/applications/](https://zenodo.org/account/settings/applications/) (menu utilisateur en haut à droite → Applications)
- Cliquer sur **"New token"**, lui donner un nom (ex. "diapason-importer") et les permissions nécessaires (le scope `deposit:read` suffit pour télécharger — pas besoin d'écriture)
- Copier le token **immédiatement** — Zenodo ne le raffiche plus après coup, il faudrait en régénérer un nouveau

**4. Lancer l'import** :

```bash
export ZENODO_ACCESS_TOKEN=xxxx  # seulement nécessaire une fois l'accès approuvé
cd backend
go run ./cmd/importer-zenodo \
  -record 1117372 \
  -out ./imports/musdb18 \
  -files "Track01.stem.mp4" \
  -source-label "zenodo:musdb18"
```

MUSDB18 fournit chaque morceau en conteneur `.stem.mp4` (5 pistes audio muxées : mixture, batterie, basse, autres, voix). L'outil les démixe automatiquement en 5 WAV séparés via `ffmpeg` (à installer au préalable — sans lui, le `.stem.mp4` brut est quand même téléchargé). Ces stems ne sont pas des instruments individuels : "autres" regroupe tout ce qui n'est ni batterie/basse/voix — utile pour des exercices simples de présence/rôle, insuffisant pour distinguer piano de saxophone par exemple.

## Ajouter un exercice

1. Déposer le fichier audio (libre de droits, tracé dans `SOURCES.json`) dans le sous-dossier `frontend/public/audio/` correspondant.
2. L'écouter et confirmer manuellement la bonne réponse (tessiture, instruments présents, rôle…) — puis passer `"reviewed": true` sur son entrée dans `SOURCES.json`.
3. Ajouter une entrée dans le fichier `frontend/src/data/exercises/<module>.json` correspondant (id unique, `audioUrl` pointant vers le fichier).
4. Redémarrer le serveur (le store est chargé une fois au démarrage, pas de rechargement à chaud).
