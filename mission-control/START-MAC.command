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
echo "  Getting ready (the first time this takes 1-3 minutes, after that a few seconds)..."
npm install --no-audit --no-fund || { echo "  *** Installation failed. Send a screenshot of this window to Claude. ***"; read -p "Press Enter to close..."; exit 1; }
echo ""
echo "  Mission Control is starting. Keep this window open while you use it."
echo "  To stop it, close this window."
echo ""
(for i in $(seq 1 60); do curl -s -o /dev/null http://localhost:5173 && open http://localhost:5173 && break; sleep 2; done) &
npm run dev
