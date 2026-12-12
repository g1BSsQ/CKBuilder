"use client";

import { ccc } from "@ckb-ccc/connector-react";
import { createSpore } from "@ckb-ccc/spore";
import { useState } from "react";

export default function CreateDob({
  onCommitted,
}: {
  onCommitted: () => Promise<void>;
}) {
  const { signerInfo, client } = ccc.useCcc();

  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [sporeId, setSporeId] = useState("");
  const [txHash, setTxHash] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function checkTransaction(hash: string) {
    const result = await client.getTransaction(hash);
    const state = result?.status ?? "pending";

    setStatus(state);

    if (state === "committed") {
      await onCommitted();
    }

    return state;
  }

  async function mint() {
    if (!signerInfo || !file || busy || txHash) return;

    setError("");

    if (file.type !== "image/png") {
      setError("Please select a PNG image.");
      return;
    }

    if (file.size === 0 || file.size > 2048) {
      setError("Image must be between 1 and 2048 bytes.");
      return;
    }

    setBusy(true);

    try {
      const signer = signerInfo.signer;
      const address = await signer.getRecommendedAddress();

      if (!address.startsWith("ckt1")) {
        throw new Error("Please use a CKB Testnet wallet.");
      }

      setStatus("Building transaction");

      const content = new Uint8Array(await file.arrayBuffer());

      const { tx, id } = await createSpore({
        signer,
        data: {
          contentType: "image/png",
          content,
        },
      });

      await tx.completeInputsByCapacity(signer);
      await tx.completeFeeBy(signer);

      setStatus("Waiting for wallet signature");

      const hash = await signer.sendTransaction(tx);

      setSporeId(id);
      setTxHash(hash);
      setStatus("submitted");

      for (let i = 0; i < 15; i++) {
        const state = await checkTransaction(hash);

        if (state === "committed" || state === "rejected") {
          break;
        }

        await new Promise(resolve => setTimeout(resolve, 3000));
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
    <section className="panel dob-panel">
      <h2>Create DOB</h2>
      <p>Store a PNG image directly on CKB Testnet.</p>

      {!signerInfo && <p>Connect a wallet to create a DOB.</p>}

      <input
        type="file"
        accept="image/png"
        disabled={!signerInfo || busy || !!txHash}
        onChange={e => setFile(e.target.files?.[0] ?? null)}
      />

      {file && (
        <p>{file.name} — {file.size} bytes</p>
      )}

      <p className="note">Maximum image size: 2 KB</p>

      <button
        disabled={!signerInfo || !file || busy || !!txHash}
        onClick={() => void mint()}
      >
        {busy ? "Processing..." : "Mint DOB"}
      </button>

      {status && (
        <div className="field">
          <span>Transaction status</span>
          <strong>{status}</strong>
        </div>
      )}

      {sporeId && (
        <div className="field">
          <span>Spore ID</span>
          <code>{sporeId}</code>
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

      {error && <p className="error">{error}</p>}
    </section>
  );
}
