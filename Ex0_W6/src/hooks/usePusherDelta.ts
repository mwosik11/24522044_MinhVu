import { useEffect, type Dispatch } from 'react'
import Pusher from 'pusher-js'
import { z } from 'zod'
import { env } from '../config/env'
import { PostSchema } from '../schemas/post'
import type { FeedAction } from '../features/feed/feedReducer'

/**
 * Merges realtime Pusher deltas into state — NEVER refetches the whole /posts list.
 * deps = [channelName, dispatch] → exactly one WebSocket connection for the lifetime.
 */
export function usePusherDelta(channelName: string, dispatch: Dispatch<FeedAction>): void {
  useEffect(() => {
    const pusher = new Pusher(env.VITE_PUSHER_KEY, { cluster: env.VITE_PUSHER_CLUSTER })
    const channel = pusher.subscribe(channelName)

    const handleDelta = (raw: unknown) => {
      // Zod runtime boundary: network data stays "unknown" until it is parsed
      const parsed = PostSchema.safeParse(raw)
      if (!parsed.success) {
        if (import.meta.env.DEV) {
          console.warn('[feed] Ignored payload with invalid schema:\n' + z.prettifyError(parsed.error))
        }
        return
      }
      dispatch({ type: 'POST_UPSERTED', post: parsed.data })
    }

    channel.bind('inserted', handleDelta)
    channel.bind('updated', handleDelta)

    return () => {
      channel.unbind_all()
      pusher.unsubscribe(channelName)
      pusher.disconnect()
    }
  }, [channelName, dispatch])
}