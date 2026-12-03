"use client";

import { ccc } from "@ckb-ccc/connector-react";
import { transferSpore } from "@ckb-ccc/spore";
import { useState } from "react";

export default function TransferDob({
  id,
  owner,
}: {
  id: string;
  owner: string;
}) {
  const { signerInfo, client } = ccc.useCcc();

  const [recipient, setRecipient] = useState("");
  const [txHash, setTxHash] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function checkTransaction(hash: string) {
    const result = await client.getTransaction(hash);
    const state = result?.status ?? "pending";
    setStatus(state);
    return state;
  }

  async function transfer() {
    if (!signerInfo || busy || txHash) return;

    setError("");
    setBusy(true);

    try {
      const signer = signerInfo.signer;
      const sender = await signer.getRecommendedAddress();
      const receiver = recipient.trim();

      if (!sender.startsWith("ckt1") ||
          !receiver.startsWith("ckt1")) {
        throw new Error("Use CKB Testnet addresses.");
      }

      if (sender !== owner) {
        throw new Error("Refresh DOBs before transferring.");
      }

      const address = await ccc.Address.fromString(
        receiver,
        client
      );

      if (address.toString() === sender) {
        throw new Error("Choose a different recipient.");
      }

      if (!window.confirm(
        `Transfer this DOB to ${receiver}?`
      )) {
        return;
      }

      setStatus("Building transaction");

      const { tx } = await transferSpore({
        signer,
        id,
        to: address.script,
      });

      await tx.completeFeeBy(signer);

      setStatus("Waiting for wallet signature");

      const hash = await signer.sendTransaction(tx);
      setTxHash(hash);
      setStatus("submitted");

      for (let i = 0; i < 15; i++) {
        const state = await checkTransaction(hash);

        if (state === "committed" ||
            state === "rejected") {
          break;
        }

        await new Promise(resolve =>
          setTimeout(resolve, 3000)
        );
      }

    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function refreshStatus() {
    setBusy(true);
    setError("");

    try {
      await checkTransaction(txHash);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="transfer-form">
      <h3>Transfer DOB</h3>

      <label htmlFor={`recipient-${id}`}>
        Recipient address
      </label>

      <input
        id={`recipient-${id}`}
        type="text"
        placeholder="ckt1..."
        value={recipient}
        disabled={busy || !!txHash}
        onChange={e => setRecipient(e.target.value)}
      />

      <button
        disabled={
          !signerInfo ||
          !recipient.trim() ||
          busy ||
          !!txHash
        }
        onClick={() => void transfer()}
      >
        {busy ? "Processing..." : "Transfer DOB"}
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

      {txHash && status !== "committed" && (
        <button
          disabled={busy}
          onClick={() => void refreshStatus()}
        >
          Check transaction
        </button>
      )}

      {status === "committed" && (
        <p>Transfer confirmed. Refresh DOBs to update ownership.</p>
      )}

      {error && <p className="error">{error}</p>}
    </div>
  );
}
