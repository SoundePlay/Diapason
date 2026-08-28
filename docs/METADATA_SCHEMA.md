# Structure de métadonnées — modules 1 à 4 (reconnaissance)

Chaque module a son propre fichier `backend/data/exercises/<module>.json` : un tableau d'objets `Exercise`. Le champ `audioUrl` pointe vers un fichier statique servi sous `/audio/...` (dossier `backend/data/audio/`).

## Champs communs

```ts
interface Exercise {
  id: string;            // unique globalement, tous modules confondus
  module: ModuleId;
  prompt: string;        // question posée à l'utilisateur
  audioUrl: string;      // ex: "/audio/choir/extract_soprano_01.mp3"
  options: { id: string; label: string }[];
  answer: unknown;       // forme dépendante du module, voir docs/API.md
  explanation: string;   // feedback pédagogique court affiché après réponse
  tolerance?: number;    // inutilisé pour les modules 1-4 (grading exact ou F1)
}
```

## Tags recommandés par fichier audio source

Avant de générer les entrées JSON, il est utile de garder une fiche de métadonnées par fichier audio brut (hors du JSON servi par l'API, juste pour organiser la banque de samples) :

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

Ce fichier de traçabilité (par ex. `backend/data/audio/SOURCES.json`, à créer au fur et à mesure de l'ajout de vrais samples) permet de vérifier rapidement la licence de chaque extrait avant mise en prod — il n'est pas consommé par l'API, contrairement aux fichiers `exercises/*.json`.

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

## Ajouter un exercice

1. Déposer le fichier audio (libre de droits) dans le sous-dossier `backend/data/audio/` correspondant.
2. Ajouter une entrée dans le fichier `backend/data/exercises/<module>.json` correspondant (id unique, `audioUrl` pointant vers le fichier).
3. Redémarrer le serveur (le store est chargé une fois au démarrage, pas de rechargement à chaud).
