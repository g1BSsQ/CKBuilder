import { ccc } from "@ckb-ccc/shell";
import assert from "node:assert/strict";

const sporeId =
  "0x09d65c57e102ed25bd8fc71275f1b73cbead44cde463aace07c2a7effc0fe421";

const txHash =
  "0x545a142139c4f7ca840840a2eb7693ff1aa8b4f806e729abf0b20322f3da94fb";

const owner = ccc.ClientPublicTestnet.open();
const client = owner.value;

try {
  const response = await client.getTransaction(txHash);

  assert.equal(response?.status, "committed");

  const tx = response.transaction;
  const index = tx.outputs.findIndex(
    output => output.type?.args === sporeId
  );

  assert.ok(index >= 0, "Spore output not found");

  const after = await client.getCellLive({
    txHash,
    index: BigInt(index),
  }, true);

  assert.ok(after, "Transferred Spore is not live");

  let before;
  let previousOutPoint;

  for (const input of tx.inputs) {
    const cell = await client.getCell(input.previousOutput);

    if (cell?.cellOutput.type?.args === sporeId) {
      before = cell;
      previousOutPoint = input.previousOutput;
      break;
    }
  }

  assert.ok(before, "Original Spore not found");

  const oldLive = await client.getCellLive(
    previousOutPoint, true
  );

  const oldOwner = ccc.Address.fromScript(
    before.cellOutput.lock, client
  ).toString();

  const newOwner = ccc.Address.fromScript(
    after.cellOutput.lock, client
  ).toString();

  assert.equal(
    before.cellOutput.type.codeHash,
    after.cellOutput.type.codeHash
  );

  assert.equal(
    before.cellOutput.type.hashType,
    after.cellOutput.type.hashType
  );

  assert.equal(before.outputData, after.outputData);
  assert.notEqual(oldOwner, newOwner);
  assert.ok(!oldLive, "Original cell is still live");

  console.log("Network: CKB Testnet");
  console.log("Transaction status:", response.status);
  console.log("Spore ID:", sporeId);
  console.log("Original cell: spent");
  console.log("New cell: live");
  console.log("Spore data: unchanged");
  console.log("Previous owner:", oldOwner);
  console.log("Current owner:", newOwner);
  console.log("Ownership changed:", oldOwner !== newOwner);
  console.log("Cell capacity:",
    ccc.fixedPointToString(after.cellOutput.capacity),
    "CKB"
  );

} finally {
  await owner.dispose();
}
