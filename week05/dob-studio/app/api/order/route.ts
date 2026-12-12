import { ccc } from "@ckb-ccc/shell";
import { NextResponse } from "next/server";

const {
  buildTakerTx,
  buildCancelTx,
  calculateNFTMakerListPackage,
  getDexCellDep,
  getDexLockScript,
  OrderArgs,
  Collector,
  CKBAsset,
} = require("@nervina-labs/ckb-dex");

const collector = new Collector({
  ckbNodeUrl: "https://testnet.ckb.dev/rpc",
  ckbIndexerUrl: "https://testnet.ckb.dev/indexer",
});

const format = ccc.fixedPointToString;

function scriptHex(script: ccc.ScriptLike) {
  return ccc.hexFrom(ccc.Script.from(script).toBytes());
}

async function readOrder(
  client: ccc.Client,
  txHash: string
) {
  if (!/^0x[0-9a-f]{64}$/i.test(txHash)) {
    throw new Error("Invalid listing transaction hash.");
  }

  const result = await client.getTransaction(txHash);

  if (result?.status !== "committed") {
    throw new Error("Listing transaction is not committed.");
  }

  const dexLock = getDexLockScript(false);

  const index = result.transaction.outputs.findIndex(
    output =>
      output.type &&
      output.lock.codeHash === dexLock.codeHash &&
      output.lock.hashType === dexLock.hashType
  );

  if (index < 0) {
    throw new Error("DEX order not found.");
  }

  const outPoint = {
    txHash,
    index: BigInt(index),
  };

  const cell = await client.getCellLive(outPoint, true);

  if (!cell?.cellOutput.type) {
    throw new Error("This listing is no longer live.");
  }

  const order = OrderArgs.fromHex(
    cell.cellOutput.lock.args
  );

  const seller = ccc.Address.fromScript(
    order.ownerLock, client
  ).toString();

  return {
    cell,
    order,
    seller,
    outPoint,
    details: {
      txHash,
      index,
      seller,
      sporeId: cell.cellOutput.type.args,
      price: format(
        order.totalValue -
        calculateNFTMakerListPackage(seller)
      ),
      orderValue: format(order.totalValue),
      capacity: format(cell.cellOutput.capacity),
    },
  };
}

async function updateDexDep(
  client: ccc.Client,
  rawTx: any
) {
  const oldDep = getDexCellDep(false);
  const oldCell = await client.getCell(oldDep.outPoint);

  if (!oldCell?.cellOutput.type) {
    throw new Error("Cannot resolve DEX Type ID.");
  }

  const current = await client.findSingletonCellByType(
    oldCell.cellOutput.type,
    false
  );

  if (
    !current ||
    !await client.getCellLive(current.outPoint, true)
  ) {
    throw new Error("Live DEX deployment not found.");
  }

  let replaced = false;

  rawTx.cellDeps = rawTx.cellDeps.map(dep => {
    if (
      dep.outPoint.txHash === oldDep.outPoint.txHash &&
      BigInt(dep.outPoint.index) ===
        BigInt(oldDep.outPoint.index)
    ) {
      replaced = true;

      return {
        outPoint: {
          txHash: current.outPoint.txHash,
          index: ccc.numToHex(current.outPoint.index),
        },
        depType: "code",
      };
    }

    return dep;
  });

  if (!replaced) {
    throw new Error("DEX cell dependency not found.");
  }
}

function failure(error: unknown) {
  return NextResponse.json({
    error: error instanceof Error
      ? error.message
      : String(error),
  }, { status: 400 });
}

export async function GET(request: Request) {
  const resource = ccc.ClientPublicTestnet.open();

  try {
    const txHash = new URL(request.url)
      .searchParams.get("txHash") ?? "";

    const listing = await readOrder(
      resource.value, txHash
    );

    return NextResponse.json(listing.details);
  } catch (error) {
    return failure(error);
  } finally {
    await resource.dispose();
  }
}

export async function POST(request: Request) {
  const resource = ccc.ClientPublicTestnet.open();
  const client = resource.value;

  try {
    const { buyer, txHash, action = "buy" } = await request.json();

    if (action !== "buy" && action !== "cancel") {
      throw new Error("Invalid order action.");
    }

    const cancel = action === "cancel";

    if (
      typeof buyer !== "string" ||
      !buyer.startsWith("ckt1")
    ) {
      throw new Error("Use a CKB Testnet wallet.");
    }

    const listing = await readOrder(client, txHash);

    if (cancel && buyer !== listing.seller) {
      throw new Error("Only the seller can cancel this listing.");
    }

    if (!cancel && buyer === listing.seller) {
      throw new Error("Connect a different wallet to buy.");
    }

    const buyerAddress = await ccc.Address.fromString(
      buyer, client
    );

    const orderOutPoint = ccc.hexFrom(
      ccc.OutPoint.from(listing.outPoint).toBytes()
    );

    const options = {
      collector,
      orderOutPoints: [orderOutPoint],
      ckbAsset: CKBAsset.SPORE,
      estimateWitnessSize: 400,
    };

    const { rawTx, txFee } = cancel
      ? await buildCancelTx({
          ...options,
          seller: buyer,
        })
      : await buildTakerTx({
          ...options,
          buyer,
        });

    await updateDexDep(client, rawTx);

    const dobType = scriptHex(
      listing.cell.cellOutput.type!
    );

    const receivedIndex = rawTx.outputs.findIndex(
      output =>
        output.type &&
        scriptHex(output.type) === dobType &&
        scriptHex(output.lock) ===
          scriptHex(buyerAddress.script)
    );

    if (
      receivedIndex < 0 ||
      rawTx.outputsData[receivedIndex] !==
        listing.cell.outputData
    ) {
      throw new Error("Invalid DOB output.");
    }

    let sellerPayment = BigInt(0);
    let buyerChange = BigInt(0);
    let buyerInputs = BigInt(0);
    let totalInputs = BigInt(0);
    let orderConsumed = false;

    for (const output of rawTx.outputs) {
      if (!output.type) {
        if (
          !cancel &&
          scriptHex(output.lock) ===
          scriptHex(listing.order.ownerLock)
        ) {
          sellerPayment += BigInt(output.capacity);
        } else if (
          scriptHex(output.lock) ===
          scriptHex(buyerAddress.script)
        ) {
          buyerChange += BigInt(output.capacity);
        } else {
          throw new Error("Unexpected payment output.");
        }
      }
    }

    for (const input of rawTx.inputs) {
      const point = input.previousOutput;
      const cell = await client.getCellLive(point, true);

      if (!cell) {
        throw new Error("Transaction input is not live.");
      }

      totalInputs += cell.cellOutput.capacity;

      if (
        point.txHash === listing.outPoint.txHash &&
        BigInt(point.index) === listing.outPoint.index
      ) {
        orderConsumed = true;
      } else {
        if (
          cell.cellOutput.type ||
          cell.outputData !== "0x" ||
          scriptHex(cell.cellOutput.lock) !==
            scriptHex(buyerAddress.script)
        ) {
          throw new Error("Unexpected buyer input.");
        }

        buyerInputs += cell.cellOutput.capacity;
      }
    }

    if (
      !orderConsumed ||
      (!cancel && sellerPayment !== listing.order.totalValue)
    ) {
      throw new Error("Invalid order transaction.");
    }

    const totalOutputs = rawTx.outputs.reduce(
      (sum, output) => sum + BigInt(output.capacity),
      BigInt(0)
    );

    if (totalInputs - totalOutputs !== txFee) {
      throw new Error("Transaction fee mismatch.");
    }

    if (cancel) {
      const receivedCapacity =
        BigInt(rawTx.outputs[receivedIndex].capacity);

      const releasedCapacity =
        listing.cell.cellOutput.capacity - receivedCapacity;

      if (buyerChange - buyerInputs !== releasedCapacity - txFee) {
        throw new Error("Invalid cancellation balance.");
      }

      return NextResponse.json({
        rawTx,
        dobCapacity: format(receivedCapacity),
        releasedCapacity: format(releasedCapacity),
        walletCredit: format(buyerChange - buyerInputs),
        fee: format(txFee),
      });
    }

    return NextResponse.json({
      rawTx,
      sellerPayment: format(sellerPayment),
      buyerDebit: format(buyerInputs - buyerChange),
      dobCapacity: format(
        BigInt(rawTx.outputs[receivedIndex].capacity)
      ),
      fee: format(txFee),
    });

  } catch (error) {
    return failure(error);
  } finally {
    await resource.dispose();
  }
}
