// [LAB5][Ex 3.1] Tool READ-ONLY searchEvidenceClips — đăng ký 1 lần, đọc state mới nhất qua ref, gỡ khi unmount
import { useEffect, useRef } from 'react';
import { useAppState } from '../context/AppProvider.jsx';
import { registerWebMcpTool } from '../lib/modelContext.js';

const PLAYERS = ['Himass', 'TanVuu'];

export function useEvidenceMcp() {
  const { evidenceList } = useAppState();
  const listRef = useRef(evidenceList);

  useEffect(() => {
    listRef.current = evidenceList;
  }, [evidenceList]);

  useEffect(
    () =>
      registerWebMcpTool({
        name: 'searchEvidenceClips',
        description: 'Tìm clip handcam và số liệu FPS/recoil theo người chơi (Himass, TanVuu) và giai đoạn giải.',
        inputSchema: {
          type: 'object',
          properties: {
            player: { type: 'string', enum: PLAYERS, description: 'Tên người chơi' },
            stage: { type: 'string', description: 'Một phần tên giai đoạn, ví dụ "PVS"' },
          },
        },
        annotations: { readOnlyHint: true },
        async execute(input) {
          // Trình duyệt KHÔNG tự validate theo inputSchema, nên phải tự kiểm tra
          const player = typeof input?.player === 'string' ? input.player.trim() : '';
          const stage = typeof input?.stage === 'string' ? input.stage.trim().toLowerCase() : '';
          if (player && !PLAYERS.includes(player)) {
            throw new Error(`player must be one of: ${PLAYERS.join(', ')}`);
          }
          const results = listRef.current
            .filter((c) => (!player || c.tag === player) && (!stage || c.stage.toLowerCase().includes(stage)))
            .slice(0, 20)
            .map(({ _id, title, tag, stage: s, fps, verticalRecoilDeg }) => ({ _id, title, player: tag, stage: s, fps, verticalRecoilDeg }));
          return JSON.stringify({ count: results.length, results });
        },
      }),
    [],
  );
}