#!/usr/bin/env bash
set -euo pipefail

export NO_PROXY="127.0.0.1,localhost"

CLI="$HOME/.fiber/fnn-cli"

echo "Alice channels"
"$CLI" -u http://127.0.0.1:8227 channel list_channels

echo
echo "Bob channels"
"$CLI" -u http://127.0.0.1:8226 channel list_channels
