import { postMessage } from '../api/chatApi.js'
import { ROOMS } from '../constants.js'
import { requestUserInteraction } from './consent.js'
import { formatZodIssues, sendSupportMessageInput, toInputSchema } from './schemas.js'

// One consequential tool: a browser AI agent may DRAFT a chat message, but it is only posted after the
// signed-in human approves it in the on-page dialog. The server still verifies the Firebase token.
export function createChatTools({ onMessagePosted }) {
  const sendSupportMessage = {
    name: 'sendSupportMessage',
    description:
      'MUTATING. Posts a message to one of the two chat rooms ("appeal-hub" = Community Appeal Hub, "hen-ho" = Hen Ho Nhung Khong Yeu) as the signed-in user, labelled "via AI agent". Every call waits for the human to approve it in an on-page dialog.',
    inputSchema: toInputSchema(sendSupportMessageInput),
    annotations: { readOnlyHint: false, consequentialHint: true },
    execute: async (input, client) => {
      // The browser does not validate arguments against inputSchema → validate here
      const parsed = sendSupportMessageInput.safeParse(input ?? {})
      if (!parsed.success) throw new Error(`Invalid input — ${formatZodIssues(parsed.error)}`)
      const { roomId, messageContent } = parsed.data
      const room = ROOMS.find((r) => r.id === roomId)

      // Consent gate: nothing is sent unless the human clicks "Approve"
      const approved = await requestUserInteraction(client, {
        tool: 'sendSupportMessage',
        reason: `An AI agent wants to post a message to "${room.name}" under your name.`,
        roomName: room.name,
        text: messageContent,
      })
      if (!approved) throw new Error('Action canceled by user — nothing was posted.')

      const message = await postMessage(roomId, { text: messageContent, via: 'agent' }, { signal: client?.signal })
      onMessagePosted(message)
      return { posted: true, messageId: message._id, roomId: message.roomId, createdAt: message.createdAt }
    },
  }

  return [sendSupportMessage]
}