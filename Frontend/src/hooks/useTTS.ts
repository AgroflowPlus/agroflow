import { useCallback, useRef } from 'react';
import { BASE_URL } from '../services/apiConfig';

function browserSpeak(text: string, onEnd?: () => void) {
  if (!('speechSynthesis' in window)) { onEnd?.(); return; }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  const voice =
    voices.find((v) => v.lang.replace('_', '-').toLowerCase() === 'en-ng') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  if (voice) { u.voice = voice; u.lang = voice.lang; } else { u.lang = 'en-NG'; }
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
}

export function useTTS() {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const speak = useCallback(async (
    text: string,
    language: string = 'english',
    onEnd?: () => void,
  ) => {
    try {
      // Stop any currently playing audio
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }

      const token = localStorage.getItem('agf_token');

      const res = await fetch(`${BASE_URL}/voice/speak`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text, language }),
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      // Convert base64 to audio blob and play
      const byteChars   = atob(data.audio);
      const byteNumbers = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) {
        byteNumbers[i] = byteChars.charCodeAt(i);
      }
      const blob     = new Blob([byteNumbers], { type: data.mimeType });
      const url      = URL.createObjectURL(blob);
      const audio    = new Audio(url);
      audioRef.current = audio;

      audio.onended = () => {
        URL.revokeObjectURL(url);
        audioRef.current = null;
        onEnd?.();
      };

      audio.onerror = () => {
        URL.revokeObjectURL(url);
        audioRef.current = null;
        onEnd?.();
      };

      await audio.play();

    } catch (err: any) {
      console.error('TTS error:', err.message);
      if (language === 'yoruba') onEnd?.();      // an English voice can't read Yoruba
      else browserSpeak(text, onEnd);
    }
  }, []);

  const stop = useCallback(() => {
    window.speechSynthesis?.cancel();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
  }, []);

  return { speak, stop };
}