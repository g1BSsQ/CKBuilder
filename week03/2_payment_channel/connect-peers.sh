#!/usr/bin/env bash
set -euo pipefail

export NO_PROXY="127.0.0.1,localhost"

python3 - <<'PY'
import json
import time
import urllib.request

def rpc(port, method, params=None):
    request = urllib.request.Request(
        f"http://127.0.0.1:{port}",
        data=json.dumps({
            "jsonrpc": "2.0",
            "id": 1,
            "method": method,
            "params": params if params is not None else []
        }).encode(),
        headers={"Content-Type": "application/json"}
    )

    with urllib.request.urlopen(request, timeout=15) as response:
        result = json.load(response)

    if result.get("error"):
        raise RuntimeError(result["error"])

    return result["result"]

alice = rpc(8227, "node_info")
bob = rpc(8226, "node_info")

if alice["chain_hash"] != bob["chain_hash"]:
    raise SystemExit("Nodes are on different chains")

if alice["pubkey"] == bob["pubkey"]:
    raise SystemExit("Nodes must have different identities")

def find_peer(port, pubkey):
    peers = rpc(port, "list_peers")["peers"]
    return next(
        (p for p in peers if p["pubkey"] == pubkey),
        None
    )

if not find_peer(8226, alice["pubkey"]):
    rpc(8226, "connect_peer", [{
        "address": "/ip4/127.0.0.1/tcp/8228"
    }])

for _ in range(15):
    alice_peer = find_peer(8227, bob["pubkey"])
    bob_peer = find_peer(8226, alice["pubkey"])

    if alice_peer and bob_peer:
        break

    time.sleep(2)
else:
    raise SystemExit("Direct peer connection not confirmed")

print("Alice public key:", alice["pubkey"])
print("Bob public key:", bob["pubkey"])
print()
print("Alice connected to Bob:")
print(json.dumps(alice_peer, indent=2))
print()
print("Bob connected to Alice:")
print(json.dumps(bob_peer, indent=2))
PY
