# CKB Weekly Report - Week 4

**Participant:** g1BSsQ

**Practice date:** 3 December 2026

**Environment:** GitHub Codespaces (Linux), Next.js, CCC, CKB Testnet

## 1. Summary

This week I worked on a small application called
DOB Studio using the CKB development tools from
the previous weeks.

I reused the wallet connection from Week 2 and
extended the application to create, display and
transfer digital objects using the Spore Protocol.

| Exercise | Result |
| --- | --- |
| 01. Setup DOB Studio | Ran the application and connected MetaMask on Testnet |
| 02. Mint DOB | Created a Spore containing a 271-byte PNG image |
| 03. Query and Display DOB | Retrieved and displayed the image directly from CKB |
| 04. Transfer DOB | Transferred the Spore to another wallet and verified the ownership change |

The application is available in [dob-studio](./dob-studio/).

## 2. Environment

- GitHub Codespaces running Linux
- CKB Public Testnet
- Next.js and React
- TypeScript
- CSS
- @ckb-ccc/connector-react
- @ckb-ccc/spore v1.6.17
- MetaMask with two accounts
- Node.js and npm

The application runs on port 3002 in Codespaces.

It uses CCC to query blockchain data and interact
with the connected wallet. No database or server-side
wallet is required for the implemented features.

## 3. Exercise 01: Setup DOB Studio

### What I Did

I reused the mini dApp from Week 2 as the starting
point for DOB Studio.

I copied the existing application into a separate
project for Week 4, kept the CCC wallet provider,
and updated the application name and interface.

I ran the Next.js development server and connected
MetaMask through CCC.

### Result

The application displayed the Testnet address,
CKB balance, live cells and combined cell capacity.

The connected wallet initially had no CKB or
live cells.

| Wallet information | Value |
| --- | ---: |
| CKB balance | 0 CKB |
| Live cells | 0 |
| Cells with type script | 0 |
| Combined cell capacity | 0 CKB |

### What I Learned

The wallet connection and blockchain query code
from Week 2 could be reused in another application
without setting up the integration again.

Connecting a wallet does not require the wallet
to have CKB, but creating a transaction requires
sufficient capacity and transaction fees.

### Evidence

- [Application running](./evidence/1_app_running.png)
- [MetaMask connected](./evidence/2_wallet_connected.png)
- [Application page](./dob-studio/app/page.tsx)
- [CCC provider](./dob-studio/app/providers.tsx)

## 4. Exercise 02: Mint DOB

### What I Did

I funded the connected wallet through the CKB
Testnet faucet before creating a DOB.

After receiving 10,000 CKB, I added an image
upload component to the application.

I used the Spore SDK to build the minting
transaction with the selected image.

The transaction was completed with sufficient
input capacity and fees, then signed through
MetaMask and submitted to CKB Testnet.

The test image was a small PNG file named
dob-sample.png, containing 271 bytes.

### Result

The minting transaction was committed.

Spore ID:

`0x09d65c57e102ed25bd8fc71275f1b73cbead44cde463aace07c2a7effc0fe421`

| Wallet information | Before mint | After mint |
| --- | ---: | ---: |
| CKB balance | 10000 CKB | 9567.9997516 CKB |
| Live cells | 1 | 2 |
| Cells with type script | 0 | 1 |
| Combined cell capacity | 10000 CKB | 9999.9997516 CKB |

- Content type: image/png
- Content size: 271 bytes
- Transaction status: committed
- Spore cell capacity: 432 CKB
- Transaction fee: 0.0002484 CKB, calculated from the observed capacity difference

The Spore capacity was later confirmed directly
by querying the live cell in Exercise 03.

### What I Learned

Creating a DOB requires capacity to store its
content and the associated cell structure on CKB.

The difference between the available CKB balance
and the combined cell capacity is important.

The 432 CKB held in the Spore cell was not
spent as a transaction fee. It remained part
of the cell containing the digital object.

### Evidence

- [Wallet funded through the faucet](./evidence/3_wallet_funded.png)
- [Committed minting transaction](./evidence/4_dob_minted.png)
- [Create DOB component](./dob-studio/app/create-dob.tsx)

## 5. Exercise 03: Query and Display DOB

### What I Did

I added a My DOBs section to retrieve Spores
owned by the connected wallet.

I used findSporesBySigner from the Spore SDK
to query the cells and their decoded content.

The application converts the PNG content into
a format that can be displayed in the browser.

It also shows the Spore ID, content type,
content size, cell capacity and owner address.

### Result

The application found one DOB owned by the
connected wallet.

| Property | Value |
| --- | --- |
| DOB count | 1 |
| Content type | image/png |
| Content size | 271 bytes |
| Cell capacity | 432 CKB |
| Spore ID | Same as Exercise 02 |
| Owner | Original MetaMask account |

The displayed image matched the PNG used
during the minting transaction.

The image was retrieved from blockchain data,
rather than from the original local file.

### What I Learned

The Spore data and ownership information can
be retrieved directly from CKB.

The type script identifies the digital object,
while the lock script determines the conditions
required to spend its cell.

A separate image server is not needed to display
the PNG stored in this Spore.

### Evidence

- [DOB retrieved from CKB](./evidence/5_dob_verified.png)
- [My DOBs component](./dob-studio/app/my-dobs.tsx)

## 6. Exercise 04: Transfer DOB and Verify Ownership

### What I Did

I added a transfer function to the My DOBs
section using transferSpore from the Spore SDK.

I used a second MetaMask account as the recipient.

The transfer transaction was signed by the
original owner and submitted to CKB Testnet.

After confirmation, I connected the recipient
account and queried its DOBs.

I also ran a separate verification script using
CCC to inspect the transfer transaction and
compare the original and new Spore cells.

### Result

Transfer transaction:

`0x545a142139c4f7ca840840a2eb7693ff1aa8b4f806e729abf0b20322f3da94fb`

| Verification | Result |
| --- | --- |
| Transaction status | committed |
| Original cell | spent |
| New cell | live |
| Spore ID | unchanged |
| Spore data | unchanged |
| Ownership | changed |
| New cell capacity | 432 CKB |

The recipient wallet displayed the same image
and Spore ID after the transfer.

Its wallet information showed:

| Wallet information | Value |
| --- | ---: |
| CKB balance | 0 CKB |
| Live cells | 1 |
| Cells with type script | 1 |
| Combined cell capacity | 432 CKB |
| DOB count | 1 |

The verification script confirmed that the
original cell had been spent and that the new
cell had a different owner.

### What I Learned

Transferring a DOB on CKB does not modify the
original cell in place.

The transaction consumes the previous cell and
creates a new cell with a different ownership
lock while preserving the Spore identity
and content.

This is a practical example of the CKB Cell
Model studied in Week 1.

The recipient did not need an existing CKB
balance to receive this DOB.

### Evidence

- [Committed transfer transaction](./evidence/6_dob_transferred.png)
- [DOB in the recipient wallet](./evidence/7_new_owner_verified.png)
- [On-chain transfer verification](./evidence/8_transfer_verified.png)
- [Transfer DOB component](./dob-studio/app/transfer-dob.tsx)
- [Transfer verification script](./dob-studio/scripts/verify-transfer.mjs)

## 7. Problems I Ran Into

While checking the application with TypeScript,
I encountered error TS2737:

BigInt literals are not available when targeting
lower than ES2020.

I first tried changing the TypeScript target
to ES2020, but the same error remained.

I replaced the 0n literal with BigInt(0)
in the wallet capacity calculation.

Both expressions represent the same BigInt
value. The underlying cause of the persistent
target error was not investigated further.

Another important distinction was between
available CKB balance and combined cell capacity.

After minting, the available balance decreased
by more than the transaction fee because
432 CKB was held in the newly created Spore cell.

## 8. Current Limitations

DOB Studio is a small Testnet application.

It currently supports:

- Wallet connection
- Minting small PNG images
- Querying owned DOBs
- Displaying on-chain image content
- Transferring DOBs

Image uploads are limited to 2048 bytes in
the current interface. This is an application
limit, not a general Spore Protocol limit.

The application does not yet support marketplace
listings, purchase transactions or smart contracts
for enforcing sale conditions.

It has not undergone a production security review.

## 9. References

- [CKBuilder Handbook](https://docs.google.com/document/d/1aFHXU1ZL1MyIbBAIVRjG6stqdWwPUPyHV90O1QNwY-M/edit)
- [CCC Documentation](https://docs.ckbccc.com/)
- [CCC Spore SDK](https://www.npmjs.com/package/@ckb-ccc/spore)
- [Spore Protocol Documentation](https://docs.spore.pro/)
- [Spore Contracts](https://github.com/sporeprotocol/spore-contract)
- [Next.js Documentation](https://nextjs.org/docs)
- [CKB Testnet Faucet](https://faucet.nervos.org/)
- [CKB Testnet Explorer](https://testnet.explorer.nervos.org/)
- [My Week 1 Report](../week01/week01_report.md)
- [My Week 2 Report](../week02/week02_report.md)
- [My Week 3 Report](../week03/week03_report.md)
- [Longdevbf Week 4 Reference](https://github.com/longdevbf/CKBuilders/blob/master/week04/week04_report.md)
