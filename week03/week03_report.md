# CKB Weekly Report - Week 3

**Participant:** g1BSsQ
**Practice date:** 30 November 2026
**Environment:** GitHub Codespaces (Linux), Fiber Network, CKB Testnet

## 1. Summary

After working with CKB Devnet and CCC in the previous
two weeks, I started exploring payment channels using
Fiber Network on CKB Testnet.

| Exercise | Result |
| --- | --- |
| 01. Install and Run Fiber Nodes | Installed Fiber v0.10.1 and started two independent Testnet nodes |
| 02. Connect Peers and Open Channel | Opened a private channel and verified its funding transaction on Testnet |
| 03. Invoice and Off-chain Payment | Paid a 1 CKB invoice through Fiber with zero payment fee |
| 04. Close Channel | Closed the channel and verified the settlement transaction on Testnet |

## 2. Environment

- GitHub Codespaces running Linux
- CKB Public Testnet
- Fiber (fnn) v0.10.1
- Fiber CLI (fnn-cli) v0.10.1
- Fiber commit: d9b6bbd
- Bash and Python 3
- Public CKB RPC: https://testnet.ckbapp.dev/

## 3. Exercise 01: Install and Run Fiber Nodes

### What I Did

I installed Fiber v0.10.1 using the official Linux
installer and checked the versions of both fnn and
fnn-cli.

I used the precompiled binaries instead of building
Fiber from source.

I then prepared two separate nodes, Alice and Bob,
using the Testnet configuration provided by Fiber.

Each node had its own data directory, randomly
generated funding key, P2P port and RPC port.

I started both nodes and used fnn-cli to query their
information through the local RPC endpoints.

### Result

Both nodes started successfully and returned their
information through RPC.

| Configuration | Alice | Bob |
| --- | --- | --- |
| Network | CKB Testnet | CKB Testnet |
| P2P port | 8228 | 8229 |
| RPC port | 8227 | 8226 |
| Connected peers | 2 | 2 |
| Active channels | 0 | 0 |
| Pending channels | 0 | 0 |

- Alice public key: \`025ba3237e317c891828ff569846ad0b948b2392488fc207d398f5cc4f07803c4c\`
- Bob public key: \`02927ccdb3a905a7c2caef5a32d0ac69531a1741773145cac1a21b3116986f8375\`

Both nodes reported support for Channel V2.

The nodes had different public keys and funding lock
scripts. Their databases and private keys were kept
outside the Git repository.

At this stage, both nodes were running, but no payment
channel had been opened.

### What I Learned

The node information showed that Alice and Bob had
separate identities even though they were running
on the same Codespaces machine.

Having connected peers does not necessarily mean
that a payment channel is ready. Both nodes had
two peers but no active channels.

### Evidence

- [Fiber installation](./1_fiber_setup/1_fiber_installed.png)
- [Alice node information](./1_fiber_setup/2_alice_node.png)
- [Bob node information](./1_fiber_setup/3_bob_node.png)
- [Installation script](./1_fiber_setup/install-fiber.sh)
- [Node setup script](./1_fiber_setup/setup-nodes.sh)

## 4. Exercise 02: Connect Peers and Open Channel

### What I Did

I connected Bob to Alice through Alice's local P2P
port and checked the connected peers on both nodes.

I used CCC to convert each node's funding lock script
into a CKB Testnet address and query its live cells.

Both addresses initially had zero CKB. I used the
Testnet faucet to fund each address with 10,000 CKB.

I then opened a private payment channel from Alice
to Bob with a funding amount of 400 CKB.

After opening the channel, I checked its state and
balances from both nodes.

My first attempt to verify the funding transaction
through the public CKB RPC returned HTTP 403 Forbidden.
I changed the verification script to use
CCC's ClientPublicTestnet and queried the transaction
again.

### Result

- Alice funding address capacity before opening: 10,000 CKB
- Bob funding address capacity before opening: 10,000 CKB
- Requested funding amount: 400 CKB
- Channel type: private, bidirectional
- Funding transaction status: committed
- Block height: 23,230,394
- Channel state: ChannelReady

Channel ID:

`0xd2305e0e2ccfbf0d4695bbcd05f9edc96faa135d57ec6ad7549be015f29bb5bc`

Funding transaction:

`0x06c029fc7a36473288272a64e15fb9fc8a410cc76dd7147db1f01710424bce88`

| Node | Available channel balance |
| --- | ---: |
| Alice | 300 CKB |
| Bob | 0 CKB |

Both nodes reported the same channel ID and
matching local and remote balances.

No off-chain payment had been made yet.

### What I Learned

Opening a channel requires more than connecting
two peers. The funding transaction must also be
confirmed on CKB.

I requested 400 CKB when opening the channel,
but Alice's available channel balance was 300 CKB.

The channel balance shown by Fiber is therefore
different from the initial wallet capacity and
the requested funding amount.

I also used CCC again when my direct RPC request
failed with HTTP 403.

### Evidence

- [Connected peers](./2_payment_channel/1_peers_connected.png)
- [Funding addresses](./2_payment_channel/2_funding_addresses.png)
- [Funded balances](./2_payment_channel/3_funded_balances.png)
- [Opened channel](./2_payment_channel/4_open_channel.png)
- [Committed funding transaction](./2_payment_channel/5_funding_tx_committed.png)
- [Peer connection script](./2_payment_channel/connect-peers.sh)
- [Funding query script](./2_payment_channel/check-funding.sh)
- [Channel opening script](./2_payment_channel/open-channel.sh)
- [Channel status script](./2_payment_channel/check-channel.sh)
- [Funding verification script](./2_payment_channel/verify-funding.sh)

## 5. Exercise 03: Invoice and Off-chain Payment

### What I Did

With the channel ready, I created a 1 CKB Testnet
invoice on Bob's node and paid it from Alice.

I used the Fiber RPC methods new_invoice,
send_payment, get_payment and get_invoice.

I checked the payment status on Alice, the invoice
status on Bob, and the channel balances on both nodes.

### Result

- Payment amount: 1 CKB
- Sender: Alice
- Receiver: Bob
- Payment status: Success
- Invoice status: Open -> Paid
- Payment fee: 0 CKB
- Channel state: ChannelReady

Payment hash:

`0x9a73ccb81278a803b16e8d3a03045d860d90af6c041f2229a78d0ec3a7b3852b`

| Node | Before payment | After payment |
| --- | ---: | ---: |
| Alice | 300 CKB | 299 CKB |
| Bob | 0 CKB | 1 CKB |

### What I Learned

Unlike the CKB transfers I made in Week 1,
this payment changed the balances inside an
existing payment channel.

I could check the result from both sides:
Alice reported a successful payment and Bob's
invoice changed from Open to Paid.

The channel remained available after the payment.

### Evidence

- [Off-chain payment](./3_offchain_payment/1_offchain_payment.png)
- [Payment script](./3_offchain_payment/payment.sh)

## 6. Exercise 04: Close Channel and Verify Settlement

### What I Did

After completing the 1 CKB payment, I used the
shutdown_channel RPC method to close the channel
from Alice's node.

I set force to false so that Alice and Bob could
close the channel cooperatively.

Both nodes initially reported ShuttingDown.
The closing transaction hash was not available
at that point.

I ran the status check again and used CCC to
verify the closing transaction on CKB Testnet.

### Result

- Closing method: cooperative close
- Alice channel state: Closed
- Bob channel state: Closed
- Closing transaction status: committed
- Block height: 23,230,753

Closing transaction:

`0xa4290c54de69badc0bf00a492b1c69302483b5d802abd4608ee6f74c1d0d2a8e`

Both nodes reported the channel as closed, and
the closing transaction was confirmed on CKB Testnet.

I did not separately calculate the closing fee
or inspect the settlement output amounts.

### What I Learned

Closing the channel was not immediate. I first
saw ShuttingDown on both nodes and had to check
again before the closing transaction was confirmed.

This completed the channel lifecycle I tested:
opening, funding, off-chain payment and closing.

### Evidence

- [Closed channel and settlement transaction](./4_close_channel/1_channel_closed.png)
- [Channel closing script](./4_close_channel/close-channel.sh)

## 7. Problems I Ran Into

My first funding transaction verification failed
with HTTP 403 when I queried the public CKB RPC
directly through Python.

I switched to CCC's ClientPublicTestnet, which
allowed me to retrieve the transaction status
and block height.

I also had to wait for the funding and closing
transactions to be confirmed before recording
their final results.

## 8. References

- [CKBuilder Handbook](https://docs.google.com/document/d/1aFHXU1ZL1MyIbBAIVRjG6stqdWwPUPyHV90O1QNwY-M/edit)
- [Fiber Network Documentation](https://www.fiber.world/docs)
- [Fiber Native Node Setup](https://www.fiber.world/docs/quick-start/run-a-node/rust)
- [Fiber v0.10.1 Release](https://github.com/nervosnetwork/fiber/releases/tag/v0.10.1)
- [Fiber v0.10.1 RPC Documentation](https://github.com/nervosnetwork/fiber/blob/v0.10.1/crates/fiber-lib/src/rpc/README.md)
- [CCC Documentation](https://docs.ckbccc.com/)
- [CKB Testnet Faucet](https://faucet.nervos.org/)
- [Longdevbf Week 3 Reference](https://github.com/longdevbf/CKBuilders/blob/master/week03/week03_report.md)
