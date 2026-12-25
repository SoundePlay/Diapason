# Diapason Studio (version PC)

Un service qui tourne sur ton PC, dans Docker, et que Claude utilise par MCP. Tu lui donnes un fredonnement, Claude écrit les parties d'instruments, et le service les joue avec de vraies banques de sons. Tu récupères une piste WAV par instrument, prête à mixer dans la console Diapason.

## Installer

1. Installe [Docker Desktop](https://www.docker.com/products/docker-desktop/) et lance-le.
2. Crée un dossier de travail, par exemple `C:\Users\toi\DiapasonStudio`, avec :
   - `idees\` : tes enregistrements (WAV, MP3, M4A…) ;
   - `sons\` : des banques de sons en plus (`.sf2` ou `.sf3`), facultatif ;
   - `projets\` : créé tout seul, c'est là qu'arrivent les morceaux.

L'image est publiée automatiquement à chaque mise à jour du dépôt. Rien à construire : Docker la télécharge au premier lancement, puis récupère les nouvelles versions tout seul grâce à `--pull always`.

## Brancher à Claude

Claude Desktop : dans Réglages, Développeur, Modifier la configuration, ajoute :

```json
{
  "mcpServers": {
    "diapason-studio": {
      "command": "docker",
      "args": ["run", "-i", "--rm", "--pull", "always", "-v", "C:\\Users\\toi\\DiapasonStudio:/work", "ghcr.io/soundeplay/diapason-studio"]
    }
  }
}
```

Claude Code :

```
claude mcp add diapason-studio -- docker run -i --rm --pull always -v "C:\Users\toi\DiapasonStudio:/work" ghcr.io/soundeplay/diapason-studio
```

Sur Linux, ajoute `--user 1000:1000` (ton identifiant) après `--rm` pour que les fichiers créés t'appartiennent.

Ensuite, demande par exemple : « Analyse idees/refrain.m4a et fais-moi un arrangement pop : batterie, basse, piano, cordes. »

Pour construire l'image toi-même à partir du code (développement) : `docker build -f studio/Dockerfile -t diapason-studio .` depuis le dossier du dépôt, puis remplace `ghcr.io/soundeplay/diapason-studio` par `diapason-studio`.

## Ce que Claude peut faire

| Outil | Rôle |
| --- | --- |
| `analyze_hum` | Tempo, tonalité, justesse et notes d'un fredonnement |
| `list_soundfonts` | Les banques de sons disponibles |
| `list_presets` | Les instruments, par banque ou par mot (« piano », « strings », « kit ») |
| `render_song` | Joue l'arrangement : une piste WAV par instrument, `mix.wav`, `morceau.mid`, et ta voix calée dessus si tu veux |

## Banques de sons

Intégrées à l'image :

| Nom | Contenu | Licence |
| --- | --- | --- |
| `fluidr3` | Fluid R3 GM, 189 instruments et kits de batterie | MIT |
| `musescore` | MuseScore General (version légère), 311 instruments | MIT, parties CC0 |
| `timgm6mb` | TimGM6mb, 136 instruments, son plus brut | GPL-2 |

Pour plus de variété, dépose d'autres banques `.sf2` ou `.sf3` dans `sons\`. Elles apparaissent sous le nom du fichier. Vérifie la licence de chaque banque avant de publier un morceau.
