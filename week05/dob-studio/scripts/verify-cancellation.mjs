import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { ccc } from "@ckb-ccc/shell";

const require = createRequire(import.meta.url);
const { OrderArgs, getDexLockScript } =
    require("@nervina-labs/ckb-dex");

const cancelHash =
    "0x3ff4cb94bdd8c0ab2fe00a6377be38c2eaf4ff6b5c4551049bcbfaf052cb5ec5";

const sporeId =
    "0x09d65c57e102ed25bd8fc71275f1b73cbead44cde463aace07c2a7effc0fe421";

const resource = ccc.ClientPublicTestnet.open();
const client = resource.value;

const hex = script =>
    ccc.hexFrom(ccc.Script.from(script).toBytes());

const format = ccc.fixedPointToString;

try {
    const result = await client.getTransaction(cancelHash);
    assert.equal(result?.status, "committed");

    const tx = result.transaction;
    const dexLock = getDexLockScript(false);

    let orderCell;
    let orderPoint;
    let totalInputs = 0n;
    const otherInputs = [];

    for (const input of tx.inputs) {
        const cell = await client.getCell(input.previousOutput);
        assert.ok(cell);

        totalInputs += cell.cellOutput.capacity;

        if (
            cell.cellOutput.type?.args === sporeId &&
            cell.cellOutput.lock.codeHash === dexLock.codeHash &&
            cell.cellOutput.lock.hashType === dexLock.hashType
        ) {
            orderCell = cell;
            orderPoint = input.previousOutput;
        } else {
            otherInputs.push(cell);
        }
    }

    assert.ok(orderCell, "DEX order input not found");
    assert.ok(!await client.getCellLive(orderPoint, true));

    const order = OrderArgs.fromHex(
        orderCell.cellOutput.lock.args
    );

    const index = tx.outputs.findIndex(
        output => output.type?.args === sporeId
    );

    assert.ok(index >= 0);

    const returned = await client.getCellLive({
        txHash: cancelHash,
        index: BigInt(index)
    }, true);

    assert.ok(returned, "Returned DOB is not live");

    assert.equal(
        hex(returned.cellOutput.type),
        hex(orderCell.cellOutput.type)
    );

    assert.equal(returned.outputData, orderCell.outputData);

    assert.equal(
        hex(returned.cellOutput.lock),
        hex(order.ownerLock)
    );

    let sellerInputs = 0n;

    for (const cell of otherInputs) {
        assert.equal(
            hex(cell.cellOutput.lock),
            hex(order.ownerLock)
        );

        assert.ok(!cell.cellOutput.type);
        assert.equal(cell.outputData, "0x");

        sellerInputs += cell.cellOutput.capacity;
    }

    let sellerChange = 0n;

    for (const output of tx.outputs) {
        if (!output.type) {
            assert.equal(
                hex(output.lock),
                hex(order.ownerLock)
            );

            sellerChange += output.capacity;
        }
    }

    const totalOutputs = tx.outputs.reduce(
        (sum, output) => sum + output.capacity, 0n
    );

    const fee = totalInputs - totalOutputs;
    const released =
        orderCell.cellOutput.capacity -
        returned.cellOutput.capacity;

    const credit = sellerChange - sellerInputs;

    assert.ok(fee >= 0n);
    assert.equal(credit, released - fee);

    console.log("Network: CKB Testnet");
    console.log("Transaction status:", result.status);
    console.log("Spore ID:", sporeId);
    console.log("DEX order cell: spent");
    console.log("Returned DOB cell: live");
    console.log("Spore data unchanged: true");
    console.log("Owner:",
        ccc.Address.fromScript(order.ownerLock, client).toString());
    console.log("Original seller restored: true");
    console.log("Order capacity:",
        format(orderCell.cellOutput.capacity), "CKB");
    console.log("Returned DOB capacity:",
        format(returned.cellOutput.capacity), "CKB");
    console.log("Released capacity:", format(released), "CKB");
    console.log("Wallet credit:", format(credit), "CKB");
    console.log("Transaction fee:", format(fee), "CKB");
    console.log("Cancellation: verified");

} finally {
    await resource.dispose();
}
