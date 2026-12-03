#[test]
fn reject_truncated_font() {
    assert!(read_fonts::FontRef::new(&[0, 1]).is_err());
}
