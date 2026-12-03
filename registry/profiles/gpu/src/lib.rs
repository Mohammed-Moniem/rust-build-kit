#[test]
fn describe_cpu_side_color() {
    let color = wgpu::Color::BLACK;
    assert_eq!((color.r, color.g, color.b, color.a), (0.0, 0.0, 0.0, 1.0));
}
