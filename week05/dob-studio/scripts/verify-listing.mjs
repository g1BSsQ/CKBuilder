import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { ccc } from "@ckb-ccc/shell";

const require = createRequire(import.meta.url);

const {
    getDexLockScript,
    OrderArgs,
    calculateNFTMakerListPackage
} = require("@nervina-labs/ckb-dex");

const sporeId =
    "0x09d65c57e102ed25bd8fc71275f1b73cbead44cde463aace07c2a7effc0fe421";

const transferHash =
    "0x545a142139c4f7ca840840a2eb7693ff1aa8b4f806e729abf0b20322f3da94fb";

const listingHash =
    "0x9ef5457edea42aab1f00f885288260eee8c10b5c672b856370dd06dfcf5da14a";

const resource = ccc.ClientPublicTestnet.open();
const client = resource.value;

try {
    const transfer = await client.getTransaction(transferHash);
    const listing = await client.getTransaction(listingHash);

    assert.equal(transfer?.status, "committed");
    assert.equal(listing?.status, "committed");

    const previousIndex = transfer.transaction.outputs.findIndex(
        output => output.type?.args === sporeId
    );

    const orderIndex = listing.transaction.outputs.findIndex(
        output => output.type?.args === sporeId
    );

    assert.ok(previousIndex >= 0);
    assert.ok(orderIndex >= 0);

    const previousOutPoint = {
        txHash: transferHash,
        index: BigInt(previousIndex)
    };

    const orderOutPoint = {
        txHash: listingHash,
        index: BigInt(orderIndex)
    };

    const previous = await client.getCell(previousOutPoint);
    const previousLive = await client.getCellLive(previousOutPoint, true);
    const orderCell = await client.getCellLive(orderOutPoint, true);

    assert.ok(previous);
    assert.ok(!previousLive, "Previous Spore cell is still live");
    assert.ok(orderCell, "Order cell is not live");

    assert.ok(
        listing.transaction.inputs.some(
            input =>
                input.previousOutput.txHash === transferHash &&
                BigInt(input.previousOutput.index) === BigInt(previousIndex)
        ),
        "Original Spore was not consumed"
    );

    const dexLock = getDexLockScript(false);
    const lock = orderCell.cellOutput.lock;

    assert.equal(lock.codeHash, dexLock.codeHash);
    assert.equal(lock.hashType, dexLock.hashType);

    assert.equal(
        ccc.hexFrom(previous.cellOutput.type.toBytes()),
        ccc.hexFrom(orderCell.cellOutput.type.toBytes())
    );

    assert.equal(previous.outputData, orderCell.outputData);

    const order = OrderArgs.fromHex(lock.args);

    const previousOwner = ccc.Address.fromScript(
        previous.cellOutput.lock, client
    ).toString();

    const seller = ccc.Address.fromScript(
        order.ownerLock, client
    ).toString();

    assert.equal(seller, previousOwner);

    const listPackage = calculateNFTMakerListPackage(seller);
    const price = order.totalValue - listPackage;

    assert.equal(price, 600n * 100000000n);

    console.log("Network: CKB Testnet");
    console.log("Transaction status:", listing.status);
    console.log("Spore ID:", sporeId);
    console.log("Previous Spore cell: spent");
    console.log("DEX order cell: live");
    console.log("DEX lock: verified");
    console.log("Seller:", seller);
    console.log("Seller verified: true");
    console.log("Spore data unchanged: true");
    console.log("Listing price:", ccc.fixedPointToString(price), "CKB");
    console.log("Order value:", ccc.fixedPointToString(order.totalValue), "CKB");
    console.log("Order capacity:",
        ccc.fixedPointToString(orderCell.cellOutput.capacity), "CKB");
    console.log("Order outpoint:", listingHash + ":" + orderIndex);

} finally {
    await resource.dispose();
}
