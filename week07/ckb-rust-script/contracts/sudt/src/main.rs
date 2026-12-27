#![no_std]
#![no_main]

use ckb_std::{
    ckb_constants::Source,
    error::SysError,
    high_level::{load_cell_data, load_cell_lock_hash, load_script},
};

ckb_std::entry!(program_entry);
ckb_std::default_alloc!();

const ERROR_SYSCALL: i8 = 1;
const ERROR_ARGS: i8 = 2;
const ERROR_DATA_LENGTH: i8 = 3;
const ERROR_OVERFLOW: i8 = 4;
const ERROR_AMOUNT: i8 = 5;

fn is_owner(owner_hash: &[u8; 32]) -> Result<bool, i8> {
    let mut index = 0;

    loop {
        match load_cell_lock_hash(index, Source::Input) {
            Ok(hash) => {
                if hash == *owner_hash {
                    return Ok(true);
                }
            }
            Err(SysError::IndexOutOfBound) => return Ok(false),
            Err(_) => return Err(ERROR_SYSCALL),
        }

        index += 1;
    }
}

fn collect_amount(source: Source) -> Result<u128, i8> {
    let mut total = 0u128;
    let mut index = 0;

    loop {
        let data = match load_cell_data(index, source) {
            Ok(data) => data,
            Err(SysError::IndexOutOfBound) => break,
            Err(_) => return Err(ERROR_SYSCALL),
        };

        let bytes: [u8; 16] = data.as_slice().try_into().map_err(|_| ERROR_DATA_LENGTH)?;

        let amount = u128::from_le_bytes(bytes);

        total = total.checked_add(amount).ok_or(ERROR_OVERFLOW)?;

        index += 1;
    }

    Ok(total)
}

fn validate() -> Result<(), i8> {
    let script = load_script().map_err(|_| ERROR_SYSCALL)?;
    let args = script.args().raw_data();

    let owner_hash: [u8; 32] = args.as_ref().try_into().map_err(|_| ERROR_ARGS)?;

    let owner_mode = is_owner(&owner_hash)?;
    let inputs = collect_amount(Source::GroupInput)?;
    let outputs = collect_amount(Source::GroupOutput)?;

    ckb_std::debug!("Owner mode: {}", owner_mode);
    ckb_std::debug!("Input amount: {}", inputs);
    ckb_std::debug!("Output amount: {}", outputs);

    if !owner_mode && outputs > inputs {
        return Err(ERROR_AMOUNT);
    }

    Ok(())
}

pub fn program_entry() -> i8 {
    match validate() {
        Ok(()) => 0,
        Err(code) => {
            ckb_std::debug!("Validation failed: {}", code);
            code
        }
    }
}
