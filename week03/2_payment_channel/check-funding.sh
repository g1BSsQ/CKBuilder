#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT/week02/2_nodejs"

export NO_PROXY="127.0.0.1,localhost"

if [ ! -d node_modules/@ckb-ccc/shell ]; then
  npm ci --no-audit --no-fund
fi

node --input-type=module <<'JS'
import { ccc } from "@ckb-ccc/shell";

const owner = ccc.ClientPublicTestnet.open();
const client = owner.value;

try {
  for (const [name, port] of [
    ["Alice", 8227],
    ["Bob", 8226]
  ]) {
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
          method: "node_info",
          params: []
        })
      }
    );

    const data = await response.json();

    if (data.error) {
      throw new Error(JSON.stringify(data.error));
    }

    const info = data.result;
    const script = info.default_funding_lock_script;

    const lock = ccc.Script.from({
      codeHash: script.code_hash,
      hashType: script.hash_type,
      args: script.args
    });

    const address = ccc.Address.fromScript(
      lock, client
    ).toString();

    let capacity = 0n;
    let cells = 0;

    for await (const cell of client.findCellsByLock(lock)) {
      capacity += cell.cellOutput.capacity;
      cells++;
    }

    console.log(name);
    console.log("Funding address:", address);
    console.log("Live cells:", cells);
    console.log(
      "Total capacity:",
      ccc.fixedPointToString(capacity),
      "CKB"
    );
    console.log(
      "Auto-accept funding amount:",
      ccc.fixedPointToString(
        BigInt(info.auto_accept_channel_ckb_funding_amount)
      ),
      "CKB"
    );
    console.log();
  }
} finally {
  await owner.dispose();
}
JS
