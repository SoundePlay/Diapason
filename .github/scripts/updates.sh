set -euo pipefail

base=$(git rev-parse HEAD)

security_fixes() {
  npm audit fix || true
}

minor_and_patch() {
  npm update --save
}

major_names() {
  { npm outdated --json || true; } | jq -r '
    def major: split(".")[0] | tonumber;
    to_entries[] | select(.key != "typescript" and (.value.latest | major) > (.value.current | major)) | .key'
}

family() {
  case $1 in
    @types/react* | react-dom) echo react ;;
    @vitejs/*) echo vite ;;
    @eslint/js) echo eslint ;;
    *) echo "$1" ;;
  esac
}

latest_of_family() {
  local wanted=$1 name
  for name in "${@:2}"; do
    if [[ $(family "$name") == "$wanted" ]]; then echo "$name@latest"; fi
  done
}

majors() {
  local names wanted group
  mapfile -t names < <(major_names)
  for wanted in $(for name in "${names[@]}"; do family "$name"; done | sort -u); do
    mapfile -t group < <(latest_of_family "$wanted" "${names[@]}")
    npm install "${group[@]}" || echo "::warning::$wanted : versions incompatibles, à faire à la main"
  done
}

open_pull_request() {
  local branch=$1 title=$2
  if [[ -z $(gh pr list --head "$branch" --json number --jq '.[].number') ]]; then
    gh pr create --base main --head "$branch" --title "$title" \
      --body "PR ouverte par le workflow « Mises à jour ». Fermée sans fusion, elle revient la semaine suivante."
  fi
}

publish() {
  local branch=$1 title=$2
  git commit -qam "$title"
  git push -qf origin "$branch"
  open_pull_request "$branch" "$title"
  gh workflow run ci.yml --ref "$branch"
}

propose() {
  local branch=$1 title=$2 update=$3
  git checkout -q -B "$branch" "$base"
  for dir in frontend studio; do
    (cd "$dir" && npm ci && "$update")
  done
  if ! git diff --quiet; then
    publish "$branch" "$title"
  fi
}

propose deps/critiques "build(deps): mises à jour critiques" security_fixes
propose deps/majeures "build(deps): mises à jour majeures" majors
propose deps/mineures "build(deps): mineures et correctifs" minor_and_patch
