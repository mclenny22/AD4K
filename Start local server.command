#!/bin/zsh
# Double-click to run the site on this Mac and open it in your browser.
# Uses the local test databases in data/, never the live content.
# Close this window (or press Ctrl-C) to stop the server.
cd "${0:A:h}" || exit 1
PORT=4174
URL="http://127.0.0.1:$PORT"

if curl -s -o /dev/null --max-time 2 "$URL/admin"; then
  echo "The local server is already running. Opening $URL/"
  open "$URL/"
  read -k 1 "?Press any key to close this window."
  exit 0
fi
if lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port $PORT is used by another program that isn't the AD4K server:"
  lsof -nP -iTCP:$PORT -sTCP:LISTEN
  read -k 1 "?Close that program, then try again. Press any key to close this window."
  exit 1
fi

echo "AD4K – local server"
echo "-------------------"
echo "Website: $URL/"
echo "Editor:  $URL/admin"
[ -f data/admin.password ] && echo "Editor password: $(cat data/admin.password)"
echo
echo "Close this window or press Ctrl-C to stop."
echo

# Open the browser as soon as the server answers.
( for i in {1..50}; do
    curl -s -o /dev/null "$URL/" && { open "$URL/"; exit; }
    sleep 0.2
  done ) &

PORT=$PORT python3 server.py
