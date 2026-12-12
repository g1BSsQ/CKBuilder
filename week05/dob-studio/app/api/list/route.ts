import { ccc } from "@ckb-ccc/shell";
import { NextResponse } from "next/server";

const {
  buildMakerTx,
  calculateNFTMakerListPackage,
  getDexLockScript,
  OrderArgs,
  Collector,
  CKBAsset,
} = require("@nervina-labs/ckb-dex");

const collector = new Collector({
  ckbNodeUrl: "https://testnet.ckb.dev/rpc",
  ckbIndexerUrl: "https://testnet.ckb.dev/indexer",
});

export async function POST(request: Request) {
  const resource = ccc.ClientPublicTestnet.open();
  const client = resource.value;

  try {
    const { seller, sporeId, price } = await request.json();

    if (
      typeof seller !== "string" ||
      !seller.startsWith("ckt1") ||
      !/^0x[0-9a-f]{64}$/i.test(sporeId) ||
      !/^[1-9][0-9]*$/.test(price)
    ) {
      throw new Error("Invalid listing details.");
    }

    const address = await ccc.Address.fromString(
      seller, client
    );

    let spore: ccc.Cell | undefined;

    for await (const cell of client.findCellsByLock(address.script)) {
      if (cell.cellOutput.type?.args === sporeId) {
        spore = cell;
        break;
      }
    }

    if (!spore?.cellOutput.type) {
      throw new Error("DOB not found in this wallet.");
    }

    const salePrice = BigInt(price) * BigInt(100000000);
    const listPackage = calculateNFTMakerListPackage(seller);

    const assetType = ccc.hexFrom(
      ccc.Script.from(spore.cellOutput.type).toBytes()
    );

    const { rawTx, txFee } = await buildMakerTx({
      collector,
      seller,
      totalValue: salePrice + listPackage,
      assetType,
      ckbAsset: CKBAsset.SPORE,
      estimateWitnessSize: 400,
    });

    const dexLock = getDexLockScript(false);

    const index = rawTx.outputs.findIndex(
      output =>
        output.type?.args === sporeId &&
        output.lock.codeHash === dexLock.codeHash &&
        output.lock.hashType === dexLock.hashType
    );

    if (index < 0) {
      throw new Error("DEX order output not found.");
    }

    const output = rawTx.outputs[index];
    const order = OrderArgs.fromHex(output.lock.args);

    if (
      order.totalValue !== salePrice + listPackage ||
      ccc.Address.fromScript(order.ownerLock, client)
        .toString() !== seller ||
      rawTx.outputsData[index] !== spore.outputData
    ) {
      throw new Error("Invalid DEX order output.");
    }

    return NextResponse.json({
      rawTx,
      orderValue: ccc.fixedPointToString(order.totalValue),
      capacity: ccc.fixedPointToString(BigInt(output.capacity)),
      extraCapacity: ccc.fixedPointToString(
        BigInt(output.capacity) - spore.cellOutput.capacity
      ),
      fee: ccc.fixedPointToString(txFee),
    });

  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : String(error),
      },
      { status: 400 }
    );
  } finally {
    await resource.dispose();
  }
}
