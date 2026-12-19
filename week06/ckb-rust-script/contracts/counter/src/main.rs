#![no_std]
#![no_main]

use ckb_std::{ckb_constants::Source, error::SysError, high_level::load_cell_data};

ckb_std::entry!(program_entry);
ckb_std::default_alloc!();

const ERROR_SYSCALL: i8 = 1;
const ERROR_CELL_COUNT: i8 = 2;
const ERROR_DATA_LENGTH: i8 = 3;
const ERROR_INITIAL_VALUE: i8 = 4;
const ERROR_TRANSITION: i8 = 5;
const ERROR_OVERFLOW: i8 = 6;

fn read_counter(source: Source) -> Result<Option<u64>, i8> {
    let data = match load_cell_data(0, source) {
        Ok(data) => data,
        Err(SysError::IndexOutOfBound) => return Ok(None),
        Err(_) => return Err(ERROR_SYSCALL),
    };

    match load_cell_data(1, source) {
        Ok(_) => return Err(ERROR_CELL_COUNT),
        Err(SysError::IndexOutOfBound) => {}
        Err(_) => return Err(ERROR_SYSCALL),
    }

    let bytes: [u8; 8] = data.as_slice().try_into().map_err(|_| ERROR_DATA_LENGTH)?;

    Ok(Some(u64::from_le_bytes(bytes)))
}

fn validate() -> Result<(), i8> {
    let input = read_counter(Source::GroupInput)?;
    let output = read_counter(Source::GroupOutput)?;

    match (input, output) {
        (None, Some(0)) => {
            ckb_std::debug!("Counter initialized: 0");
            Ok(())
        }

        (None, Some(_)) => Err(ERROR_INITIAL_VALUE),

        (Some(old), Some(new)) => {
            let expected = old.checked_add(1).ok_or(ERROR_OVERFLOW)?;

            if new != expected {
                return Err(ERROR_TRANSITION);
            }

            ckb_std::debug!("Counter updated: {} -> {}", old, new);
            Ok(())
        }

        _ => Err(ERROR_CELL_COUNT),
    }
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
