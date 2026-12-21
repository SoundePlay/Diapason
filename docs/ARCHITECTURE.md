# Architecture

## Arborescence

```
diapason/
├── backend/                    # outils d'import de samples (Go), pas de serveur
│   ├── go.mod
│   ├── cmd/
│   │   ├── importer-freesound/ # télécharge des previews Freesound (clé API)
│   │   └── importer-zenodo/    # télécharge des fichiers d'un record Zenodo (MUSDB18…)
│   └── internal/audiomanifest/ # lecture/écriture de SOURCES.json (licences)
└── frontend/                   # le site, 100 % statique
    ├── package.json
    ├── vite.config.ts
    ├── public/
    │   └── audio/              # samples des modules 1-4, servis tels quels sous /audio/
    │       ├── SOURCES.json    # provenance et licence de chaque fichier
    │       ├── choir/ mix/ drums/
    └── src/
        ├── main.tsx / App.tsx  # bootstrap, routage react-router
        ├── data/
        │   ├── modules.json    # liste des modules
        │   └── exercises/      # un fichier JSON par module, réponses incluses
        ├── api/
        │   ├── client.ts       # lit les exercices embarqués (même interface que l'ancienne API)
        │   ├── grading.ts      # correction, dans le navigateur
        │   └── types.ts
        ├── audio/              # cœur Web Audio : AudioEngine, ChannelStrip, Mixer, pistes synthétisées
        ├── components/         # QCM, Feedback, Knob, Layout…
        ├── modules/            # un dossier par module d'exercices
        ├── screens/            # accueil, console (table de mixage + défis guidés)
        └── state/sessionScore.ts # score, série et défis réussis, en localStorage
```

## Pourquoi un site statique

Pas de base de données ni de serveur : le catalogue d'exercices tient en quelques dizaines de Ko de JSON et change rarement (ajouter un exercice = ajouter une entrée JSON + un fichier audio). Il est embarqué dans le bundle, et `api/grading.ts` corrige les réponses dans le navigateur. `api/client.ts` garde des fonctions asynchrones (`randomExercise`, `submitAnswer`…) : les modules ne savent pas où vivent les données, et un vrai backend (comptes, classement) pourrait revenir derrière la même interface.

## Pourquoi cette structure côté frontend

`audio/AudioEngine.ts` est le seul endroit qui parle directement à l'API Web Audio — les composants de modules ne créent jamais de `AudioContext` ou de `BiquadFilterNode` eux-mêmes, ils utilisent les classes `FilteredVoice` / `MultiBandVoice` / `CompressedVoice`. Ça garde chaque module concentré sur son interaction pédagogique plutôt que sur la plomberie audio.

Les modules 1 à 4 partagent un seul composant (`SampleBasedModule.tsx`) car ils ont exactement la même mécanique (jouer un extrait, répondre à un QCM simple ou multiple, recevoir un feedback) — seule la forme de la réponse JSON change, ce que chaque wrapper de module fournit via `buildAnswer`. Les modules 5, 6 et 7 ont chacun leur propre composant car leur interaction (slider log-scale, bandes d'EQ multiples, paramètres de compresseur) est suffisamment différente pour qu'une abstraction commune serait plus compliquée à lire que trois implémentations directes.

## Le compromis "réponse révélée"

Les réponses sont dans le bundle : un utilisateur curieux peut les lire dans les outils de développement du navigateur. Pour les modules 5 à 9, c'était déjà inévitable avant le passage en statique, puisque le navigateur doit connaître la cible pour la synthétiser. Vu le contexte (un élève qui s'entraîne l'oreille, sans comptes ni classement), ce n'est pas un problème. Si un classement réel arrive, la correction devra repasser côté serveur, par exemple dans des Cloudflare Pages Functions.
