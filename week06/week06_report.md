# CKB Weekly Report - Week 6

**Participant:** g1BSsQ

**Practice date:** 19 December 2026

**Environment:** GitHub Codespaces (Linux), Rust,
CKB Testtool, CKB Debugger, Python

## 1. Summary

This week focused on CKB script validation
and Rust smart contracts.

I extended the Rust workspace from Week 5
with a Counter Type Script that validates
cell data and state transitions.

The exercises covered valid and invalid
transactions, transaction replay, Molecule
serialization, script hashing and Type ID
validation.
The final test run completed with 13 passed and 0 failed.

| Exercise | Result |
| --- | --- |
| 01. Build and Validate a Counter Type Script | Passed three valid transaction tests |
| 02. Test Invalid State Transitions | Passed eight rejection tests |
| 03. Debug Successful and Failed Transactions | Exported and replayed two mock transactions |
| 04. Molecule Serialization and Script Hash | Matched Rust and Python script hashes |
| 05. Type ID Creation and Validation | Verified four Type ID cases in one test |

Project:

- [Rust scripts](./ckb-rust-script/)

## 2. Environment

I reused the Rust development workspace
from Week 5 in GitHub Codespaces.

The contracts were compiled for the RISC-V
target, while the transaction tests ran
on the native host.

The tools and libraries used this week
included:

- Rust and Cargo
- Clang and GNU Make
- ckb-std
- ckb-testtool 1.1.1
- CKB Debugger
- ckb-hash
- Python 3

The exercises used local mock transactions.
No transaction was submitted to CKB Testnet.

## 3. Exercise 01: Build and Validate a Counter Type Script

### What I Did

I reused the Rust workspace from Week 5
and replaced the previous example contracts
with a contract named counter.

The contract uses load_cell_data() from
ckb-std to read cells belonging to the
current type script group.

The counter value is stored as an unsigned
64-bit integer using eight bytes in
little-endian format.

The contract checks the following conditions:

- Initialization requires one output with value 0.
- An update requires one input and one output.
- The new value must equal the previous value plus 1.
- Invalid data lengths, overflow and invalid cell counts are rejected.

I compiled the contract and constructed
three mock transactions using ckb-testtool.

### Result

| Transaction | Execution cycles | Result |
| --- | ---: | --- |
| Initialize counter at 0 | 12563 | Passed |
| Update from 0 to 1 | 14579 | Passed |
| Update from 5 to 6 | 14582 | Passed |

All three tests passed.

The contract printed the initial value
or the previous and updated values during
successful execution.

### What I Learned

The type script can validate cell data
from both the input and output script groups.

Unlike the print-args example from Week 5,
the Counter contract returns an error when
a transaction does not satisfy its rules.

### Evidence

- [Counter validation](./evidence/1_counter_validation.png)
- [Counter contract](./ckb-rust-script/contracts/counter/src/main.rs)
- [Rust test source](./ckb-rust-script/tests/src/tests.rs)

## 4. Exercise 02: Test Invalid State Transitions

### What I Did

I extended the transaction tests to cover
invalid counter initialization and updates.

The tests use assert_error_eq! to check
that each transaction fails with the
expected script validation error.

I also tested malformed cell data, integer
overflow, cell destruction and transactions
with multiple counter outputs.

### Result

| Invalid transaction | Expected error code | Result |
| --- | ---: | --- |
| Initialize counter at 5 | 4 | Passed |
| Update from 5 to 8 | 5 | Passed |
| Update from 5 to 5 | 5 | Passed |
| Update from 5 to 4 | 5 | Passed |
| Update from u64::MAX to 0 | 6 | Passed |
| Output data containing four bytes | 3 | Passed |
| Destroy counter without a counter output | 2 | Passed |
| Create two counter outputs | 2 | Passed |

All eight rejection tests passed.

At this stage, the test suite finished
with 11 passed and zero failed, including
the three valid transaction tests from
Exercise 01.

A passed rejection test means that the
transaction was rejected with the expected
error code, not that the transaction itself
was accepted.

### What I Learned

The contract can reject invalid state
transitions even when the transaction
uses a valid lock script in the mock environment.

Checking the exact validation error makes
it possible to distinguish different
reasons for transaction failure.

### Evidence

- [Invalid transaction tests](./evidence/2_invalid_transactions.png)
- [Rust test source](./ckb-rust-script/tests/src/tests.rs)

## 5. Exercise 03: Debug Successful and Failed Transactions

### What I Did

I extended the existing transaction tests
to export mock transactions using
context.dump_tx().

Two transactions were saved as JSON files
in the test-vectors directory: a valid
counter update and an invalid update.

I replayed both transactions using
CKB Debugger, selecting the type script
of the first input.

    ckb-debugger -f tests/test-vectors/counter_valid.json --script input.0.type

    ckb-debugger -f tests/test-vectors/counter_invalid.json --script input.0.type

### Result

Both exported JSON files were approximately
63 KB.

| Property | Valid transaction | Invalid transaction |
| --- | --- | --- |
| Run result | 0 | 5 |
| Execution cycles | 12475 | 11848 |
| Validation | Accepted | Rejected |

The valid transaction printed the counter
update from 5 to 6.

The invalid transaction returned error 5,
which is the Counter contract's error code
for an invalid state transition.

The debugger cycle count differs from the
complete transaction test because the
replay selects only the type script of
the first input.

### What I Learned

The exported transaction JSON can be used
to reproduce both successful and failed
script executions outside the Rust tests.

The debugger can execute a selected script
rather than verifying the entire transaction.

### Evidence

- [Transaction export](./evidence/3_transaction_export.png)
- [Transaction debugging](./evidence/3_transaction_debugging.png)
- [Valid transaction test vector](./ckb-rust-script/tests/test-vectors/counter_valid.json)
- [Invalid transaction test vector](./ckb-rust-script/tests/test-vectors/counter_invalid.json)

## 6. Exercise 04: Molecule Serialization and Script Hash

### What I Did

I added a Rust test to read the output type
script from the exported valid transaction.

The test converted the JSON script into
its packed Molecule representation and
calculated its script hash using
calc_script_hash().

I also decoded the serialized bytes back
into a Script and checked that the decoded
script and its hash matched the original.

Separately, I used Python to read the same
transaction JSON, serialize the script
fields and calculate the hash using
Blake2b with a 32-byte digest and the
ckb-default-hash personalization string.

### Result

| Property | Value |
| --- | --- |
| Hash type | 1 (type) |
| Args length | 0 bytes |
| Serialized script size | 53 bytes |
| Rust serialization test | Passed |
| Rust and Python hashes | Matched |

Code hash recorded during the exercise:

`0x5652d895288ae0956a889bb19cc21e94fe8180b1d0cdf5ab9164964a6876b383`

Script hash recorded during the exercise:

`0x3f45e1ecfb16831ee96eb586ed3a63167bf5d4724e96df678879509e7a36f342`

The Rust test finished with one passed
and zero failed.

The Rust and Python implementations
produced the same serialized script and
script hash when reading the same script
from the exported transaction.

### What I Learned

The script hash is calculated from the
serialized Script, which includes the
code hash, hash type and arguments.

Comparing two implementations requires
using the same input script. A script
constructed in a separate mock context
may have a different code hash.

### Evidence

- [Molecule serialization test](./evidence/4_molecule_serialization.png)
- [Python script hash calculation](./evidence/4_script_hash.png)
- [Rust test source](./ckb-rust-script/tests/src/tests.rs)

## 7. Exercise 05: Type ID Creation and Validation

### What I Did

I added a test for the built-in CKB
Type ID script.

The Type ID arguments were calculated
by hashing the serialized first CellInput
followed by the output index encoded as
a little-endian unsigned 64-bit integer.

The test used the native TYPE_ID code hash
with the type hash type.

I constructed transactions to test valid
creation, creation with incorrect arguments,
an update preserving the Type ID and an
attempt to create two outputs with the
same Type ID from one input.

For the update tests, I created a mock
input cell with the same type script and
data as the creation output.

### Result

| Transaction | Cycles / Error code | Result |
| --- | ---: | --- |
| Valid Type ID creation | 1002107 | Accepted |
| Incorrect Type ID creation | -3 | Rejected |
| Update preserving Type ID | 1002107 | Accepted |
| Duplicate Type ID outputs | -2 | Rejected |

Type script hash recorded in the final test:

`0xf88410478c862db4e52c7bb568b9bfa05fdd7ce79928e387dd8ab797951f2edf`

All four cases produced the expected
results. The selected Rust test finished
with one passed and zero failed.

The displayed Type ID args included the
four-byte Molecule length prefix. The
actual Type ID arguments were 32 bytes.

### What I Learned

The Type ID script validates the arguments
when a cell is first created.

An existing Type ID can be preserved when
cell data changes, but the tested attempt
to split one Type ID cell into two outputs
was rejected.

The built-in Type ID script is handled
differently from the compiled Counter
contract when constructing dependencies
in ckb-testtool.

### Evidence

- [Type ID validation](./evidence/5_type_id_validation.png)
- [Rust test source](./ckb-rust-script/tests/src/tests.rs)

## 8. Problems I Ran Into

### Incorrect working directory

A Cargo test command was initially run
outside the Rust workspace and failed
because Cargo.toml could not be found.

Changing to the Week 6 Rust workspace
before running the command resolved this.

### Different script hashes

The first Rust serialization test created
a script in a separate mock context, while
the Python calculation read the script
from the exported transaction.

The code hashes and resulting script hashes
were different.

I changed the Rust test to read the same
transaction JSON as the Python calculation.
Both results then matched.

### Missing Context method

The first Type ID test used insert_cell(),
which was not available in ckb-testtool 1.1.1.

The compiler returned error E0599.

Replacing this call with create_cell()
resolved the compilation error and provided
a mock input for the update tests.

### Rust type inference

The Type ID script builder initially used:

    .hash_type(ScriptHashType::Type.into())

The compiler returned error E0283 because
it could not infer the conversion type.

Removing the explicit into() call resolved
the error.

### Type ID dependency resolution

The Type ID test compiled but panicked
when context.complete_tx() attempted to
resolve the native Type ID script as a
regular contract dependency.

The error message was:

    find contract out point by type_hash

I replaced complete_tx() in the Type ID
transactions with an explicit CellDep for
the ALWAYS_SUCCESS lock.

The Type ID test then passed all four cases.

## 9. Current Limitations

The Counter contract is an educational
state validation example. It has not been
deployed to CKB Testnet.

The mock transactions use ALWAYS_SUCCESS
as their lock script. They do not test
wallet signatures or ownership protection.

The Counter contract validates its own
script group but does not enforce a single
global counter instance.

The Type ID update tests use a separately
created mock cell rather than consuming
the exact outpoint of the creation transaction.
They test the validation rules but do not
reproduce a complete on-chain lifecycle.

The Python serialization calculation was
run directly in the terminal rather than
saved as a separate source file.

The tests demonstrate the cases covered
in these exercises, but do not establish
production-level contract security.

## 10. References

- [CKBuilder Handbook](https://docs.google.com/document/d/1aFHXU1ZL1MyIbBAIVRjG6stqdWwPUPyHV90O1QNwY-M/edit)
- [CKB Script Introduction](https://docs.nervos.org/docs/script/intro-to-script)
- [CKB Script Group Execution](https://docs.nervos.org/docs/tech-explanation/script-group-exe)
- [CKB Type Script](https://docs.nervos.org/docs/tech-explanation/type-script)
- [CKB-STD](https://github.com/nervosnetwork/ckb-std)
- [CKB-Testtool](https://github.com/nervosnetwork/ckb-testtool)
- [Molecule](https://github.com/nervosnetwork/molecule)
- [CKB Script Hash Calculation](https://docs.nervos.org/docs/how-tos/how-to-calculate-script-hash)
- [CKB Type ID Implementation](https://github.com/nervosnetwork/ckb/blob/develop/script/src/type_id.rs)
- [My Week 5 Report](../week05/week05_report.md)
