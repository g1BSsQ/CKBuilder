#!/usr/bin/env bash
set -euo pipefail

export NO_PROXY="127.0.0.1,localhost"

python3 - <<'PY'
import json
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

    with urllib.request.urlopen(request, timeout=60) as response:
        data = json.load(response)

    if data.get("error"):
        raise RuntimeError(data["error"])

    return data["result"]

alice = rpc(8227, "node_info")
bob = rpc(8226, "node_info")

if alice["chain_hash"] != bob["chain_hash"]:
    raise SystemExit("Nodes are on different chains")

if not alice["chain_hash"].startswith("0x10639e08"):
    raise SystemExit("Expected CKB Testnet")

peers = rpc(8227, "list_peers")["peers"]

if not any(p["pubkey"] == bob["pubkey"] for p in peers):
    raise SystemExit("Bob is not connected to Alice")

existing = rpc(8227, "list_channels", [{
    "pubkey": bob["pubkey"]
}])["channels"]

pending = rpc(8227, "list_channels", [{
    "pubkey": bob["pubkey"],
    "only_pending": True
}])["channels"]

if existing or pending:
    raise SystemExit(
        "Channel already exists or is pending. Check its status."
    )

amount = 400 * 100_000_000

print("Network: CKB Testnet")
print("Sender: Alice")
print("Peer: Bob")
print("Funding amount: 400 CKB")

result = rpc(8227, "open_channel", [{
    "pubkey": bob["pubkey"],
    "funding_amount": hex(amount),
    "public": False
}])

print(json.dumps(result, indent=2))
PY
