# Bibliothèque de lives : plan

Statut : **lecture des morceaux construite** ; l'espace est créé mais reste privé. L'outil de découpage et l'assistant restent à faire.

## Objectif

Une bibliothèque de lives multipistes (cultes et concerts enregistrés sur la SQ6), classés par date et par événement. Un élève choisit un chant et le remixe dans la console de Diapason. Un assistant IA en bulle de discussion répond aux questions et suggère des réglages à partir de l'état de la console.

## Les fichiers

| | Taille d'un live |
|---|---|
| Brut de la SQ6 (WAV, 2 à 3 h) | 10 à 15 Go |
| Chants seuls, compressés en Opus | environ 200 à 500 Mo |

Avec un live par semaine : environ 600 Go de bruts et 15 à 25 Go de chants compressés par an.

## Stockage choisi : OVHcloud, un seul espace

Conteneur créé le 22/12/2026 : `fluffy-oppenheimer-5608`, Roubaix (`rbx`), dans le projet OVH « stockage- live & objects ». Il est privé pour l'instant. Endpoint : `https://fluffy-oppenheimer-5608.s3.rbx.io.cloud.ovh.net`.

| Rôle | Espace (bucket) | Classe | Prix HT relevé le 21/12/2026 |
|---|---|---|---|
| Chants découpés, servis aux élèves | une zone : Gravelines (`gra`) ou Roubaix (`rbx`) | Standard | 0,0070956 €/Go/mois, téléchargements gratuits |

- Les bruts de la SQ6 ne vont pas en ligne : ils restent sur les disques de l'opérateur (clé USB, disque externe, PC Cubase).
- Coût estimé : environ 0,15 € HT par mois après un an (20 Go de chants), largement sous le budget de 5 € par mois.
- Données en France, ce qui compte pour le RGPD puisqu'on entend les voix des membres de l'église.
- Une zone suffit : les chants peuvent être régénérés depuis les bruts. Pour passer en multi-zone, on crée un espace à Paris et on copie les fichiers.
- On évite Strasbourg (`sbg`) : c'est le site de l'incendie de 2021.

Alternatives écartées : Cloudflare R2 (0,0185 $/Go), Scaleway (téléchargements payants au-delà de 75 Go par mois), Supabase (le plan gratuit se met en pause, le plan Pro coûte 25 $ par mois), archivage des bruts en ligne (environ 4,60 € HT par mois après un an en Standard ; Cold Archive coûte moins cher mais demande un deuxième espace à Paris).

## Catalogue

Cloudflare D1 (gratuit jusqu'à 5 Go), à côté du Worker qui sert le site. Tables prévues : événement (date, titre), chant (événement, titre, durée), piste (chant, nom de voie, URL OVH).

## Traitement d'un live, sur l'ordinateur de l'opérateur

1. Copier le contenu de la clé USB de la SQ6.
2. Dans Audacity (gratuit), ouvrir une seule piste, poser une étiquette par chant (Ctrl+B) et exporter les étiquettes en `.txt`.
3. Outil d'import Diapason, à écrire, sur le modèle de `backend/cmd/importer-*` :
   - lit le fichier d'étiquettes ;
   - découpe toutes les voies aux mêmes temps avec ffmpeg, sans perte, en gardant une piste par voie ;
   - encode chaque piste en Opus ;
   - envoie les chants vers l'espace Standard (les bruts restent sur place) ;
   - inscrit l'événement, les chants et les pistes dans D1.

Pas besoin de Cubase. Depuis un projet Cubase, le dossier `Audio` contient déjà un WAV par piste.

## Dans l'app

Règle : des pistes ajoutées par l'élève dans un exercice (« Ouvrir mes pistes ») ne servent
qu'à cet exercice. Elles ne sont ni enregistrées ni partagées avec les autres. Les autres
exercices liront des dossiers sur OVH, et c'est le propriétaire du projet qui décide quel
dossier sert à quel exercice.

- La console charge un chant à la fois, avec un nombre de voies variable (aujourd'hui il est fixé à 6). Un chant de 5 minutes sur 24 voies décodé dépasse 1 Go de mémoire : prévoir des sections de 1 à 2 minutes, ou un chargement par morceaux.
- Les défis actuels sont écrits pour les 6 pistes synthétiques. Sur les lives, on commence par le mode libre.
- Assistant IA : une bulle dans la console. Le Worker appelle un modèle avec la question et l'état de la console (voies, faders, EQ, dynamique, mesures de niveau et de spectre). La clé de l'IA reste côté Worker, avec une limite de questions par jour.

## Lecture depuis l'app (construite)

En mode libre, la console propose les morceaux listés dans `catalogue.json`, à la racine de l'espace. Tant que le fichier n'est pas lisible, la liste ne s'affiche pas. Un morceau choisi n'est pas enregistré dans le navigateur et ne remplace pas « Mes pistes ». Ce fichier remplace pour l'instant le catalogue D1.

1. Ranger les morceaux en dossiers, une piste par fichier : `morceaux/culte-2026-12-21/chant-1/01 Kick.opus`.
2. `node scripts/catalogue.mjs morceaux` écrit `morceaux/catalogue.json`.
3. Envoyer le dossier avec la clé S3, depuis ton ordinateur. **`public-read` rend ces fichiers téléchargeables par n'importe qui** : d'abord obtenir l'accord des personnes qu'on entend.

   ```
   aws s3 cp morceaux s3://fluffy-oppenheimer-5608 --recursive --acl public-read --endpoint-url https://s3.rbx.io.cloud.ovh.net --region rbx
   ```

4. Autoriser le site à lire l'espace, une seule fois, avec ce `cors.json` :

   ```json
   {"CORSRules":[{"AllowedOrigins":["https://diapason.barro-nicolas.workers.dev","http://localhost:8080"],"AllowedMethods":["GET","HEAD"],"AllowedHeaders":["*"]}]}
   ```

   ```
   aws s3api put-bucket-cors --bucket fluffy-oppenheimer-5608 --cors-configuration file://cors.json --endpoint-url https://s3.rbx.io.cloud.ovh.net --region rbx
   ```

## À faire, dans l'ordre

1. Créer le projet OVHcloud Public Cloud, l'espace Standard et un utilisateur S3. La clé reste sur l'ordinateur de l'opérateur, jamais dans le chat.
2. Fournir un exemple du contenu de la clé USB : nombre de voies, un fichier par voie ou un seul fichier multicanal, noms des voies.
3. Écrire l'outil d'import, créer le catalogue D1, ajouter le choix de chant dans la console.
4. Ajouter l'assistant IA.
5. Régler la question des droits : accord des musiciens, ou accès réservé aux personnes connectées.
