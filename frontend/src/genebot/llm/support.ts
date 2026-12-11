export type GpuSupport =
  | { ok: true; shaderF16: boolean }
  | { ok: false; reason: string }

/** Can this browser run an in-page LLM? If not, GeneBot falls back to quick mode. */
export async function checkWebGPU(): Promise<GpuSupport> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> } }).gpu
  if (!gpu) return { ok: false, reason: 'This browser has no WebGPU.' }
  try {
    const adapter = await gpu.requestAdapter()
    if (!adapter) return { ok: false, reason: 'No suitable graphics adapter was found.' }
    return { ok: true, shaderF16: adapter.features.has('shader-f16') }
  } catch {
    return { ok: false, reason: 'WebGPU could not be started.' }
  }
}
