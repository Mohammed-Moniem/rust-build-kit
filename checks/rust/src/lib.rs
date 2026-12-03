#[cfg(not(target_arch = "wasm32"))]
extern "C" {
    fn answer_from_c() -> i32;
}

#[cfg(not(target_arch = "wasm32"))]
pub fn answer() -> i32 {
    // The linked C function takes no pointers and returns an integer.
    unsafe { answer_from_c() }
}

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn answer() -> i32 {
    42
}

#[cfg(all(test, not(target_arch = "wasm32")))]
mod tests {
    #[test]
    fn reads_the_expected_answer() {
        assert_eq!(super::answer(), 42);
    }

    #[test]
    fn builds_and_queries_bundled_sqlite() {
        let db = rusqlite::Connection::open_in_memory().unwrap();
        let answer: i32 = db.query_row("SELECT 6 * 7", [], |row| row.get(0)).unwrap();
        assert_eq!(answer, 42);
    }
}
