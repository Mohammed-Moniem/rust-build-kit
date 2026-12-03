#[test]
fn reject_truncated_tensors() {
    assert!(safetensors::SafeTensors::deserialize(&[0, 1]).is_err());
}
