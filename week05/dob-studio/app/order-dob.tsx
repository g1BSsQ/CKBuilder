"use client";

import { ccc } from "@ckb-ccc/connector-react";
import { useState } from "react";

type Listing = {
  txHash: string;
  index: number;
  seller: string;
  sporeId: string;
  price: string;
  orderValue: string;
  capacity: string;
};

export default function OrderDob({ address }: { address: string }) {
  const { signerInfo } = ccc.useCcc();

  const [listingHash, setListingHash] = useState("");
  const [listing, setListing] = useState<Listing | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [txHash, setTxHash] = useState("");
  const [error, setError] = useState("");

  async function findListing() {
    setBusy(true);
    setError("");
    setListing(null);
    setStatus("");
    setTxHash("");

    try {
      const response = await fetch(
        "/api/order?txHash=" +
        encodeURIComponent(listingHash.trim())
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      setListing(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const isSeller = !!listing && listing.seller === address;

  async function settle() {
    if (!signerInfo || !listing || busy || txHash) return;

    setBusy(true);
    setError("");

    try {
      const signer = signerInfo.signer;
      const buyer = await signer.getRecommendedAddress();
      const cancel = isSeller;

      if (cancel !== (buyer === listing.seller)) {
        throw new Error("Wallet changed. Refresh the listing.");
      }

      setStatus("Building transaction");

      const response = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buyer,
          txHash: listing.txHash,
          action: cancel ? "cancel" : "buy",
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error);
      }

      const message = cancel
        ? `Cancel this listing?\n\n` +
          `Returned DOB capacity: ${result.dobCapacity} CKB\n` +
          `Released capacity: ${result.releasedCapacity} CKB\n` +
          `Wallet credit: ${result.walletCredit} CKB\n` +
          `Estimated fee: ${result.fee} CKB`
        : `Buy this DOB for ${listing.price} CKB?\n\n` +
          `Seller payment: ${result.sellerPayment} CKB\n` +
          `Wallet debit: ${result.buyerDebit} CKB\n` +
          `Received DOB capacity: ${result.dobCapacity} CKB\n` +
          `Estimated fee: ${result.fee} CKB`;

      if (!window.confirm(message)) {
        setStatus("");
        return;
      }

      const tx = ccc.Transaction.from(result.rawTx);

      setStatus("Waiting for wallet signature");

      const hash = await signer.sendTransaction(tx);

      setTxHash(hash);
      setStatus("submitted");

      await signer.client.waitTransaction(hash);

      const confirmed =
        await signer.client.getTransaction(hash);

      setStatus(confirmed?.status ?? "submitted");

    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel dob-panel">
      <h2>Marketplace</h2>

      <label htmlFor="listing-hash">
        Listing transaction hash
      </label>

      <input
        id="listing-hash"
        value={listingHash}
        disabled={busy}
        placeholder="0x..."
        onChange={e => {
          setListingHash(e.target.value);
          setListing(null);
          setStatus("");
          setTxHash("");
        }}
      />

      <button
        disabled={busy || !listingHash.trim()}
        onClick={() => void findListing()}
      >
        Find Listing
      </button>

      {listing && (
        <article className="dob-card">
          <div className="field">
            <span>Spore ID</span>
            <code>{listing.sporeId}</code>
          </div>

          <div className="field">
            <span>Seller</span>
            <code>{listing.seller}</code>
          </div>

          <div className="field">
            <span>Price</span>
            <strong>{listing.price} CKB</strong>
          </div>

          <div className="field">
            <span>Order capacity</span>
            <strong>{listing.capacity} CKB</strong>
          </div>

          <button
            disabled={!signerInfo || busy || !!txHash}
            onClick={() => void settle()}
          >
            {busy ? "Processing..." : isSeller ? "Cancel Listing" : "Buy DOB"}
          </button>
        </article>
      )}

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

      {status === "committed" && (
        <p>
          {isSeller ? "Listing cancelled." : "Purchase confirmed."}
          {" Refresh your wallet and DOBs."}
        </p>
      )}

      {error && <p className="error">{error}</p>}
    </section>
  );
}
