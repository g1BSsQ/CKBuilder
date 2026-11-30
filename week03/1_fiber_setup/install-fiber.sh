#!/usr/bin/env bash
set -euo pipefail

uname -sm
grep PRETTY_NAME /etc/os-release
node --version
npm --version
df -h "$HOME"

if [ -e "$HOME/.fiber" ]; then
  echo "Existing Fiber installation: $HOME/.fiber"
  exit 1
fi

curl -sSfL \
  https://raw.githubusercontent.com/nervosnetwork/fiber/v0.10.1/tools/install/install.sh \
  | INSTALL_REF=v0.10.1 FNN_VERSION=0.10.1 NETWORK=testnet bash

"$HOME/.fiber/fnn" --version
"$HOME/.fiber/fnn-cli" --version

ls -lh "$HOME/.fiber"
