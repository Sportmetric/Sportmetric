#!/bin/bash
# InnoMetrics Mission Control: double-click to start.
cd "$(dirname "$0")"
if ! command -v npm >/dev/null 2>&1; then
  echo ""
  echo "  Node.js is not installed. Install the LTS version from https://nodejs.org and run this file again."
  open https://nodejs.org
  read -p "Press Enter to close..."
  exit 1
fi
if [ ! -d node_modules ]; then
  echo "  First start: installing, this takes 1-2 minutes..."
  npm install
fi
echo ""
echo "  Mission Control is starting. Keep this window open while you use it."
echo "  To stop it, close this window."
echo ""
(sleep 8 && open http://localhost:5173) &
npm run dev
