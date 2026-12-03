#[test]
fn native_toolchain_runs() {
    let values = [3_u32, 5, 8];
    assert_eq!(values.iter().sum::<u32>(), 16);
}
