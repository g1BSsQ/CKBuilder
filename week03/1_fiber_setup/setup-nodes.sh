#!/usr/bin/env bash
set -euo pipefail
umask 077

BASE="$HOME/.fiber-week03"
BIN="$HOME/.fiber/fnn"
CLI="$HOME/.fiber/fnn-cli"

if [ -e "$BASE" ]; then
  echo "Node directory already exists: $BASE"
  exit 1
fi

read -rsp "Alice password: " ALICE_PASS </dev/tty
echo
read -rsp "Bob password: " BOB_PASS </dev/tty
echo

if [ "${#ALICE_PASS}" -lt 12 ] || \
   [ "${#BOB_PASS}" -lt 12 ] || \
   [ "$ALICE_PASS" = "$BOB_PASS" ]; then
  echo "Use two different passwords of at least 12 characters."
  exit 1
fi

python3 - <<'PY'
from pathlib import Path
import secrets
import re

home = Path.home()
base = home / ".fiber-week03"
template = (home / ".fiber/config.yml").read_text()

if not re.search(r"(?m)^\s+chain:\s*testnet\s*$", template):
    raise SystemExit("Testnet configuration not found")

for name, p2p, rpc in [
    ("alice", 8228, 8227),
    ("bob", 8229, 8226),
]:
    config = template

    replacements = {
        "/ip4/0.0.0.0/tcp/8228":
            f"/ip4/127.0.0.1/tcp/{p2p}",
        "127.0.0.1:8227":
            f"127.0.0.1:{rpc}",
        "announce_listening_addr: true":
            "announce_listening_addr: false",
    }

    for old, new in replacements.items():
        if old not in config:
            raise SystemExit(f"Missing option: {old}")
        config = config.replace(old, new, 1)

    directory = base / name
    (directory / "ckb").mkdir(parents=True)
    (directory / "config.yml").write_text(config)

    order = int(
        "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFE"
        "BAAEDCE6AF48A03BBFD25E8CD0364141",
        16
    )

    key = secrets.randbelow(order - 1) + 1
    keyfile = directory / "ckb/key"
    keyfile.write_text(f"{key:064x}\n")
    keyfile.chmod(0o600)

    print(f"{name.capitalize()}: P2P {p2p}, RPC {rpc}")
PY

FIBER_SECRET_KEY_PASSWORD="$ALICE_PASS" \
RUST_LOG=info nohup "$BIN" \
  -c "$BASE/alice/config.yml" \
  -d "$BASE/alice" \
  > "$BASE/alice/node.log" 2>&1 </dev/null &

echo $! > "$BASE/alice/node.pid"

FIBER_SECRET_KEY_PASSWORD="$BOB_PASS" \
RUST_LOG=info nohup "$BIN" \
  -c "$BASE/bob/config.yml" \
  -d "$BASE/bob" \
  > "$BASE/bob/node.log" 2>&1 </dev/null &

echo $! > "$BASE/bob/node.pid"

unset ALICE_PASS BOB_PASS

export NO_PROXY="127.0.0.1,localhost"

sleep 10

echo "Alice node"
"$CLI" -u http://127.0.0.1:8227 info

echo
echo "Bob node"
"$CLI" -u http://127.0.0.1:8226 info
