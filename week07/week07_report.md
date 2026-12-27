# CKB Weekly Report - Week 7

**Participant:** g1BSsQ

**Practice date:** 27 December 2026

**Topic:** Simple UDT and Token Validation

## 1. Summary

This week I continued working with CKB
smart contracts in Rust.

I implemented a simple UDT type script
and tested token issuance, transfers,
splitting, merging and burning.

I also tested invalid transactions and
used CKB Debugger to replay successful
and failed transactions.

| Exercise | Result |
| --- | --- |
| 01. Simple UDT Type Script | Built and tested |
| 02. Token Issuance | 2 tests passed |
| 03. Token Operations | 3 tests passed |
| 04. Invalid Transactions | 6 tests passed |
| 05. Transaction Debugging | Valid and invalid transactions replayed |

All 12 Rust tests passed.

## 2. Environment

- GitHub Codespaces (Linux)
- Rust and Cargo
- RISC-V target
- ckb-std (1.1)
- ckb-testtool (1.1)
- CKB Debugger 1.1.1
- Make
- Local mock transactions

I reused the build configuration and
development tools from Week 6 in a
separate Week 7 workspace.

## 3. Exercise 01: Build a Simple UDT Type Script

### What I Did

I created a new Rust contract called
sudt in the Week 7 workspace.

The contract stores token amounts as
16-byte little-endian unsigned integers
and uses a 32-byte owner lock hash
as its script arguments.

I used GroupInput and GroupOutput to
collect the token amounts belonging
to the same type script.

The contract checks the transaction
inputs for the owner lock hash.

When no matching owner lock is present,
the total output amount cannot exceed
the total input amount.

I compiled the contract using make
and tested a transfer of 100 tokens
from Alice to Bob.

### Result

| Property | Value |
| --- | --- |
| Binary | build/release/sudt |
| Architecture | RISC-V 64-bit |
| Owner mode | false |
| Input amount | 100 |
| Output amount | 100 |
| Execution cycles | 31269 |
| Test result | Passed |

### What I Learned

A UDT type script can validate the
total token amount across multiple
cells rather than storing balances
in a single contract account.

The lock script controls access to
a cell, while the type script checks
the token rules.

### Evidence

- [Basic transfer](./evidence/1_sudt_basic_transfer.png)
- [Contract source](./ckb-rust-script/contracts/sudt/src/main.rs)

## 4. Exercise 02: Token Issuance and Owner Authorization

### What I Did

I created two mock transactions for
token issuance.

The first transaction contained an
input cell with the owner lock.

The second transaction contained an
input cell with a different lock.

Both transactions attempted to create
1000 tokens without consuming an
existing token cell.

### Result

| Property | Authorized mint | Unauthorized mint |
| --- | --- | --- |
| Owner mode | true | false |
| Input amount | 0 | 0 |
| Output amount | 1000 | 1000 |
| Validation | Accepted | Rejected |
| Error code | None | 5 |

The authorized mint consumed 29783
cycles.

The unauthorized mint was rejected
with error code 5.

Both tests passed.

### What I Learned

The presence of an input with the
matching owner lock hash allows the
contract to authorize token issuance.

Without that input, creating new
tokens violates the amount validation
rule.

### Evidence

- [Token issuance tests](./evidence/2_token_issuance.png)

## 5. Exercise 03: Token Transfer, Split and Merge

### What I Did

I created transactions with different
numbers of input and output token cells.

The tests covered splitting 100 tokens
into two cells, merging two token cells
and reducing the total token amount.

None of these transactions used the
owner lock.

### Result

| Operation | Input | Output | Cycles |
| --- | --- | --- | --- |
| Split | 100 | 40 + 60 | 32453 |
| Merge | 40 + 60 | 100 | 33440 |
| Burn | 100 | 70 | 31241 |

All three transactions were accepted.

Splitting and merging preserved the
total amount of tokens.

The burn transaction reduced the total
amount by 30 tokens.

### What I Learned

Token amounts can be distributed
across multiple cells using the same
UDT type script.

The contract validates their combined
amount rather than requiring the same
number of input and output cells.

Burning tokens is allowed because
the output amount is lower than
the input amount.

### Evidence

- [Token operations](./evidence/3_token_operations.png)

## 6. Exercise 04: Invalid Transaction Validation

### What I Did

I added six tests for invalid
transactions.

The tests checked malformed script
arguments, incorrect cell data length,
integer overflow and unauthorized
increases in token amounts.

The tests used checked_add when
collecting token amounts and compared
the returned validation errors with
the expected error codes.

### Result

| Invalid condition | Error code | Result |
| --- | --- | --- |
| Incorrect argument length | 2 | Rejected |
| Incorrect input data length | 3 | Rejected |
| Incorrect output data length | 3 | Rejected |
| Input amount overflow | 4 | Rejected |
| Output amount overflow | 4 | Rejected |
| Increase from 100 to 101 tokens | 5 | Rejected |

All six negative tests passed.

Each transaction was rejected with
the expected error code.

### What I Learned

Checking the token amount alone is
not sufficient.

The script also needs to validate
the data format and prevent integer
overflow when adding token amounts.

Returning distinct error codes makes
it possible to check why a transaction
was rejected.

### Evidence

- [Invalid transaction tests](./evidence/4_invalid_transactions.png)

## 7. Exercise 05: Debug and Verify UDT Transactions

### What I Did

I extended the Rust tests to export
mock transactions using context.dump_tx().

I saved a valid transfer and an invalid
transfer as JSON test vectors.

I then replayed both transactions with
CKB Debugger, selecting the type script
of the first input cell.

    ckb-debugger -f tests/test-vectors/sudt_valid.json --script input.0.type

    ckb-debugger -f tests/test-vectors/sudt_invalid.json --script input.0.type

### Result

| Property | Valid transaction | Invalid transaction |
| --- | --- | --- |
| Input amount | 100 | 100 |
| Output amount | 100 | 101 |
| Run result | 0 | 5 |
| Execution cycles | 29162 | 30761 |
| Validation | Accepted | Rejected |

The debugger reproduced the validation
results from the Rust tests.

I also ran the complete Rust test
suite after exporting the transactions.

    cargo fmt --all -- --check
    cargo test -p tests --quiet

The final test result was 12 passed
and 0 failed.

### What I Learned

Exported mock transactions can be
replayed independently of the Rust
test suite.

The debugger can execute an individual
type script and display its return
code, logs and cycle consumption.

Its cycle count may differ from the
complete transaction verification
performed by ckb-testtool.

### Evidence

- [Transaction debugging](./evidence/5_transaction_debugging.png)
- [Complete test results](./evidence/6_all_tests.png)
- [Valid transaction](./ckb-rust-script/tests/test-vectors/sudt_valid.json)
- [Invalid transaction](./ckb-rust-script/tests/test-vectors/sudt_invalid.json)
- [Rust test source](./ckb-rust-script/tests/src/tests.rs)

## 8. Problems I Ran Into

The final Cargo test command reported
an unused dependency warning for
ckb-testtool.

The dependency is used in the test
module, which is enabled only during
test compilation.

Cargo suggested moving it to
dev-dependencies.

The warning did not prevent the
tests from completing. All 12 tests
passed.

## 9. Current Limitations

The contract is a learning
implementation based on Simple UDT
validation rules.

It requires exactly 16 bytes of token
data and exactly 32 bytes of script
arguments.

The tests use mock cells and the
ALWAYS_SUCCESS lock. Real wallet
signatures and transaction signing
were not tested.

The contract has not been deployed
to Testnet or Mainnet.

The test results cover the cases
described in this report and do not
establish production-level security.

## 10. References

- [CKBuilder Handbook](https://docs.google.com/document/d/1aFHXU1ZL1MyIbBAIVRjG6stqdWwPUPyHV90O1QNwY-M/edit)
- [RFC 0025 - Simple UDT](https://nervosnetwork.github.io/rfcs/rfcs/0025-simple-udt/0025-simple-udt.html)
- [CKB Script Development - Class 3: UDT](https://docs.nervos.org/docs/script-course/intro-to-script-3)
- [Simple UDT Rust Example](https://docs-new.nervos.org/docs/script/rust/rust-example-sudt-script)
- [CKB Rust SDK](https://github.com/nervosnetwork/ckb-std)
- [CKB Testtool](https://github.com/nervosnetwork/ckb-testtool)
- [CKB Standalone Debugger](https://github.com/nervosnetwork/ckb-standalone-debugger)
