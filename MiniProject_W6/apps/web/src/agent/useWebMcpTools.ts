import { useEffect, useState } from 'react';
import { useAuthActions } from '../auth/useAuth';
import { usePulseDispatch } from '../state/usePulse';
import { getModelContext, registerTools } from './modelContext';
import { createPulseTools } from './pulseTools';

/** Registers the S3T Pulse tools with the browser agent for the lifetime of the app shell. */
export function useWebMcpTools(): string[] {
  const { getIdToken } = useAuthActions();
  const dispatch = usePulseDispatch();
  const [registered, setRegistered] = useState<string[]>([]);
  useEffect(() => {
    if (!getModelContext()) return;
    const controller = new AbortController();
    const tools = createPulseTools({
      getToken: getIdToken,
      onPosted: (post) => dispatch({ type: 'feed/upserted', post }),
      onSigned: (result) => dispatch({ type: 'petition/count', petitionId: result.petitionId, signatures: result.signatures })
    });
    void registerTools(tools, controller.signal).then((names) => {
      if (!controller.signal.aborted) setRegistered(names);
    });
    return () => controller.abort();
  }, [getIdToken, dispatch]);
  return registered;
}
