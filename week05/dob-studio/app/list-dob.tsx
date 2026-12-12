"use client";

import { ccc } from "@ckb-ccc/connector-react";
import { useState } from "react";

export default function ListDob({
  id,
  owner,
}: {
  id: string;
  owner: string;
}) {
  const { signerInfo } = ccc.useCcc();

  const [price, setPrice] = useState("600");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [txHash, setTxHash] = useState("");
  const [error, setError] = useState("");

  async function listDob() {
    if (!signerInfo || busy || txHash) return;

    setBusy(true);
    setError("");

    try {
      const signer = signerInfo.signer;
      const seller = await signer.getRecommendedAddress();

      if (seller !== owner) {
        throw new Error("Refresh your DOBs first.");
      }

      setStatus("Building transaction");

      const response = await fetch("/api/list", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          seller,
          sporeId: id,
          price,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      const confirmed = window.confirm(
        `List this DOB for ${price} CKB?\n\n` +
        `Order payment: ${result.orderValue} CKB\n` +
        `Order capacity: ${result.capacity} CKB\n` +
        `Additional capacity: ${result.extraCapacity} CKB\n` +
        `Estimated fee: ${result.fee} CKB`
      );

      if (!confirmed) {
        setStatus("");
        return;
      }

      const tx = ccc.Transaction.from(result.rawTx);

      setStatus("Waiting for wallet signature");

      const hash = await signer.sendTransaction(tx);

      setTxHash(hash);
      setStatus("submitted");

      await signer.client.waitTransaction(hash);

      const confirmedTx =
        await signer.client.getTransaction(hash);

      setStatus(confirmedTx?.status ?? "submitted");

    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="transfer-form">
      <h3>List for Sale</h3>

      <label htmlFor={`price-${id}`}>Price (CKB)</label>

      <input
        id={`price-${id}`}
        type="number"
        min="1"
        step="1"
        value={price}
        disabled={busy || !!txHash}
        onChange={e => setPrice(e.target.value)}
      />

      <button
        disabled={
          !signerInfo ||
          busy ||
          !!txHash ||
          !/^[1-9][0-9]*$/.test(price)
        }
        onClick={() => void listDob()}
      >
        {busy ? "Processing..." : "List DOB"}
      </button>

      {status && (
        <div className="field">
          <span>Transaction status</span>
          <strong>{status}</strong>
        </div>
      )}

      {txHash && (
        <div className="field">
          <span>Transaction hash</span>
          <code>{txHash}</code>
          <a
            href={`https://testnet.explorer.nervos.org/transaction/${txHash}`}
            target="_blank"
            rel="noreferrer"
          >
            View on CKB Explorer
          </a>
        </div>
      )}

      {error && <p className="error">{error}</p>}
    </div>
  );
}
