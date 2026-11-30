#!/usr/bin/env bash
# Update to the version in THIS folder: keeps your data, makes a backup first, then rebuilds.
#   ./update.sh          (your computer)      ./update.sh server   (server)
cd "$(dirname "$0")" && UPDATE=1 exec ./start.sh "$@"
