#[test]
fn sum_cpu_tensor() -> candle_core::Result<()> {
    let x = candle_core::Tensor::from_slice(&[2f32, 3.0], 2, &candle_core::Device::Cpu)?;
    assert_eq!(x.sum_all()?.to_scalar::<f32>()?, 5.0);
    Ok(())
}

#[test]
fn multiply_half_precision_cpu_tensors() -> candle_core::Result<()> {
    use candle_core::{DType, Device, Tensor};
    let a = Tensor::from_slice(&[1.0f32, 2.0, 3.0, 4.0], (2, 2), &Device::Cpu)?.to_dtype(DType::F16)?;
    let b = Tensor::from_slice(&[5.0f32, 6.0, 7.0, 8.0], (2, 2), &Device::Cpu)?.to_dtype(DType::F16)?;
    let product = a.matmul(&b)?.to_dtype(DType::F32)?.to_vec2::<f32>()?;
    assert_eq!(product, [[19.0, 22.0], [43.0, 50.0]]);
    Ok(())
}
