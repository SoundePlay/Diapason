# Banque de samples audio

Ce dossier contient les fichiers audio statiques servis sous `/audio/...`.

- `choir/` — extraits choraux catégorisés par tessiture (module 1)
- `mix/` — extraits multi-instrumentaux (modules 2, 3, 4)
- `drums/` — réservé si des boucles de batterie enregistrées sont ajoutées plus tard (les modules 5–7 génèrent tout en direct via Web Audio API et n'en ont pas besoin par défaut)

Les fichiers référencés dans `frontend/src/data/exercises/*.json` (ex: `/audio/choir/extract_soprano_01.mp3`) sont des **placeholders** : il faut fournir de vrais enregistrements libres de droits (production propre, banque libre de droits, ou Creative Commons compatible avec un usage pédagogique) avant la mise en production.

`SOURCES.json` trace la provenance/licence de chaque fichier — alimenté automatiquement par `backend/cmd/importer-freesound` et `backend/cmd/importer-zenodo` (voir `docs/METADATA_SCHEMA.md`, section "Outils d'import").

Voir `docs/METADATA_SCHEMA.md` pour la structure de métadonnées attendue.
