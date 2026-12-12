import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { ccc } from "@ckb-ccc/shell";

const require = createRequire(import.meta.url);
const { OrderArgs, getDexLockScript } =
    require("@nervina-labs/ckb-dex");

const listingHash =
    "0x9ef5457edea42aab1f00f885288260eee8c10b5c672b856370dd06dfcf5da14a";

const purchaseHash =
    "0xbac622ff6b531d29c7150123b18f07815be1d61250ab1ed8c61315d2c9ea8ae8";

const sporeId =
    "0x09d65c57e102ed25bd8fc71275f1b73cbead44cde463aace07c2a7effc0fe421";

const resource = ccc.ClientPublicTestnet.open();
const client = resource.value;

const hex = script =>
    ccc.hexFrom(ccc.Script.from(script).toBytes());

const format = ccc.fixedPointToString;

try {
    const orderPoint = {
        txHash: listingHash,
        index: 0n
    };

    const orderCell = await client.getCell(orderPoint);
    assert.ok(orderCell);

    const dexLock = getDexLockScript(false);

    assert.equal(orderCell.cellOutput.lock.codeHash, dexLock.codeHash);
    assert.equal(orderCell.cellOutput.lock.hashType, dexLock.hashType);
    assert.equal(orderCell.cellOutput.type.args, sporeId);

    const order = OrderArgs.fromHex(
        orderCell.cellOutput.lock.args
    );

    const purchase = await client.getTransaction(purchaseHash);
    assert.equal(purchase?.status, "committed");

    const tx = purchase.transaction;

    const index = tx.outputs.findIndex(
        output => output.type?.args === sporeId
    );

    assert.ok(index >= 0);

    const received = await client.getCellLive({
        txHash: purchaseHash,
        index: BigInt(index)
    }, true);

    assert.ok(received, "Purchased DOB is not live");

    assert.equal(
        hex(received.cellOutput.type),
        hex(orderCell.cellOutput.type)
    );

    assert.equal(received.outputData, orderCell.outputData);

    const buyerLock = received.cellOutput.lock;
    const sellerLock = order.ownerLock;

    assert.notEqual(hex(buyerLock), hex(sellerLock));

    let buyerInputs = 0n;
    let totalInputs = 0n;
    let orderConsumed = false;

    for (const input of tx.inputs) {
        const point = input.previousOutput;
        const cell = await client.getCell(point);

        assert.ok(cell);
        totalInputs += cell.cellOutput.capacity;

        if (
            point.txHash === listingHash &&
            BigInt(point.index) === 0n
        ) {
            orderConsumed = true;
        } else {
            assert.equal(hex(cell.cellOutput.lock), hex(buyerLock));
            assert.ok(!cell.cellOutput.type);
            assert.equal(cell.outputData, "0x");
            buyerInputs += cell.cellOutput.capacity;
        }
    }

    assert.ok(orderConsumed);
    assert.ok(!await client.getCellLive(orderPoint, true));

    let sellerPayment = 0n;
    let buyerChange = 0n;

    for (const output of tx.outputs) {
        if (output.type) continue;

        if (hex(output.lock) === hex(sellerLock)) {
            sellerPayment += output.capacity;
        } else if (hex(output.lock) === hex(buyerLock)) {
            buyerChange += output.capacity;
        }
    }

    assert.equal(sellerPayment, order.totalValue);

    const totalOutputs = tx.outputs.reduce(
        (sum, output) => sum + output.capacity, 0n
    );

    const fee = totalInputs - totalOutputs;
    const debit = buyerInputs - buyerChange;

    assert.ok(fee >= 0n);

    console.log("Network: CKB Testnet");
    console.log("Transaction status:", purchase.status);
    console.log("Spore ID:", sporeId);
    console.log("DEX order cell: spent");
    console.log("Purchased DOB cell: live");
    console.log("Spore data unchanged: true");
    console.log("New owner:",
        ccc.Address.fromScript(buyerLock, client).toString());
    console.log("Seller payment:", format(sellerPayment), "CKB");
    console.log("Buyer wallet debit:", format(debit), "CKB");
    console.log("DOB capacity:",
        format(received.cellOutput.capacity), "CKB");
    console.log("Transaction fee:", format(fee), "CKB");
    console.log("Atomic settlement: verified");

} finally {
    await resource.dispose();
}
