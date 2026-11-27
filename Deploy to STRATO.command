#!/bin/zsh
# Double-click to publish the website and editor to https://www.ad4k.studio.
# Shows what will change and asks before touching the server.
# Never touches /ad4k-live/uploads/ or private/config.php.
cd "${0:A:h}" || exit 1

echo "AD4K – deploy to STRATO"
echo "-----------------------"
python3 scripts/deploy.py
result=$?

echo
if [ $result -eq 0 ]; then
  echo "Finished."
else
  echo "Deploy stopped with an error (code $result). Nothing after the error was changed."
fi
read -k 1 "?Press any key to close this window."
echo
