# Bibliothèque de lives : plan

Statut : **décidé, pas encore construit**. En attente du projet OVHcloud Public Cloud.

## Objectif

Une bibliothèque de lives multipistes (cultes et concerts enregistrés sur la SQ6), classés par date et par événement. Un élève choisit un chant et le remixe dans la console de Diapason. Un assistant IA en bulle de discussion répond aux questions et suggère des réglages à partir de l'état de la console.

## Les fichiers

| | Taille d'un live |
|---|---|
| Brut de la SQ6 (WAV, 2 à 3 h) | 10 à 15 Go |
| Chants seuls, compressés en Opus | environ 200 à 500 Mo |

Avec un live par semaine : environ 600 Go de bruts et 15 à 25 Go de chants compressés par an.

## Stockage choisi : OVHcloud

| Rôle | Espace (bucket) | Classe | Prix HT relevé le 21/12/2026 |
|---|---|---|---|
| Sons servis aux élèves | une zone : Gravelines (`gra`) ou Roubaix (`rbx`) | Standard | 0,0070956 €/Go/mois, téléchargements gratuits |
| Archive des bruts | Paris (`eu-west-par`), multi-zone | Cold Archive | 0,0016644 €/Go/mois, 180 jours minimum, restauration 0,009 €/Go |

- Coût estimé : environ 1,2 € HT par mois la première année. On reste sous le budget de 5 € TTC par mois pendant environ 3 ans.
- Données en France, ce qui compte pour le RGPD puisqu'on entend les voix des membres de l'église.
- Les sons servis peuvent rester en une zone, parce qu'on peut les régénérer depuis l'archive. Cold Archive n'existe qu'à Paris.
- Le mode une zone ou multi-zone se choisit par espace, pas par compte. Pour passer un espace en multi-zone, on en crée un nouveau à Paris et on copie les fichiers (rclone ou réplication OVH).
- On évite Strasbourg (`sbg`) : c'est le site de l'incendie de 2021.

Alternatives écartées : Cloudflare R2 (0,0185 $/Go, moins cher seulement sous 10 Go), Scaleway (téléchargements payants au-delà de 75 Go par mois), Supabase (le plan gratuit se met en pause, le plan Pro coûte 25 $ par mois).

## Catalogue

Cloudflare D1 (gratuit jusqu'à 5 Go), à côté du Worker qui sert le site. Tables prévues : événement (date, titre), chant (événement, titre, durée), piste (chant, nom de voie, URL OVH).

## Traitement d'un live, sur l'ordinateur de l'opérateur

1. Copier le contenu de la clé USB de la SQ6.
2. Dans Audacity (gratuit), ouvrir une seule piste, poser une étiquette par chant (Ctrl+B) et exporter les étiquettes en `.txt`.
3. Outil d'import Diapason, à écrire, sur le modèle de `backend/cmd/importer-*` :
   - lit le fichier d'étiquettes ;
   - découpe toutes les voies aux mêmes temps avec ffmpeg, sans perte, en gardant une piste par voie ;
   - encode chaque piste en Opus ;
   - envoie les bruts vers Cold Archive et les chants vers l'espace Standard ;
   - inscrit l'événement, les chants et les pistes dans D1.

Pas besoin de Cubase. Depuis un projet Cubase, le dossier `Audio` contient déjà un WAV par piste.

## Dans l'app

- La console charge un chant à la fois, avec un nombre de voies variable (aujourd'hui il est fixé à 6). Un chant de 5 minutes sur 24 voies décodé dépasse 1 Go de mémoire : prévoir des sections de 1 à 2 minutes, ou un chargement par morceaux.
- Les défis actuels sont écrits pour les 6 pistes synthétiques. Sur les lives, on commence par le mode libre.
- Assistant IA : une bulle dans la console. Le Worker appelle un modèle avec la question et l'état de la console (voies, faders, EQ, dynamique, mesures de niveau et de spectre). La clé de l'IA reste côté Worker, avec une limite de questions par jour.

## À faire, dans l'ordre

1. Créer le projet OVHcloud Public Cloud, les deux espaces et une clé S3. La clé est transmise par le formulaire sécurisé, jamais dans le chat.
2. Fournir un exemple du contenu de la clé USB : nombre de voies, un fichier par voie ou un seul fichier multicanal, noms des voies.
3. Écrire l'outil d'import, créer le catalogue D1, ajouter le choix de chant dans la console.
4. Ajouter l'assistant IA.
5. Régler la question des droits : accord des musiciens, ou accès réservé aux personnes connectées.
