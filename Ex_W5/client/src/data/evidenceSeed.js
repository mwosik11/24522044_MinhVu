// [LAB5][Ex 0.1 + Ex 0.2] Dữ liệu mẫu cho kho bằng chứng (client-side, phục vụ Sprint 1)
const STAGES = ['PGS Qualifier', 'PVS Phase 1', 'PVS Finals'];
const FPS_SAMPLES = [60, 59.6, 58.2, 54.8];

export const EVIDENCE_SEED = Array.from({ length: 14 }, (_, i) => {
  const player = i % 2 === 0 ? 'Himass' : 'TanVuu';
  return {
    _id: `ev-${String(i + 1).padStart(3, '0')}`,
    title: `Handcam POV #${i + 1} — ${player}`,
    tag: player,
    stage: STAGES[i % STAGES.length],
    fps: FPS_SAMPLES[i % FPS_SAMPLES.length],
    verticalRecoilDeg: Number((12 + (i % 5) * 0.8).toFixed(1)),
  };
});