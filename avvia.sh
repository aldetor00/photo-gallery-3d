#!/usr/bin/env bash
# ./avvia.sh            apre la galleria su questo computer
# ./avvia.sh telefono   la rende visibile anche ai dispositivi sulla stessa rete Wi-Fi
set -e
cd "$(dirname "$(readlink -f "$0")")"
export PATH="$HOME/.local/bin:$PATH"
[ -d node_modules ] || npm install
if [ "$1" = "telefono" ]; then
  npm run build
  echo; echo "Sul telefono apri l'indirizzo \"Network\" qui sotto. Per chiudere: Ctrl+C"; echo
  exec npx vite preview --host --port 5173 --strictPort
fi
exec npx vite --port 5173 --strictPort --open
