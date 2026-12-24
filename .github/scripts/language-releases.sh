set -euo pipefail

titles=$(gh issue list --state all --limit 500 --json title --jq '.[].title')

notify() {
  local name=$1 used=$2 latest=$3
  [[ -n $used && -n $latest ]]
  [[ $used == "$latest" ]] && return 0
  local title="Nouvelle version de $name : $latest"
  grep -Fxq "$title" <<<"$titles" && return 0
  gh issue create --title "$title" --assignee "$NOTIFY_USER" \
    --body "Le projet utilise $name $used et la version $latest est sortie. Lire les changements cassants avant de mettre à jour."
}

notify TypeScript \
  "$(jq -r '.devDependencies.typescript' frontend/package.json | sed -E 's/^[^0-9]*([0-9]+).*/\1/')" \
  "$(npm view typescript version | cut -d. -f1)"

notify Node.js \
  "$(sed -nE 's/.*node-version: *([0-9]+).*/\1/p' .github/workflows/ci.yml)" \
  "$(curl -fsS https://nodejs.org/dist/index.json | jq -r '[.[] | select(.lts)][0].version' | sed -E 's/^v([0-9]+).*/\1/')"

notify Go \
  "$(sed -nE 's/^go ([0-9]+\.[0-9]+).*/\1/p' backend/go.mod)" \
  "$(curl -fsS 'https://go.dev/VERSION?m=text' | sed -nE '1s/^go([0-9]+\.[0-9]+).*/\1/p')"
