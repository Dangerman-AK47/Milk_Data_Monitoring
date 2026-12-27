import { useEffect, useRef, useState } from 'react';
import { buildApiUrl } from '../services/api';
import type { MilkRecord, RealtimeStatus } from '../types/record';

interface UseRealtimeEventsOptions {
  enabled: boolean;
  onRecordCreated: (record: MilkRecord) => void;
}

export function useRealtimeEvents({ enabled, onRecordCreated }: UseRealtimeEventsOptions) {
  const [status, setStatus] = useState<RealtimeStatus>(enabled ? 'reconnecting' : 'disconnected');
  const callbackRef = useRef(onRecordCreated);
  callbackRef.current = onRecordCreated;

  useEffect(() => {
    if (!enabled) {
      setStatus('disconnected');
      return;
    }

    setStatus('reconnecting');
    const eventSource = new EventSource(buildApiUrl('/api/v1/events'));

    eventSource.addEventListener('connected', () => {
      setStatus('connected');
    });

    eventSource.onopen = () => {
      setStatus('connected');
    };

    eventSource.addEventListener('record:created', (event) => {
      try {
        const record = JSON.parse((event as MessageEvent).data) as MilkRecord;
        callbackRef.current(record);
      } catch {
        // Ignore malformed SSE payload
      }
    });

    eventSource.onerror = () => {
      if (eventSource.readyState === EventSource.CLOSED) {
        setStatus('disconnected');
      } else {
        setStatus('reconnecting');
      }
    };

    return () => {
      eventSource.close();
    };
  }, [enabled]);

  return { realtimeStatus: status };
}
