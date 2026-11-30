#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT/week02/2_nodejs"

export NO_PROXY="127.0.0.1,localhost"

node --input-type=module - "$@" <<'JS'
import { ccc } from "@ckb-ccc/shell";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";

const requestClose = process.argv.includes("--close");

async function rpc(port, method, params = []) {
  const response = await fetch(
    `http://127.0.0.1:${port}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method,
        params
      })
    }
  );

  const data = await response.json();

  if (data.error) {
    throw new Error(JSON.stringify(data.error));
  }

  return data.result;
}

const saved = JSON.parse(readFileSync(
  `${homedir()}/.fiber-week03/week03-payment.json`,
  "utf8"
));

async function channel(port, peer) {
  const result = await rpc(port, "list_channels", [{
    pubkey: peer,
    include_closed: true
  }]);

  const found = result.channels.find(
    c => c.channel_id === saved.channel_id
  );

  if (!found) {
    throw new Error("Channel not found");
  }

  return found;
}

const owner = ccc.ClientPublicTestnet.open();
const client = owner.value;

try {
  const alice = await rpc(8227, "node_info");
  const bob = await rpc(8226, "node_info");

  const testnet =
    "0x10639e0895502b5688a6be8cf69460d76541bfa4821629d86d62ba0aae3f9606";

  if (alice.chain_hash !== testnet ||
      bob.chain_hash !== testnet) {
    throw new Error("Expected CKB Testnet");
  }

  let a = await channel(8227, bob.pubkey);
  let b = await channel(8226, alice.pubkey);

  if (requestClose) {
    if (
      a.state.state_name !== "ChannelReady" ||
      b.state.state_name !== "ChannelReady"
    ) {
      throw new Error("Channel is not ready; check status only");
    }

    const payment = await rpc(8227, "get_payment", [{
      payment_hash: saved.payment_hash
    }]);

    const invoice = await rpc(8226, "get_invoice", [{
      payment_hash: saved.payment_hash
    }]);

    if (payment.status !== "Success" ||
        invoice.status !== "Paid") {
      throw new Error("Payment is not settled");
    }

    if (a.pending_tlcs.length || b.pending_tlcs.length) {
      throw new Error("Channel has pending payments");
    }

    await rpc(8227, "shutdown_channel", [{
      channel_id: saved.channel_id,
      close_script: alice.default_funding_lock_script,
      fee_rate: "0x3e8",
      force: false
    }]);

    await new Promise(resolve => setTimeout(resolve, 5000));

    a = await channel(8227, bob.pubkey);
    b = await channel(8226, alice.pubkey);
  }

  console.log("Network: CKB Testnet");
  console.log("Channel ID:", saved.channel_id);
  console.log("Alice state:", a.state.state_name);
  console.log("Bob state:", b.state.state_name);

  const hash =
    a.shutdown_transaction_hash ||
    b.shutdown_transaction_hash;

  if (!hash) {
    console.log("Closing transaction: not available yet");
  } else {
    console.log("Closing transaction:", hash);

    const tx = await client.getTransaction(hash);

    console.log("Transaction status:",
      tx?.status ?? "not found");

    if (tx?.blockNumber != null) {
      console.log("Block height:", tx.blockNumber.toString());
    }
  }
} catch (error) {
  console.error("Error:", error.message);
  process.exitCode = 1;
} finally {
  await owner.dispose();
}
JS
