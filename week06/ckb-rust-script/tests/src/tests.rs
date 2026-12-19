use ckb_testtool::{
    builtin::ALWAYS_SUCCESS,
    ckb_types::{bytes::Bytes, core::TransactionBuilder, packed::*, prelude::*},
    context::Context,
};

const MAX_CYCLES: u64 = 10_000_000;
const CAPACITY: u64 = 200 * 100_000_000;

fn verify_counter(input: Option<u64>, output: u64) {
    let mut context = Context::default();

    let lock_dep = context.deploy_cell(ALWAYS_SUCCESS.clone());
    let counter_dep = context.deploy_cell_by_name("counter");

    let lock = context
        .build_script(&lock_dep, Bytes::new())
        .expect("lock script");

    let counter = context
        .build_script(&counter_dep, Bytes::new())
        .expect("counter type script");

    let input_cell = CellOutput::new_builder()
        .capacity(CAPACITY)
        .lock(lock.clone());

    let (input_cell, input_data) = match input {
        Some(value) => (
            input_cell.type_(Some(counter.clone()).pack()).build(),
            Bytes::from(value.to_le_bytes().to_vec()),
        ),
        None => (input_cell.build(), Bytes::new()),
    };

    let input_point = context.create_cell(input_cell, input_data);

    let output_cell = CellOutput::new_builder()
        .capacity(CAPACITY)
        .lock(lock)
        .type_(Some(counter).pack())
        .build();

    let tx = TransactionBuilder::default()
        .input(
            CellInput::new_builder()
                .previous_output(input_point)
                .build(),
        )
        .output(output_cell)
        .outputs_data(vec![Bytes::from(output.to_le_bytes().to_vec())].pack())
        .build();

    let tx = context.complete_tx(tx);

    if input == Some(5) && output == 6 {
        dump_counter_tx(&context, &tx, "counter_valid.json");
    }

    let cycles = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect("counter transaction must pass");

    println!(
        "Counter {:?} -> {}: accepted, {} cycles",
        input, output, cycles
    );
}

#[test]
fn test_counter_initialize() {
    verify_counter(None, 0);
}

#[test]
fn test_counter_first_increment() {
    verify_counter(Some(0), 1);
}

#[test]
fn test_counter_increment() {
    verify_counter(Some(5), 6);
}

fn verify_invalid_counter(input: Option<u64>, outputs: Vec<Bytes>, expected_code: i8) {
    use ckb_testtool::ckb_error::assert_error_eq;
    use ckb_testtool::ckb_script::ScriptError;

    let mut context = Context::default();

    let lock_dep = context.deploy_cell(ALWAYS_SUCCESS.clone());
    let counter_dep = context.deploy_cell_by_name("counter");

    let lock = context
        .build_script(&lock_dep, Bytes::new())
        .expect("lock script");

    let counter = context
        .build_script(&counter_dep, Bytes::new())
        .expect("counter type script");

    let input_cell = CellOutput::new_builder()
        .capacity(CAPACITY * 2)
        .lock(lock.clone());

    let (input_cell, input_data) = match input {
        Some(value) => (
            input_cell.type_(Some(counter.clone()).pack()).build(),
            Bytes::from(value.to_le_bytes().to_vec()),
        ),
        None => (input_cell.build(), Bytes::new()),
    };

    let input_point = context.create_cell(input_cell, input_data);

    let mut tx_builder = TransactionBuilder::default().input(
        CellInput::new_builder()
            .previous_output(input_point)
            .build(),
    );

    let is_destroy = outputs.is_empty();

    if is_destroy {
        tx_builder = tx_builder
            .output(
                CellOutput::new_builder()
                    .capacity(CAPACITY * 2)
                    .lock(lock)
                    .build(),
            )
            .outputs_data(vec![Bytes::new()].pack());
    } else {
        for _ in &outputs {
            tx_builder = tx_builder.output(
                CellOutput::new_builder()
                    .capacity(CAPACITY)
                    .lock(lock.clone())
                    .type_(Some(counter.clone()).pack())
                    .build(),
            );
        }

        tx_builder = tx_builder.outputs_data(outputs.pack());
    }

    let tx = context.complete_tx(tx_builder.build());

    if input == Some(5) && expected_code == 5 {
        let output_data = tx.outputs_data();

        if output_data.len() == 1 && output_data.get(0).unwrap().raw_data() == counter_data(8) {
            dump_counter_tx(&context, &tx, "counter_invalid.json");
        }
    }

    let error = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect_err("invalid counter transaction must fail");

    let script_error = ScriptError::validation_failure(&counter, expected_code);

    if input.is_some() {
        assert_error_eq!(error, script_error.input_type_script(0));
    } else {
        assert_error_eq!(error, script_error.output_type_script(0));
    }

    println!("Rejected with expected error code: {}", expected_code);
}

fn counter_data(value: u64) -> Bytes {
    Bytes::from(value.to_le_bytes().to_vec())
}

#[test]
fn test_invalid_initial_value() {
    verify_invalid_counter(None, vec![counter_data(5)], 4);
}

#[test]
fn test_invalid_increment() {
    verify_invalid_counter(Some(5), vec![counter_data(8)], 5);
}

#[test]
fn test_invalid_unchanged_value() {
    verify_invalid_counter(Some(5), vec![counter_data(5)], 5);
}

#[test]
fn test_invalid_decrement() {
    verify_invalid_counter(Some(5), vec![counter_data(4)], 5);
}

#[test]
fn test_invalid_overflow() {
    verify_invalid_counter(Some(u64::MAX), vec![counter_data(0)], 6);
}

#[test]
fn test_invalid_data_length() {
    verify_invalid_counter(Some(5), vec![Bytes::from(6u32.to_le_bytes().to_vec())], 3);
}

#[test]
fn test_invalid_destroy() {
    verify_invalid_counter(Some(5), vec![], 2);
}

#[test]
fn test_invalid_multiple_outputs() {
    verify_invalid_counter(Some(5), vec![counter_data(6), counter_data(7)], 2);
}

fn dump_counter_tx(
    context: &Context,
    tx: &ckb_testtool::ckb_types::core::TransactionView,
    filename: &str,
) {
    let mock_tx = context.dump_tx(tx).expect("dump transaction");

    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("test-vectors")
        .join(filename);

    std::fs::write(
        &path,
        serde_json::to_string_pretty(&mock_tx).expect("serialize transaction"),
    )
    .expect("save transaction");

    println!("Transaction saved: {}", path.display());
}

#[test]
fn test_script_serialization() {
    let path =
        std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("test-vectors/counter_valid.json");

    let content = std::fs::read_to_string(path).expect("read transaction");

    let mock_tx: serde_json::Value = serde_json::from_str(&content).expect("parse transaction");

    let json_script: ckb_testtool::ckb_jsonrpc_types::Script =
        serde_json::from_value(mock_tx["tx"]["outputs"][0]["type"].clone()).expect("parse script");

    let script: Script = json_script.into();

    let serialized = script.as_slice();
    let script_hash = script.calc_script_hash();

    println!("Code hash: {:#x}", script.code_hash());
    println!("Hash type: {}", script.hash_type().as_slice()[0]);
    println!("Args: {:?}", script.args().raw_data());

    println!("Serialized size: {} bytes", serialized.len());

    print!("Serialized script: 0x");
    for byte in serialized {
        print!("{:02x}", byte);
    }
    println!();

    println!("Script hash: {:#x}", script_hash);

    assert_eq!(serialized.len(), 53);

    let decoded = Script::from_slice(serialized).expect("decode Molecule script");

    assert_eq!(decoded, script);
    assert_eq!(decoded.calc_script_hash(), script_hash);
}

#[test]
fn test_type_id_lifecycle() {
    use ckb_testtool::{
        ckb_error::assert_error_eq, ckb_script::ScriptError, ckb_types::core::ScriptHashType,
    };

    let mut context = Context::default();

    let lock_dep = context.deploy_cell(ALWAYS_SUCCESS.clone());

    let lock = context
        .build_script(&lock_dep, Bytes::new())
        .expect("lock script");

    let funding_point = context.create_cell(
        CellOutput::new_builder()
            .capacity(CAPACITY * 2)
            .lock(lock.clone())
            .build(),
        Bytes::new(),
    );

    let first_input = CellInput::new_builder()
        .previous_output(funding_point)
        .build();

    let mut preimage = first_input.as_slice().to_vec();
    preimage.extend_from_slice(&0u64.to_le_bytes());

    let type_id = ckb_hash::blake2b_256(&preimage);

    let mut code_hash = [0u8; 32];
    code_hash[25..].copy_from_slice(b"TYPE_ID");

    let type_script = Script::new_builder()
        .code_hash(code_hash.pack())
        .hash_type(ScriptHashType::Type)
        .args(Bytes::from(type_id.to_vec()).pack())
        .build();

    println!("Type ID args: {:#x}", type_script.args());
    println!("Type script hash: {:#x}", type_script.calc_script_hash());

    let cell = CellOutput::new_builder()
        .capacity(CAPACITY * 2)
        .lock(lock.clone())
        .type_(Some(type_script.clone()).pack())
        .build();

    let creation_tx = TransactionBuilder::default()
        .input(first_input.clone())
        .output(cell.clone())
        .outputs_data(vec![Bytes::from(vec![1])].pack())
        .build();

    let creation_tx = creation_tx
        .as_advanced_builder()
        .cell_dep(CellDep::new_builder().out_point(lock_dep.clone()).build())
        .build();

    let cycles = context
        .verify_tx(&creation_tx, MAX_CYCLES)
        .expect("valid Type ID creation");

    println!("Type ID creation accepted: {} cycles", cycles);

    let mut wrong_id = type_id;
    wrong_id[0] ^= 1;

    let wrong_script = type_script
        .clone()
        .as_builder()
        .args(Bytes::from(wrong_id.to_vec()).pack())
        .build();

    let wrong_cell = cell
        .clone()
        .as_builder()
        .type_(Some(wrong_script.clone()).pack())
        .build();

    let wrong_tx = TransactionBuilder::default()
        .input(first_input)
        .output(wrong_cell)
        .outputs_data(vec![Bytes::from(vec![1])].pack())
        .build();

    let wrong_tx = wrong_tx
        .as_advanced_builder()
        .cell_dep(CellDep::new_builder().out_point(lock_dep.clone()).build())
        .build();

    let error = context
        .verify_tx(&wrong_tx, MAX_CYCLES)
        .expect_err("incorrect Type ID must fail");

    assert_error_eq!(
        error,
        ScriptError::validation_failure(&wrong_script, -3).output_type_script(0)
    );

    println!("Incorrect Type ID rejected: -3");

    let live_point = context.create_cell(cell.clone(), Bytes::from(vec![1]));

    let update_input = CellInput::new_builder().previous_output(live_point).build();

    let update_tx = TransactionBuilder::default()
        .input(update_input.clone())
        .output(cell.clone())
        .outputs_data(vec![Bytes::from(vec![2])].pack())
        .build();

    let update_tx = update_tx
        .as_advanced_builder()
        .cell_dep(CellDep::new_builder().out_point(lock_dep.clone()).build())
        .build();

    let cycles = context
        .verify_tx(&update_tx, MAX_CYCLES)
        .expect("valid Type ID update");

    println!("Type ID preserved after data update: {} cycles", cycles);

    let split_cell = cell.as_builder().capacity(CAPACITY).build();

    let duplicate_tx = TransactionBuilder::default()
        .input(update_input)
        .output(split_cell.clone())
        .output(split_cell)
        .outputs_data(vec![Bytes::from(vec![2]), Bytes::from(vec![3])].pack())
        .build();

    let duplicate_tx = duplicate_tx
        .as_advanced_builder()
        .cell_dep(CellDep::new_builder().out_point(lock_dep.clone()).build())
        .build();

    let error = context
        .verify_tx(&duplicate_tx, MAX_CYCLES)
        .expect_err("duplicate Type ID must fail");

    assert_error_eq!(
        error,
        ScriptError::validation_failure(&type_script, -2).input_type_script(0)
    );

    println!("Duplicate Type ID rejected: -2");
}
