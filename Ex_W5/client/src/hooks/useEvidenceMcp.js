// [LAB5][Ex 3.1] READ-ONLY tool searchEvidenceClips — registered once, reads latest state via ref, removed on unmount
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
        description: 'Search handcam clips and FPS/recoil telemetry by player (Himass, TanVuu) and tournament stage.',
        inputSchema: {
          type: 'object',
          properties: {
            player: { type: 'string', enum: PLAYERS, description: 'Player name' },
            stage: { type: 'string', description: 'Part of the stage name, e.g. "PVS"' },
          },
        },
        annotations: { readOnlyHint: true },
        async execute(input) {
          // The browser does NOT validate input against inputSchema, so validate here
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