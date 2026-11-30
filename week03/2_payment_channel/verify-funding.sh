#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT/week02/2_nodejs"

export NO_PROXY="127.0.0.1,localhost"

node --input-type=module <<'JS'
import { ccc } from "@ckb-ccc/shell";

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

const owner = ccc.ClientPublicTestnet.open();
const client = owner.value;

try {
  const bob = await rpc(8226, "node_info");

  const result = await rpc(
    8227, "list_channels",
    [{ pubkey: bob.pubkey }]
  );

  const ready = result.channels.filter(
    c => c.state.state_name === "ChannelReady"
  );

  if (ready.length !== 1) {
    throw new Error("Expected exactly one ready channel");
  }

  const channel = ready[0];
  const outpoint = channel.channel_outpoint;

  if (!/^0x[0-9a-fA-F]{72}$/.test(outpoint)) {
    throw new Error("Unexpected channel outpoint format");
  }

  const txHash = outpoint.slice(0, 66);
  const tx = await client.getTransaction(txHash);

  if (!tx) {
    throw new Error("Funding transaction not found");
  }

  console.log("Network: CKB Testnet");
  console.log("Channel ID:", channel.channel_id);
  console.log("Funding transaction:", txHash);
  console.log("Transaction status:", tx.status);

  if (tx.blockNumber != null) {
    console.log("Block height:", tx.blockNumber.toString());
  }

  console.log("Channel state:", channel.state.state_name);
  console.log("Alice balance:",
    ccc.fixedPointToString(BigInt(channel.local_balance)), "CKB");
  console.log("Bob balance:",
    ccc.fixedPointToString(BigInt(channel.remote_balance)), "CKB");

  if (tx.status !== "committed") {
    process.exitCode = 1;
  }
} catch (error) {
  console.error("Error:", error.message);
  process.exitCode = 1;
} finally {
  await owner.dispose();
}
JS
