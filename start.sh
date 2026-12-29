#!/usr/bin/env bash
# ./start.sh         opens the gallery on this computer
# ./start.sh phone   also makes it available to devices on the same Wi-Fi network
set -e
cd "$(dirname "$(readlink -f "$0")")"
export PATH="$HOME/.local/bin:$PATH"
[ -d node_modules ] || npm install
if [ "$1" = "phone" ]; then
  npm run build
  echo; echo "On your phone, open the \"Network\" address below. Press Ctrl+C to stop."; echo
  exec npx vite preview --host --port 5173 --strictPort
fi
exec npx vite --port 5173 --strictPort --open
