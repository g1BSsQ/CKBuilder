#![no_std]
#![no_main]

ckb_std::entry!(program_entry);
ckb_std::default_alloc!();

use ckb_std::high_level::load_script;

pub fn program_entry() -> i8 {
    match load_script() {
        Ok(script) => {
            let args = script.args().raw_data();

            ckb_std::debug!("Args Len: {}", args.len());
            ckb_std::debug!("Args Data: {:02x?}", args.to_vec());

            0
        }
        Err(err) => {
            ckb_std::debug!("load script failed: {:?}", err);
            -1
        }
    }
}
