import { useState } from "react";
import { getNetwork, requestAccess, signTransaction } from "@stellar/freighter-api";
import {
  useApproveMilestone, useChangeMilestoneStatus, useFundEscrow,
  useGetEscrowFromIndexerByContractIds, useInitializeEscrow,
  useReleaseFunds, useSendTransaction, useStartDispute,
} from "@trustless-work/escrow/hooks";

const TESTNET = "Test SDF Network ; September 2015";
const USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
const type = "single-release" as const;

export default function App() {
  const [me, setMe] = useState("");
  const [id, setId] = useState(location.hash.slice(1));
  const [f, setF] = useState({ seller: "", resolver: "", goods: "", amount: "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [escrow, setEscrow] = useState<unknown>(null);

  const { deployEscrow } = useInitializeEscrow();
  const { fundEscrow } = useFundEscrow();
  const { changeMilestoneStatus } = useChangeMilestoneStatus();
  const { approveMilestone } = useApproveMilestone();
  const { releaseFunds } = useReleaseFunds();
  const { startDispute } = useStartDispute();
  const { sendTransaction } = useSendTransaction();
  const { getEscrowByContractIds } = useGetEscrowFromIndexerByContractIds();

  async function run(label: string, job: () => Promise<unknown>) {
    setBusy(true);
    setMsg(`${label}…`);
    try {
      await job();
      setMsg(`${label}: done`);
    } catch (e) {
      setMsg(`${label} failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  async function signAndSend(build: Promise<{ unsignedTransaction?: string }>) {
    const { unsignedTransaction } = await build;
    if (!unsignedTransaction) throw new Error("No transaction returned");
    const signed = await signTransaction(unsignedTransaction, { networkPassphrase: TESTNET, address: me });
    if (signed.error) throw new Error(signed.error.message);
    const res = await sendTransaction(signed.signedTxXdr);
    if (res.status !== "SUCCESS") throw new Error(res.message);
    return res;
  }

  const connect = () => run("Connect", async () => {
    const access = await requestAccess();
    if (access.error) throw new Error(access.error.message);
    const net = await getNetwork();
    if (net.networkPassphrase !== TESTNET) throw new Error("Switch Freighter to Testnet");
    setMe(access.address);
  });

  const create = () => run("Create escrow", async () => {
    const amount = Number(f.amount);
    if (!(amount > 0) || !f.goods || !f.seller || !f.resolver) throw new Error("Fill every field");
    if (f.resolver === me || f.resolver === f.seller) throw new Error("Resolver must be a third party");
    const res = await signAndSend(deployEscrow({
      signer: me,
      engagementId: `BS-${Date.now()}`,
      title: f.goods.slice(0, 60),
      description: f.goods,
      amount,
      platformFee: 0,
      trustline: { address: USDC_ISSUER, symbol: "USDC" },
      roles: {
        approver: me, releaseSigner: me, platformAddress: me,
        serviceProvider: f.seller, receiver: f.seller, disputeResolver: f.resolver,
      },
      milestones: [{ description: "Goods delivered" }],
    }, type));
    if (!("contractId" in res)) throw new Error("No contract ID returned");
    setId(res.contractId);
    location.hash = res.contractId;
  });

  const load = () => run("Load", async () => {
    setEscrow(null);
    const [found] = await getEscrowByContractIds({ contractIds: [id] });
    if (!found) throw new Error("Escrow not found");
    setEscrow(found);
  });

  const actions: [string, () => Promise<{ unsignedTransaction?: string }>][] = [
    ["Buyer: fund", () => fundEscrow({ contractId: id, signer: me, amount: Number((escrow as { amount?: number } | null)?.amount ?? f.amount) }, type)],
    ["Seller: mark delivered", () => changeMilestoneStatus({ contractId: id, milestoneIndex: "0", newStatus: "Delivered", serviceProvider: me }, type)],
    ["Buyer: approve", () => approveMilestone({ contractId: id, milestoneIndex: "0", approver: me }, type)],
    ["Buyer: release payment", () => releaseFunds({ contractId: id, releaseSigner: me }, type)],
    ["Buyer or seller: dispute", () => startDispute({ contractId: id, signer: me }, type)],
  ];

  const field = (key: keyof typeof f, label: string) => (
    <label>{label}<input value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} /></label>
  );

  return (
    <main>
      <h1>BridgeStellar</h1>
      <p>Pay suppliers in USDC, released only on delivery. Testnet only.</p>
      <button disabled={busy} onClick={connect}>{me ? `${me.slice(0, 6)}…${me.slice(-4)}` : "Connect Freighter"}</button>
      {field("goods", "Goods or order")}
      {field("amount", "Amount (USDC)")}
      {field("seller", "Seller address")}
      {field("resolver", "Dispute resolver address")}
      <button disabled={busy || !me} onClick={create}>Create escrow</button>
      <label>Escrow contract ID<input value={id} onChange={(e) => { setId(e.target.value.trim()); setEscrow(null); }} /></label>
      <button disabled={busy || !id} onClick={load}>View</button>
      {actions.map(([label, build]) => (
        <button key={label} disabled={busy || !me || !id} onClick={() => run(label, () => signAndSend(build()))}>{label}</button>
      ))}
      <p role="status">{msg}</p>
      {escrow ? <pre>{JSON.stringify(escrow, null, 2)}</pre> : null}
    </main>
  );
}
