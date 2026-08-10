import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../supabase';

export function useGameChannel(roomId) {
  const [status, setStatus] = useState('connecting');
  const channelRef = useRef(null);
  const messageHandlerRef = useRef(null);

  const onMessage = useCallback((handler) => {
    messageHandlerRef.current = handler;
  }, []);

  const send = useCallback((type, payload) => {
    if (channelRef.current && status === 'connected') {
      channelRef.current.send({
        type: 'broadcast',
        event: type,
        payload: payload,
      }).catch(err => {
        console.error('Broadcast send error:', err);
      });
    } else {
      console.warn('Cannot send message: channel not connected');
    }
  }, [status]);

  useEffect(() => {
    if (!roomId) {
      setStatus('error');
      return;
    }
    
    // Solo mode / unconfigured supabase fallback
    if (!supabase.supabaseUrl) {
      setStatus('connected');
      return;
    }

    const channelName = `room-${roomId}`;
    const channel = supabase.channel(channelName);

    channel.on('broadcast', { event: '*' }, (payload) => {
      if (messageHandlerRef.current) {
        messageHandlerRef.current(payload.event, payload.payload);
      }
    });

    channel.subscribe((subStatus) => {
      if (subStatus === 'SUBSCRIBED') {
        setStatus('connected');
      } else if (subStatus === 'CLOSED') {
        setStatus('connecting');
      } else if (subStatus === 'CHANNEL_ERROR') {
        setStatus('error');
      }
    });

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [roomId]);

  return { status, send, onMessage };
}
