import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const PaymentContext = createContext(null);
const sounds = { success: '/audio/payment.mp3', failure: '/audio/insufficient-funds.mp3' };

export function PaymentProvider({ children }) {
  const context = useRef(null);
  const source = useRef(null);
  const buffers = useRef({});
  const locked = useRef(false);
  const lastSound = useRef(null);
  const [paying, setPaying] = useState(false);
  const [soundError, setSoundError] = useState(false);
  function unlockAudio() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return Promise.resolve(false);
      context.current ||= new AudioContext();
      return context.current.resume().then(() => true).catch(() => false);
    } catch { return Promise.resolve(false); }
  }
  async function playSound(kind, ready) {
    lastSound.current = kind;
    try {
      if (!await ready || context.current?.state !== 'running') throw new Error('Audio unavailable');
      if (!buffers.current[kind]) {
        const response = await fetch(sounds[kind]);
        if (!response.ok) throw new Error('Audio unavailable');
        buffers.current[kind] = await context.current.decodeAudioData(await response.arrayBuffer());
      }
      source.current?.stop();
      const next = context.current.createBufferSource();
      next.buffer = buffers.current[kind]; next.connect(context.current.destination); next.start(); source.current = next;
      setSoundError(false);
    } catch { setSoundError(true); }
  }
  const pay = useCallback(async action => {
    if (locked.current) throw new Error('Дождитесь завершения оплаты.');
    locked.current = true; setPaying(true); setSoundError(false);
    const ready = unlockAudio();
    try {
      const result = await action();
      void playSound('success', ready);
      return result;
    } catch (error) {
      if (error.status === 402) void playSound('failure', ready);
      throw error;
    } finally { locked.current = false; setPaying(false); }
  }, []);
  useEffect(() => () => { source.current?.stop(); void context.current?.close(); }, []);
  return <PaymentContext.Provider value={{ pay, paying, soundError, retrySound: () => lastSound.current && playSound(lastSound.current, unlockAudio()) }}>{children}</PaymentContext.Provider>;
}
export const usePayment = () => useContext(PaymentContext);
