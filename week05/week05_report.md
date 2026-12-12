# CKB Weekly Report - Week 5

**Participant:** g1BSsQ

**Practice date:** 12 December 2026

**Environment:** GitHub Codespaces (Linux), Rust,
CKB Debugger, CCC, CKB Testnet

## 1. Summary

This week focused on two parts: developing and
testing CKB scripts in Rust, and extending
DOB Studio from Week 4 with marketplace features.

The Rust exercises covered contract compilation,
script arguments, transaction testing and debugging.

The marketplace exercises used the existing
DEX contract to list, purchase and cancel
DOB orders on CKB Testnet.

| Exercise | Result |
| --- | --- |
| 01. Rust Development Setup | Installed Rust and the RISC-V target |
| 02. Hello World Contract | Built and executed a Rust contract |
| 03. Read Script Arguments | Read script args and passed a transaction test |
| 04. Transaction Debugging | Exported and replayed a mock transaction |
| 05. List DOB for Sale | Created and verified a DEX order cell |
| 06. Buy DOB | Verified an atomic purchase |
| 07. Cancel Listing | Cancelled an order and recovered the DOB |

Projects:

- [Rust scripts](./ckb-rust-script/)
- [DOB Studio](./dob-studio/)

## 2. Environment

### Rust development

| Tool | Version |
| --- | --- |
| Ubuntu | 24.04.5 LTS |
| Architecture | x86_64 |
| Rust | 1.100.1 |
| Cargo | 1.100.1 |
| cargo-generate | 0.26.1 |
| Clang | 18.1.3 |
| LLVM | 18.1.3 |
| GNU Make | 4.3 |
| CKB Debugger | 1.1.1 |
| ckb-std | 1.1.0 |
| ckb-testtool | 1.1.1 |

Installed Rust targets:

- x86_64-unknown-linux-gnu
- riscv64imac-unknown-none-elf

### DOB Studio

- Next.js and React
- TypeScript
- Node.js 24.22.2
- CCC
- @ckb-ccc/spore v1.6.17
- @nervina-labs/ckb-dex v0.7.0
- MetaMask with two accounts
- CKB Public Testnet

The Week 5 application runs on port 3003.
The Week 4 project remains separate.

The marketplace does not require a database
or a server-side private key.

## 3. Exercise 01: Rust Development Setup

### What I Did

The existing Codespaces environment already
included Clang, LLVM, Make and CKB Debugger.

Rust was not installed, so I installed the
stable Rust toolchain using rustup.

I added the RISC-V compilation target and
installed cargo-generate to create projects
from the CKB script template.

### Result

The environment was ready for compiling
CKB scripts and running native Rust tests.

Clang 18 was sufficient for the subsequent
contract builds. Installing LLVM 19 was
not necessary in this environment.

The native x86_64 target is used for host
programs and tests, while the RISC-V target
is used for CKB contracts.

### What I Learned

The RISC-V target is used to compile CKB
contracts, while native Rust tests run on
the x86_64 host.

Clang 18 was sufficient for the builds
performed this week.

### Evidence

- [Rust development environment](./evidence/1_rust_environment.png)

## 4. Exercise 02: Hello World Contract

### What I Did

I created a Rust workspace using
ckb-script-templates and generated
a contract named hello-world.

I added a Hello World debug message
to the program_entry function.

The contract was compiled with make build
and executed using CKB Debugger.

### Result

| Property | Value |
| --- | --- |
| Contract | hello-world |
| Binary format | ELF 64-bit RISC-V |
| Binary size | 21 KB |
| Run result | 0 |
| Execution cycles | 8466 |

The debugger printed both the Hello World
message and the original sample message
from the template.

The result confirmed that Rust source code
could be compiled into a RISC-V executable
and run in the CKB debugging environment.

Returning zero indicates successful script
execution. This example does not enforce
any ownership or spending conditions.

### What I Learned

The Rust contract could be compiled into
a RISC-V binary and executed using
CKB Debugger.

Returning zero indicates successful script
execution. This example does not enforce
spending conditions.

### Evidence

- [Hello World build and execution](./evidence/2_hello_world.png)
- [Hello World source](./ckb-rust-script/contracts/hello-world/src/main.rs)

## 5. Exercise 03: Read Script Arguments

### What I Did

I generated another contract named
simple-print-args.

The contract uses load_script() from ckb-std
to read the currently executing script.

It extracts the raw args data and prints
its length and hexadecimal representation.

I first ran the compiled binary directly
with CKB Debugger, then ran the generated
transaction test using ckb-testtool.

### Result

| Property | Direct execution | Rust test |
| --- | --- | --- |
| Args length | 0 | 1 |
| Args data | [] | [2a] |
| Cycles | 17116 | 17862 |
| Result | Success | Passed |

The direct execution had empty arguments.

The generated Rust test constructed a script
with one byte containing the decimal value 42,
which was displayed as 2a in hexadecimal.

The selected test finished with one passed
and zero failed.

The contract binary was the same, but the
script arguments depended on the execution
context.

### What I Learned

The same contract binary can receive
different script arguments depending on
its execution context.

Direct execution produced empty args,
while the Rust test supplied the byte 2a
through a mock transaction.

### Evidence

- [Script arguments test](./evidence/3_script_args.png)
- [Print Args contract](./ckb-rust-script/contracts/simple-print-args/src/main.rs)
- [Rust test source](./ckb-rust-script/tests/src/tests.rs)

## 6. Exercise 04: Transaction Debugging

### What I Did

I extended test_simple_print_args to export
its mock transaction using context.dump_tx().

The transaction was serialized to JSON and
saved in the test-vectors directory.

I then replayed the same transaction using
CKB Debugger, selecting the lock script
of the first input.

### Result

| Property | Rust test | Debugger replay |
| --- | --- | --- |
| Args length | 1 | 1 |
| Args data | [2a] | [2a] |
| Execution cycles | 17862 | 17862 |
| Result | Passed | 0 |

The exported JSON file was approximately 81 KB.

The debugger replay produced the same argument
data and cycle count as the original Rust test.

The JSON contains the mock transaction and
the related cell data required for execution.

This makes it possible to reproduce a script
execution outside the Rust test itself.

The transaction was not submitted to Testnet.

### What I Learned

The exported transaction JSON allowed
the script execution to be reproduced
outside the Rust test.

Both executions produced the same args
and cycle count. No transaction was
submitted to Testnet.

### Evidence

- [Transaction replay result](./evidence/4_transaction_replay.png)
- [Transaction test vector](./ckb-rust-script/tests/test-vectors/test_simple_print_args.json)

## 7. Exercise 05: List DOB for Sale

### What I Did

I copied DOB Studio from Week 4 into Week 5
and installed the CKB DEX SDK.

Before creating a listing, I checked the
existing DOB, the seller's available capacity
and the current DEX deployment on Testnet.

The SDK's original DEX cell dependency differed
from the current live deployment.

The seller initially had no available CKB
outside the Spore cell. I funded the seller
account with 10000 CKB from the Testnet faucet.

I used buildMakerTx() to construct an unsigned
listing transaction and checked its order output
before integrating the feature into DOB Studio.

The transaction was signed using MetaMask
and submitted to Testnet.

### Result

The existing DOB from Week 4 was reused.

Spore ID:

`0x09d65c57e102ed25bd8fc71275f1b73cbead44cde463aace07c2a7effc0fe421`

Listing transaction:

`0x9ef5457edea42aab1f00f885288260eee8c10b5c672b856370dd06dfcf5da14a`

| Property | Value |
| --- | --- |
| Original Spore capacity | 432 CKB |
| Displayed sale price | 600 CKB |
| SDK listing package | 70 CKB |
| DEX order capacity | 503 CKB |
| Order value | 670 CKB |
| Estimated listing fee | 0.0000189 CKB |
| Transaction inputs | 2 |
| Transaction outputs | 2 |
| Transaction status | committed |

The order capacity was 503 CKB rather than
the initially expected 502 CKB.

The SDK adds 1 CKB above the calculated
minimum NFT cell capacity.

The listing fee above is the SDK estimate
recorded before signing, not a separately
verified final transaction fee.

The verification script confirmed that:

- The original Spore cell was spent.
- The new DEX order cell was live.
- The DEX lock matched the expected script.
- The seller encoded in the order was correct.
- The Spore type script and data were unchanged.

The DOB was now locked by the DEX contract,
rather than directly by the seller's wallet.

The seller and payment conditions were encoded
in the DEX lock arguments.

### What I Learned

Listing a DOB changes its ownership lock
to the DEX lock, which contains the seller
and payment conditions.

The capacity added to the order cell is
different from the transaction fee.

The SDK's capacity calculation includes
1 CKB above the calculated minimum.

### Evidence

- [DEX preflight check](./evidence/5_dex_preflight.png)
- [Unsigned listing transaction](./evidence/6_listing_transaction.png)
- [Committed listing](./evidence/7_dob_listed.png)
- [On-chain listing verification](./evidence/8_listing_verified.png)
- [Listing component](./dob-studio/app/list-dob.tsx)
- [Listing API](./dob-studio/app/api/list/route.ts)
- [Verification script](./dob-studio/scripts/verify-listing.mjs)

## 8. Exercise 06: Buy DOB

### What I Did

I added a marketplace interface that reads
a live order using its listing transaction hash.

The application obtains the seller, Spore ID,
price and order capacity from blockchain data.

I used buildTakerTx() to construct the purchase
transaction.

The SDK's old DEX cell dependency was replaced
with the current live deployment resolved
through its Type ID.

The transaction was checked before signing,
including its inputs, seller payment, DOB
output and estimated fee.

Account 1 purchased the DOB from Account 2
using MetaMask.

### Result

Purchase transaction:

`0xbac622ff6b531d29c7150123b18f07815be1d61250ab1ed8c61315d2c9ea8ae8`

| Property | Verified value |
| --- | --- |
| Sale price | 600 CKB |
| Seller payment output | 670 CKB |
| Order cell capacity | 503 CKB |
| Purchased DOB capacity | 433 CKB |
| Buyer available CKB debit | 600.00001976 CKB |
| Transaction fee | 0.00001976 CKB |
| Transaction status | committed |

The 70 CKB difference between the order cell
and the purchased DOB cell was released during
the purchase.

The buyer's available CKB debit was:

    670 - (503 - 433) + 0.00001976
    = 600.00001976 CKB

The seller received a 670 CKB payment output.
This includes capacity released from the order
and should not be interpreted as 670 CKB of
profit.

The verification script confirmed that the
DEX order cell was consumed and a new Spore
cell was created under the buyer's lock.

The seller received the required payment in
the same committed transaction.

The Spore type script and content were unchanged.

This verified the atomic settlement of the
purchase: the payment and transfer of the DOB
occurred within one transaction.

### What I Learned

The purchase transaction included both
the seller payment and the DOB ownership
change.

The buyer's available CKB decreased by
600 CKB plus the transaction fee.

The seller payment output also included
capacity associated with the order.

### Evidence

- [Committed DOB purchase](./evidence/9_dob_purchased.png)
- [Atomic settlement verification](./evidence/10_purchase_verified.png)
- [Marketplace component](./dob-studio/app/order-dob.tsx)
- [Marketplace API](./dob-studio/app/api/order/route.ts)
- [Purchase verification script](./dob-studio/scripts/verify-purchase.mjs)

## 9. Exercise 07: Cancel Listing

### What I Did

After purchasing the DOB, Account 1 listed
the same object for sale again.

I extended the existing marketplace API
and interface to support cancellation.

The application displays Cancel Listing
when the connected address matches the
seller encoded in the order.

The unsigned cancellation transaction is
built using buildCancelTx().

The transaction was signed by Account 1
and submitted to Testnet.

### Result

Cancellation transaction:

`0x3ff4cb94bdd8c0ab2fe00a6377be38c2eaf4ff6b5c4551049bcbfaf052cb5ec5`

| Property | Verified value |
| --- | --- |
| Order cell capacity | 503 CKB |
| Returned DOB capacity | 433 CKB |
| Released capacity | 70 CKB |
| Wallet credit | 69.99998146 CKB |
| Transaction fee | 0.00001854 CKB |
| Transaction status | committed |

The released capacity minus the transaction
fee matched the increase in available CKB:

    70 - 0.00001854 = 69.99998146 CKB

The DEX order cell was spent and the
returned DOB cell was live.

The returned cell had the original seller's
lock and the same Spore type script and data.

The cancellation script also checked the
wallet credit against the released capacity
and actual transaction fee.

At the end of the exercise, the DOB was
owned by Account 1 again.

### What I Learned

Cancelling a listing consumes the order
cell and returns the DOB to the seller.

The cancellation released 70 CKB of
capacity, minus the transaction fee.

The DOB retained its original Spore ID
and content.

### Evidence

- [Committed cancellation](./evidence/11_listing_cancelled.png)
- [On-chain cancellation verification](./evidence/12_cancellation_verified.png)
- [Cancellation verification script](./dob-studio/scripts/verify-cancellation.mjs)

## 10. Problems I Ran Into

### Missing Rust tools

Rust and cargo-generate were not available
in the original Codespaces environment.

Installing Rust through rustup, adding the
RISC-V target and installing cargo-generate
resolved this.

A later warning about rustfmt was resolved
by installing the rustfmt component.

### Duplicate entry point

Running cargo test across the workspace
produced the linker error:

    duplicate symbol: _start

The no_std contract was being built as a
native test executable.

Running the tests package separately
resolved the error:

    cargo test -p tests test_simple_print_args -- --nocapture

The contracts are compiled for RISC-V,
while the tests run on the native host.

### Missing transaction JSON

The transaction test initially passed,
but the JSON file was not created.

The dump_tx code had been added to
test_hello_world instead of
test_simple_print_args.

Moving the code into the correct test
resolved the issue.

### DEX SDK module import

The DEX SDK failed to load using its ESM
entry point on Node.js 24.22.2.

The error was:

    ERR_UNSUPPORTED_DIR_IMPORT

Using the CommonJS entry point resolved
the import error.

The Next.js server configuration was also
updated to externalize the DEX package.

### Old DEX cell dependency

The SDK referenced a different deployment
cell from the current live DEX contract.

I used the Type ID from the original
deployment to find the current cell.

The old cell dependency was replaced with
the current live cell before signing the
purchase and cancellation transactions.

### Insufficient listing capacity

The first attempt to build a listing failed:

    NoLiveCellException: The address has no empty cells

The seller owned a Spore with 432 CKB
capacity but had no available plain CKB cells.

After funding the seller with Testnet CKB,
the transaction builder succeeded.

### NFT capacity difference

The listing package was 70 CKB, but the
order capacity increased from 432 to
503 CKB.

The SDK's capacity calculation includes
an additional 1 CKB above the minimum.

The purchase and cancellation transactions
returned a DOB with 433 CKB capacity.

Their actual capacity changes were checked
from the committed transactions.

## 11. Current Limitations

The Rust contracts are introductory examples.
They print information but do not implement
a real asset-protection rule.

Neither Rust contract has been deployed
to CKB Testnet.

The marketplace uses an existing DEX contract.
No new marketplace contract was written
or deployed in this exercise.

The marketplace currently supports lookup
by listing transaction hash rather than
a full order discovery interface.

It depends on the DEX SDK and the
availability of its Testnet deployment.

The successful transactions demonstrate
the tested workflow, but do not establish
production-level security or correctness
for every possible order.

The verification scripts checked live
cells at the time of each exercise.
Earlier listing and purchase cells may
no longer be live after subsequent
transactions.

## 12. References

- [CKBuilder Handbook](https://docs.google.com/document/d/1aFHXU1ZL1MyIbBAIVRjG6stqdWwPUPyHV90O1QNwY-M/edit)
- [Nervos Rust Quick Start](https://docs.nervos.org/docs/script/rust/rust-quick-start)
- [CKB Script Templates](https://github.com/cryptape/ckb-script-templates)
- [CKB-STD](https://github.com/nervosnetwork/ckb-std)
- [CKB-Testtool](https://github.com/nervosnetwork/ckb-testtool)
- [CKB DEX SDK](https://github.com/nervina-labs/ckb-dex-sdk)
- [DEX SDK capacity calculation](https://github.com/nervina-labs/ckb-dex-sdk/blob/master/src/order/helper.ts)
- [CCC Documentation](https://docs.ckbccc.com/)
- [Spore Protocol](https://docs.spore.pro/)
- [CKB Testnet Explorer](https://testnet.explorer.nervos.org/)
- [My Week 4 Report](../week04/week04_report.md)
- [Longdevbf Week 5 Reference](https://github.com/longdevbf/CKBuilders/blob/master/week05/week05_report.md)
