#!/usr/bin/env bash
set -euo pipefail
umask 077

export NO_PROXY="127.0.0.1,localhost"

python3 - <<'PY'
import json
import time
import urllib.request
from pathlib import Path
from decimal import Decimal

ALICE = 8227
BOB = 8226
AMOUNT = 100_000_000

state_file = Path.home() / ".fiber-week03/week03-payment.json"

def rpc(port, method, params=None):
    request = urllib.request.Request(
        f"http://127.0.0.1:{port}",
        data=json.dumps({
            "jsonrpc": "2.0",
            "id": 1,
            "method": method,
            "params": params or []
        }).encode(),
        headers={"Content-Type": "application/json"}
    )

    with urllib.request.urlopen(request, timeout=60) as response:
        data = json.load(response)

    if data.get("error"):
        raise RuntimeError(data["error"])

    return data["result"]

def amount(value):
    return Decimal(int(value, 16)) / 100_000_000

def ready_channel(port, peer):
    channels = rpc(port, "list_channels", [{
        "pubkey": peer
    }])["channels"]

    ready = [
        c for c in channels
        if c["state"]["state_name"] == "ChannelReady"
    ]

    if len(ready) != 1:
        raise RuntimeError("Expected exactly one ready channel")

    return ready[0]

try:
    alice = rpc(ALICE, "node_info")
    bob = rpc(BOB, "node_info")

    if alice["chain_hash"] != bob["chain_hash"]:
        raise RuntimeError("Nodes are on different chains")

    if not alice["chain_hash"].startswith("0x10639e08"):
        raise RuntimeError("Expected CKB Testnet")

    channel = ready_channel(ALICE, bob["pubkey"])

    if state_file.exists():
        saved = json.loads(state_file.read_text())

        if saved["channel_id"] != channel["channel_id"]:
            raise RuntimeError("Saved payment belongs to another channel")

        print("Checking existing payment; not sending again.")

    else:
        if int(channel["local_balance"], 16) < AMOUNT:
            raise RuntimeError("Insufficient channel balance")

        invoice = rpc(BOB, "new_invoice", [{
            "amount": hex(AMOUNT),
            "currency": "Fibt",
            "description": "Week 3 payment",
            "allow_mpp": False
        }])

        payment_hash = invoice["invoice"]["data"]["payment_hash"]

        invoice_info = rpc(BOB, "get_invoice", [{
            "payment_hash": payment_hash
        }])

        if invoice_info["status"] != "Open":
            raise RuntimeError("Invoice is not open")

        saved = {
            "channel_id": channel["channel_id"],
            "payment_hash": payment_hash,
            "alice_before": channel["local_balance"],
            "bob_before": channel["remote_balance"],
            "invoice_before": invoice_info["status"]
        }

        with state_file.open("x") as file:
            json.dump(saved, file)

        rpc(ALICE, "send_payment", [{
            "invoice": invoice["invoice_address"]
        }])

    payment_hash = saved["payment_hash"]

    for _ in range(30):
        payment = rpc(ALICE, "get_payment", [{
            "payment_hash": payment_hash
        }])

        invoice_info = rpc(BOB, "get_invoice", [{
            "payment_hash": payment_hash
        }])

        if payment["status"] == "Failed":
            raise RuntimeError(payment.get("failed_error")
                               or "Payment failed")

        if (payment["status"] == "Success"
                and invoice_info["status"] == "Paid"):
            break

        time.sleep(2)
    else:
        raise RuntimeError("Payment not yet settled")

    current = ready_channel(ALICE, bob["pubkey"])
    receiver = ready_channel(BOB, alice["pubkey"])

    if (
        current["channel_id"] != saved["channel_id"]
        or receiver["channel_id"] != saved["channel_id"]
        or current["local_balance"] != receiver["remote_balance"]
        or current["remote_balance"] != receiver["local_balance"]
    ):
        raise RuntimeError("Channel balances not yet synchronized")

    print("Network: CKB Testnet")
    print("Payment: Alice -> Bob")
    print("Amount: 1 CKB")
    print("Payment hash:", payment_hash)
    print("Payment status:", payment["status"])
    print("Invoice status:",
          saved["invoice_before"], "->", invoice_info["status"])
    print("Fee:", amount(payment["fee"]), "CKB")
    print("Alice:", amount(saved["alice_before"]), "->",
          amount(current["local_balance"]), "CKB")
    print("Bob:", amount(saved["bob_before"]), "->",
          amount(current["remote_balance"]), "CKB")
    print("Channel state:", current["state"]["state_name"])

except Exception as error:
    raise SystemExit(f"Error: {error}")
PY
