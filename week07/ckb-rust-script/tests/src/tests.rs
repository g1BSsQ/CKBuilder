use ckb_testtool::{
    builtin::ALWAYS_SUCCESS,
    ckb_types::{bytes::Bytes, core::TransactionBuilder, packed::*, prelude::*},
    context::Context,
};

const CAPACITY: u64 = 200 * 100_000_000;
const MAX_CYCLES: u64 = 10_000_000;

fn token_data(amount: u128) -> Bytes {
    Bytes::from(amount.to_le_bytes().to_vec())
}

#[test]
fn test_basic_transfer() {
    let mut context = Context::default();

    let lock_dep = context.deploy_cell(ALWAYS_SUCCESS.clone());
    let sudt_dep = context.deploy_cell_by_name("sudt");

    let owner = context
        .build_script(&lock_dep, Bytes::from(vec![0]))
        .expect("owner lock");

    let alice = context
        .build_script(&lock_dep, Bytes::from(vec![1]))
        .expect("alice lock");

    let bob = context
        .build_script(&lock_dep, Bytes::from(vec![2]))
        .expect("bob lock");

    let sudt = context
        .build_script(&sudt_dep, owner.calc_script_hash().raw_data())
        .expect("sudt type script");

    let input_point = context.create_cell(
        CellOutput::new_builder()
            .capacity(CAPACITY)
            .lock(alice)
            .type_(Some(sudt.clone()).pack())
            .build(),
        token_data(100),
    );

    let output = CellOutput::new_builder()
        .capacity(CAPACITY)
        .lock(bob)
        .type_(Some(sudt).pack())
        .build();

    let tx = TransactionBuilder::default()
        .input(
            CellInput::new_builder()
                .previous_output(input_point)
                .build(),
        )
        .output(output)
        .outputs_data(vec![token_data(100)].pack())
        .build();

    let tx = context.complete_tx(tx);

    let cycles = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect("transfer must pass");

    if std::env::var_os("SUDT_EXPORT").is_some() {
        dump_sudt_tx(&context, &tx, "sudt_valid.json");
    }

    println!("Alice -> Bob: 100 tokens");
    println!("Cycles: {}", cycles);
}

fn build_mint_tx(
    owner_authorized: bool,
) -> (
    Context,
    ckb_testtool::ckb_types::core::TransactionView,
    Script,
) {
    let mut context = Context::default();

    let lock_dep = context.deploy_cell(ALWAYS_SUCCESS.clone());
    let sudt_dep = context.deploy_cell_by_name("sudt");

    let owner = context
        .build_script(&lock_dep, Bytes::from(vec![0]))
        .expect("owner lock");

    let alice = context
        .build_script(&lock_dep, Bytes::from(vec![1]))
        .expect("alice lock");

    let sudt = context
        .build_script(&sudt_dep, owner.calc_script_hash().raw_data())
        .expect("sudt type script");

    let input_lock = if owner_authorized {
        owner
    } else {
        alice.clone()
    };

    let funding_point = context.create_cell(
        CellOutput::new_builder()
            .capacity(CAPACITY)
            .lock(input_lock)
            .build(),
        Bytes::new(),
    );

    let output = CellOutput::new_builder()
        .capacity(CAPACITY)
        .lock(alice)
        .type_(Some(sudt.clone()).pack())
        .build();

    let tx = TransactionBuilder::default()
        .input(
            CellInput::new_builder()
                .previous_output(funding_point)
                .build(),
        )
        .output(output)
        .outputs_data(vec![token_data(1000)].pack())
        .build();

    let tx = context.complete_tx(tx);

    (context, tx, sudt)
}

#[test]
fn test_mint_with_owner_input() {
    let (context, tx, _) = build_mint_tx(true);

    let cycles = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect("owner mint must pass");

    println!("Minted: 1000 tokens");
    println!("Cycles: {}", cycles);
}

#[test]
fn test_mint_without_owner_input() {
    use ckb_testtool::{ckb_error::assert_error_eq, ckb_script::ScriptError};

    let (context, tx, sudt) = build_mint_tx(false);

    let error = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect_err("unauthorized mint must fail");

    assert_error_eq!(
        error,
        ScriptError::validation_failure(&sudt, 5).output_type_script(0)
    );

    println!("Unauthorized mint rejected");
}

fn verify_token_flow(inputs: &[(u128, u64)], outputs: &[(u128, u64)]) {
    let mut context = Context::default();

    let lock_dep = context.deploy_cell(ALWAYS_SUCCESS.clone());
    let sudt_dep = context.deploy_cell_by_name("sudt");

    let owner = context
        .build_script(&lock_dep, Bytes::from(vec![0]))
        .expect("owner lock");

    let alice = context
        .build_script(&lock_dep, Bytes::from(vec![1]))
        .expect("alice lock");

    let bob = context
        .build_script(&lock_dep, Bytes::from(vec![2]))
        .expect("bob lock");

    let sudt = context
        .build_script(&sudt_dep, owner.calc_script_hash().raw_data())
        .expect("sudt type script");

    let mut builder = TransactionBuilder::default();

    for &(amount, capacity) in inputs {
        let point = context.create_cell(
            CellOutput::new_builder()
                .capacity(capacity)
                .lock(alice.clone())
                .type_(Some(sudt.clone()).pack())
                .build(),
            token_data(amount),
        );

        builder = builder.input(CellInput::new_builder().previous_output(point).build());
    }

    let mut outputs_data = Vec::new();

    for (index, &(amount, capacity)) in outputs.iter().enumerate() {
        let lock = if index == 0 {
            bob.clone()
        } else {
            alice.clone()
        };

        builder = builder.output(
            CellOutput::new_builder()
                .capacity(capacity)
                .lock(lock)
                .type_(Some(sudt.clone()).pack())
                .build(),
        );

        outputs_data.push(token_data(amount));
    }

    let tx = builder.outputs_data(outputs_data.pack()).build();

    let tx = context.complete_tx(tx);

    let cycles = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect("token transaction must pass");

    println!(
        "Input cells: {}, output cells: {}, cycles: {}",
        inputs.len(),
        outputs.len(),
        cycles
    );
}

#[test]
fn test_flow_split() {
    verify_token_flow(&[(100, CAPACITY * 2)], &[(40, CAPACITY), (60, CAPACITY)]);
}

#[test]
fn test_flow_merge() {
    verify_token_flow(&[(40, CAPACITY), (60, CAPACITY)], &[(100, CAPACITY * 2)]);
}

#[test]
fn test_flow_burn() {
    verify_token_flow(&[(100, CAPACITY)], &[(70, CAPACITY)]);
}

fn reject_sudt_tx(
    inputs: Vec<Bytes>,
    outputs: Vec<Bytes>,
    args_override: Option<Bytes>,
    expected_code: i8,
) {
    use ckb_testtool::{ckb_error::assert_error_eq, ckb_script::ScriptError};

    let mut context = Context::default();

    let lock_dep = context.deploy_cell(ALWAYS_SUCCESS.clone());
    let sudt_dep = context.deploy_cell_by_name("sudt");

    let owner = context
        .build_script(&lock_dep, Bytes::from(vec![0]))
        .expect("owner lock");

    let alice = context
        .build_script(&lock_dep, Bytes::from(vec![1]))
        .expect("alice lock");

    let bob = context
        .build_script(&lock_dep, Bytes::from(vec![2]))
        .expect("bob lock");

    let args = args_override.unwrap_or_else(|| owner.calc_script_hash().raw_data());

    let sudt = context
        .build_script(&sudt_dep, args)
        .expect("sudt type script");

    let cells = inputs.len().max(outputs.len()) as u64;
    let input_count = inputs.len() as u64;
    let output_count = outputs.len() as u64;

    let mut builder = TransactionBuilder::default();

    for (index, data) in inputs.into_iter().enumerate() {
        let capacity = if index == 0 {
            CAPACITY * (cells - input_count + 1)
        } else {
            CAPACITY
        };

        let point = context.create_cell(
            CellOutput::new_builder()
                .capacity(capacity)
                .lock(alice.clone())
                .type_(Some(sudt.clone()).pack())
                .build(),
            data,
        );

        builder = builder.input(CellInput::new_builder().previous_output(point).build());
    }

    for index in 0..outputs.len() {
        let capacity = if index == 0 {
            CAPACITY * (cells - output_count + 1)
        } else {
            CAPACITY
        };

        builder = builder.output(
            CellOutput::new_builder()
                .capacity(capacity)
                .lock(bob.clone())
                .type_(Some(sudt.clone()).pack())
                .build(),
        );
    }

    let tx = builder.outputs_data(outputs.pack()).build();
    let tx = context.complete_tx(tx);

    let error = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect_err("invalid transaction must fail");

    assert_error_eq!(
        error,
        ScriptError::validation_failure(&sudt, expected_code).input_type_script(0)
    );

    if expected_code == 5 && std::env::var_os("SUDT_EXPORT").is_some() {
        dump_sudt_tx(&context, &tx, "sudt_invalid.json");
    }
}

#[test]
fn test_invalid_args() {
    reject_sudt_tx(
        vec![token_data(100)],
        vec![token_data(100)],
        Some(Bytes::from(vec![0; 31])),
        2,
    );
}

#[test]
fn test_invalid_input_data() {
    reject_sudt_tx(
        vec![Bytes::from(vec![0; 8])],
        vec![token_data(100)],
        None,
        3,
    );
}

#[test]
fn test_invalid_output_data() {
    reject_sudt_tx(
        vec![token_data(100)],
        vec![Bytes::from(vec![0; 8])],
        None,
        3,
    );
}

#[test]
fn test_invalid_input_overflow() {
    reject_sudt_tx(
        vec![token_data(u128::MAX), token_data(1)],
        vec![token_data(100)],
        None,
        4,
    );
}

#[test]
fn test_invalid_output_overflow() {
    reject_sudt_tx(
        vec![token_data(u128::MAX)],
        vec![token_data(u128::MAX), token_data(1)],
        None,
        4,
    );
}

#[test]
fn test_invalid_inflation() {
    reject_sudt_tx(vec![token_data(100)], vec![token_data(101)], None, 5);
}

fn dump_sudt_tx(
    context: &Context,
    tx: &ckb_testtool::ckb_types::core::TransactionView,
    filename: &str,
) {
    let mock_tx = context.dump_tx(tx).expect("dump transaction");

    let directory = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("test-vectors");

    std::fs::create_dir_all(&directory).expect("create test-vectors directory");

    std::fs::write(
        directory.join(filename),
        serde_json::to_string_pretty(&mock_tx).expect("serialize transaction"),
    )
    .expect("save transaction");

    println!("Saved: {}", filename);
}
