#[test]
fn reject_invalid_public_key() {
    assert!(p256::PublicKey::from_sec1_bytes(&[0; 5]).is_err());
    assert!(p384::PublicKey::from_sec1_bytes(&[0; 5]).is_err());
}
