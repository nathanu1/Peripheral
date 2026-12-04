/**
 * Quiet cues: a soft tick on reveal, a lower one on dismiss, and a short vibration where
 * the device supports it (Android; iOS browsers cannot vibrate). Off unless turned on.
 */
import { useSettings } from '../store/settings';

let audio: AudioContext | null = null;

function tick(frequency: number) {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, audio.currentTime + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.06);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.07);
  } catch {
    // No audio is fine; the cue is optional.
  }
}

export function cue(kind: 'reveal' | 'dismiss') {
  const { sounds, haptics, voiceMode } = useSettings.getState();
  if (sounds || voiceMode) tick(kind === 'reveal' ? 880 : 440);
  if ((haptics || voiceMode) && kind === 'reveal') navigator.vibrate?.(8);
}
