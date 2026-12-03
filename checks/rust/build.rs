fn main() {
    if std::env::var("CARGO_CFG_TARGET_ARCH").unwrap() != "wasm32" {
        cc::Build::new().file("answer.c").compile("answer");
    }
    println!("cargo:rerun-if-changed=answer.c");
}
