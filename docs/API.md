# API

Base URL en dev : `http://localhost:8080`. En prod, servie derrière Traefik au même domaine que le frontend (`/api/...`, `/audio/...`).

Toutes les réponses sont en JSON. Pas d'authentification, pas de cookies — CORS ouvert (`Access-Control-Allow-Origin` configurable via `DIAPASON_ALLOWED_ORIGIN`).

## `GET /healthz`

Renvoie `200 ok` en texte brut. Utilisé par le healthcheck Docker / Coolify.

## `GET /api/modules`

Liste les 7 modules disponibles.

```json
[
  {
    "id": "frequency-id",
    "title": "Identification de fréquences (ear training EQ)",
    "description": "…",
    "kind": "synthesis-based",
    "exerciseCount": 8
  }
]
```

`kind` vaut `"sample-based"` (modules 1-4, ont un `audioUrl`) ou `"synthesis-based"` (modules 5-7, tout est généré côté client).

## `GET /api/modules/{module}/exercises`

Liste tous les exercices d'un module, en vue publique (sans réponse). `404` si `{module}` n'existe pas.

## `GET /api/modules/{module}/exercises/random`

Un exercice aléatoire du module, en vue publique.

```json
{
  "id": "freq-defect-nasal-1",
  "module": "frequency-id",
  "prompt": "Ce bruit rose a été traité avec un boost marqué. Quel défaut typique reconnais-tu ?",
  "audioUrl": "/audio/choir/extract_soprano_01.mp3",
  "params": { "...": "voir schémas par module ci-dessous" },
  "options": [{ "id": "nasal", "label": "Nasillard (800 Hz – 1,2 kHz)" }]
}
```

`audioUrl`, `params` et `options` sont tous optionnels selon le module (un exercice sample-based a `audioUrl`, un exercice synthesis-based a `params`, un QCM a `options`).

## `POST /api/modules/{module}/exercises/{id}/answer`

Corps de la requête :

```json
{ "answer": { "...": "forme dépendante du module, voir ci-dessous" } }
```

Réponse :

```json
{
  "correct": true,
  "score": 0.87,
  "explanation": "Un boost autour de 800 Hz – 1,2 kHz donne un timbre nasillard…",
  "answer": { "...": "la vraie réponse, révélée maintenant" }
}
```

`score` est toujours entre 0 et 1 — `1` = parfait, permet un feedback gradué plutôt que juste vrai/faux (utile pour les modules à tolérance comme l'EQ matching).

## Schémas de réponse par module

| Module | Forme de `answer` (POST) | Grading |
|---|---|---|
| `choir-tessitura` | `{ "optionId": "soprano" }` | exact |
| `instrument-role` | `{ "optionId": "bassline" }` | exact |
| `instrument-recognition` | `{ "optionIds": ["violin", "piano"] }` | F1 (precision/recall) — crédit partiel |
| `presence-detection` | `{ "present": true }` | exact |
| `frequency-id` (variante QCM) | `{ "optionId": "nasal" }` | exact |
| `frequency-id` (variante slider) | `{ "frequencyHz": 950 }` | distance log2 (octaves) vs `tolerance` de l'exercice |
| `drum-eq-match` | `{ "bands": [{ "freq": 80, "gainDb": 3.5 }, …] }` — une entrée par bande, mêmes fréquences que `params.userBands` | distance moyenne en dB par bande vs `tolerance` |
| `compression-match` | `{ "thresholdDb": -18, "ratio": 4, "attackSec": 0.01, "releaseSec": 0.25 }` | distance normalisée par paramètre (échelles différentes : dB/24, ratio/10, secondes/1.0) |

## Schémas de `params` par module (synthesis-based)

### `frequency-id`

```ts
{
  noiseType: "pink" | "music",
  sourceUrl?: string,           // si noiseType === "music"
  filterType: BiquadFilterType, // "peaking" dans tous les exercices actuels
  centerFreqHz: number,
  gainDb: number,
  qFactor: number,
  answerMode: "qcm" | "slider",
  sliderRangeHz?: [number, number], // si answerMode === "slider"
}
```

### `drum-eq-match`

```ts
{
  sourceType: "synth-drum-loop",
  bpm: number,
  userBands: number[],       // fréquences des bandes que l'utilisateur règle
  gainRangeDbMin: number,
  gainRangeDbMax: number,
  targetCurve: { freq: number, gainDb: number }[], // cf. compromis dans ARCHITECTURE.md
}
```

### `compression-match`

```ts
{
  sourceType: "synth-drum-loop",
  bpm: number,
  thresholdDbMin: number, thresholdDbMax: number,
  ratioMin: number, ratioMax: number,
  attackSecMin: number, attackSecMax: number,
  releaseSecMin: number, releaseSecMax: number,
  targetParams: { thresholdDb: number, ratio: number, attackSec: number, releaseSec: number },
}
```

## Erreurs

Toute erreur renvoie `{ "error": "message" }` avec le status approprié : `400` (requête invalide), `404` (module/exercice introuvable), `500` (erreur interne).
