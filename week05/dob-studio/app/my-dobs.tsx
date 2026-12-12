"use client";

import { ccc } from "@ckb-ccc/connector-react";
import { findSporesBySigner } from "@ckb-ccc/spore";
import { useState } from "react";
import TransferDob from "./transfer-dob";
import ListDob from "./list-dob";

type Dob = {
  id: string;
  image: string;
  contentType: string;
  size: number;
  capacity: string;
  owner: string;
};

export default function MyDobs() {
  const { signerInfo } = ccc.useCcc();

  const [dobs, setDobs] = useState<Dob[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  async function loadDobs() {
    if (!signerInfo || loading) return;

    setLoading(true);
    setError("");
    setLoaded(false);
    setDobs([]);

    try {
      const signer = signerInfo.signer;
      const results: Dob[] = [];

      for await (const { spore, sporeData }
        of findSporesBySigner({ signer })) {

        const id = spore.cellOutput.type?.args;

        if (!id) continue;

        const bytes = ccc.bytesFrom(sporeData.content);

        const image = sporeData.contentType === "image/png"
          ? "data:image/png;base64," +
            btoa(Array.from(bytes, b =>
              String.fromCharCode(b)).join(""))
          : "";

        const owner = ccc.Address.fromScript(
          spore.cellOutput.lock,
          signer.client
        ).toString();

        results.push({
          id,
          image,
          contentType: sporeData.contentType,
          size: bytes.length,
          capacity: ccc.fixedPointToString(
            spore.cellOutput.capacity
          ),
          owner,
        });
      }

      setDobs(results);
      setLoaded(true);

    } catch (e) {
      setError(
        e instanceof Error ? e.message : String(e)
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="panel dob-panel">
      <div className="topline">
        <h2>My DOBs</h2>

        <button
          disabled={!signerInfo || loading}
          onClick={() => void loadDobs()}
        >
          {loading ? "Loading..." : "Refresh DOBs"}
        </button>
      </div>

      {!signerInfo && (
        <p>Connect your wallet to view your DOBs.</p>
      )}

      {signerInfo && !loaded && !loading && (
        <p>Load digital objects owned by your wallet.</p>
      )}

      {loaded && (
        <p>{dobs.length} DOB(s) found on CKB Testnet</p>
      )}

      {dobs.map(dob => (
        <article className="dob-card" key={dob.id}>

          {dob.image && (
            <img
              className="dob-image"
              src={dob.image}
              alt="On-chain DOB"
            />
          )}

          <div className="field">
            <span>Spore ID</span>
            <code>{dob.id}</code>
          </div>

          <div className="field">
            <span>Content type</span>
            <strong>{dob.contentType}</strong>
          </div>

          <div className="field">
            <span>Content size</span>
            <strong>{dob.size} bytes</strong>
          </div>

          <div className="field">
            <span>Cell capacity</span>
            <strong>{dob.capacity} CKB</strong>
          </div>

          <div className="field">
            <span>Owner at last refresh</span>
            <code>{dob.owner}</code>
          </div>

          <TransferDob id={dob.id} owner={dob.owner} />
          <ListDob id={dob.id} owner={dob.owner} />
        </article>
      ))}

      {error && <p className="error">{error}</p>}
    </section>
  );
}
