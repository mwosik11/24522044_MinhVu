// [LAB5][Ex 3.2] MUTATING tool sendSupportMessage — validates + sanitizes input, user consent is REQUIRED
import { useEffect } from 'react';
import { ROOMS } from '../context/appReducer.js';
import { useAppDispatch } from '../context/AppProvider.jsx';
import { postChatMessage } from '../lib/chatApi.js';
import { requestConsent } from '../lib/consent.js';
import { registerWebMcpTool } from '../lib/modelContext.js';

const MAX_LEN = 500;
const sanitize = (raw) => String(raw ?? '').replace(/\p{Cc}+/gu, ' ').trim().slice(0, MAX_LEN);

export function useWebMcpChatTools() {
  const dispatch = useAppDispatch();

  useEffect(
    () =>
      registerWebMcpTool({
        name: 'sendSupportMessage',
        description: 'Post a support/appeal message to a public chat room. Always requires user confirmation.',
        inputSchema: {
          type: 'object',
          properties: {
            roomId: { type: 'string', enum: ROOMS.map((r) => r.id) },
            message: { type: 'string', maxLength: MAX_LEN },
          },
          required: ['roomId', 'message'],
        },
        annotations: { readOnlyHint: false },
        async execute(input, client) {
          const room = ROOMS.find((r) => r.id === input?.roomId);
          if (!room) throw new Error(`roomId must be one of: ${ROOMS.map((r) => r.id).join(', ')}`);
          const message = sanitize(input?.message);
          if (!message) throw new Error('message must not be empty');

          const ask = () => requestConsent(`The agent wants to post in “${room.name}”:\n\n${message}`);
          const approved =
            typeof client?.requestUserInteraction === 'function'
              ? await client.requestUserInteraction(ask)
              : await ask();
          if (approved !== true) throw new Error('Action canceled by user');

          const saved = await postChatMessage(room.id, message, { via: 'webmcp' });
          dispatch({ type: 'APPEND_MESSAGE', payload: saved });
          return JSON.stringify({ ok: true, messageId: saved._id, roomId: room.id });
        },
      }),
    [dispatch],
  );
}