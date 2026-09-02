#!/usr/bin/env bash
# Prépare l'environnement après création du devcontainer.
set -euo pipefail

cd "$(dirname "$0")/.."

# Le volume nommé monté sur ~/.claude est créé vide et appartient à root ;
# sans ça Claude Code ne peut pas écrire ses credentials.
CLAUDE_DIR="$HOME/.claude"
if [ -d "$CLAUDE_DIR" ] && [ ! -w "$CLAUDE_DIR" ]; then
  echo "==> Correction des droits sur $CLAUDE_DIR"
  sudo chown -R "$(id -u):$(id -g)" "$CLAUDE_DIR"
fi

echo "==> Backend : téléchargement des modules Go"
(cd backend && go mod download && go build ./...)

echo "==> Frontend : installation des dépendances npm"
if [ -f frontend/package-lock.json ]; then
  (cd frontend && npm ci)
else
  (cd frontend && npm install)
fi

echo
echo "Prêt. Pour démarrer :"
echo "  API      : cd backend  && go run ./cmd/server      # http://localhost:8080"
echo "  Frontend : cd frontend && npm run dev -- --host    # http://localhost:5173"
echo "  Claude   : claude                                  # 'claude login' au 1er lancement"
