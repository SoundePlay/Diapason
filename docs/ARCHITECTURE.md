# Architecture

## Arborescence

```
diapason/
├── docker-compose.yml          # smoke-test local uniquement, pas utilisé par Coolify
├── backend/
│   ├── Dockerfile
│   ├── go.mod
│   ├── cmd/
│   │   └── server/
│   │       └── main.go         # point d'entrée : charge le store, démarre le serveur HTTP
│   ├── internal/
│   │   ├── config/             # lecture des variables d'env, valeurs par défaut
│   │   ├── exercises/          # domaine : types, store JSON en mémoire, grading
│   │   │   ├── types.go
│   │   │   ├── store.go
│   │   │   └── grading.go
│   │   ├── handlers/           # handlers HTTP (traduisent requêtes <-> domaine)
│   │   └── httpserver/         # routage net/http, middleware (CORS, logs)
│   └── data/
│       ├── modules.json        # liste des 7 modules
│       ├── exercises/          # un fichier JSON par module, un tableau d'exercices
│       └── audio/               # fichiers audio statiques (modules 1-4), servis sous /audio/
│           ├── choir/
│           ├── mix/
│           └── drums/
└── frontend/
    ├── Dockerfile
    ├── nginx.conf
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── main.tsx / App.tsx  # bootstrap, routage react-router
        ├── api/                # client HTTP + types partagés avec le backend
        │   ├── client.ts
        │   └── types.ts
        ├── audio/              # cœur Web Audio API, réutilisé par tous les modules
        │   ├── AudioEngine.ts  # AudioContext, bruit rose, FilteredVoice, MultiBandVoice,
        │   │                   # CompressedVoice, synthèse de boucle de batterie
        │   └── useAudioEngine.ts
        ├── components/         # QCM, Feedback, ScoreBadge, SamplePlayer, Layout
        ├── modules/
        │   ├── SampleBasedModule.tsx   # runner générique modules 1-4 (QCM + sample)
        │   ├── choir-tessitura/
        │   ├── instrument-recognition/
        │   ├── instrument-role/
        │   ├── presence-detection/
        │   ├── frequency-id/           # module 5 — implémentation complète
        │   ├── drum-eq/                # module 6
        │   └── compression/            # module 7
        ├── screens/
        │   └── HomePage.tsx
        └── state/
            └── sessionScore.ts # score de session en localStorage
```

## Pourquoi cette structure côté backend

Pas de base de données : le catalogue d'exercices tient largement en mémoire et change rarement (ajouter un exercice = ajouter une entrée JSON + un fichier audio). `internal/exercises/store.go` charge tout au démarrage dans deux maps (`byModule`, `byID`) protégées par un `sync.RWMutex` — suffisant pour ce volume de données et ce trafic, sans la complexité opérationnelle d'une base.

La séparation `handlers` / `exercises` (domaine) / `httpserver` (routage) est volontairement fine : trois couches seulement, pas de couche "service" supplémentaire, parce que la logique métier (charger, lister, tirer au hasard, grader) est simple et ne justifie pas plus d'indirection.

## Pourquoi cette structure côté frontend

`audio/AudioEngine.ts` est le seul endroit qui parle directement à l'API Web Audio — les composants de modules ne créent jamais de `AudioContext` ou de `BiquadFilterNode` eux-mêmes, ils utilisent les classes `FilteredVoice` / `MultiBandVoice` / `CompressedVoice`. Ça garde chaque module concentré sur son interaction pédagogique plutôt que sur la plomberie audio.

Les modules 1 à 4 partagent un seul composant (`SampleBasedModule.tsx`) car ils ont exactement la même mécanique (jouer un extrait, répondre à un QCM simple ou multiple, recevoir un feedback) — seule la forme de la réponse JSON change, ce que chaque wrapper de module fournit via `buildAnswer`. Les modules 5, 6 et 7 ont chacun leur propre composant car leur interaction (slider log-scale, bandes d'EQ multiples, paramètres de compresseur) est suffisamment différente pour qu'une abstraction commune serait plus compliquée à lire que trois implémentations directes.

## Le compromis "réponse révélée" pour les modules 5-7

Les modules 5, 6 et 7 génèrent tout leur audio **dans le navigateur**. Pour que le frontend puisse synthétiser la référence (le boost/coupe exact, la courbe EQ cible, les réglages de compresseur cibles), ces valeurs doivent nécessairement transiter dans le champ `params` de la réponse `GET .../exercises/random` — contrairement aux modules 1-4 où le fichier audio pré-enregistré ne révèle rien de la métadonnée de réponse tant que le JSON de réponse (`answer`) reste caché.

C'est un choix assumé plutôt qu'un oubli : un utilisateur suffisamment curieux pour inspecter l'onglet réseau peut voir la cible avant de répondre. Vu le contexte pédagogique (élève qui s'entraîne l'oreille, pas un examen à enjeu), ce n'est pas considéré comme un problème. Si ça devait changer, la seule vraie solution est de rendre l'audio côté serveur (ex: pré-générer les variantes ou streamer un rendu offline), ce qui sort largement du scope "API légère, pas de base de données".
