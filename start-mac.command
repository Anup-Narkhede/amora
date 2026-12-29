#!/usr/bin/env bash
# Double-click to run the whole app on a Mac.
cd "$(dirname "$0")" || exit 1
bash start.sh "$@" || read -r -p "Press Enter to close."
