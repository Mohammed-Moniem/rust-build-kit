#[test]
fn sum_cpu_tensor() -> candle_core::Result<()> {
    let x = candle_core::Tensor::from_slice(&[2f32, 3.0], 2, &candle_core::Device::Cpu)?;
    assert_eq!(x.sum_all()?.to_scalar::<f32>()?, 5.0);
    Ok(())
}
