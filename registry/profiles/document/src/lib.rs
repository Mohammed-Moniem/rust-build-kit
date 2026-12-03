#[test]
fn persistent_document_text() {
    let mut lines = imbl::Vector::new();
    lines.push_back(deunicode::deunicode("café"));
    assert_eq!(lines[0], "cafe");
}
