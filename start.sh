#!/usr/bin/env bash
# Runs the whole app on Linux or Mac:  bash start.sh
cd "$(dirname "$0")" || exit 1
# Where Node.js usually is, for when this is started by a double-click.
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
[ -z "$(command -v node)" ] && [ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install the LTS version from https://nodejs.org, then run this again."
  exit 1
fi
exec node scripts/start.mjs "$@"
