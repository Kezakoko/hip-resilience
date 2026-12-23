/** Sons du chrono : bip court (3 dernières secondes), bip long (changement de phase), fin */
export type TimerSound = 'tick' | 'phase' | 'complete';

/** Un bip en retard de plus que ce délai n'a plus de sens : on ne le joue pas */
const MAX_DELAY_MS = 400;

let ctx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (ctx) return ctx;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (AudioCtx) ctx = new AudioCtx();
  return ctx;
}

/** À appeler pendant un appui : les téléphones n'autorisent le son qu'à ce moment-là */
export function unlockTimerSound(): void {
  try {
    const audio = getContext();
    if (audio && audio.state !== 'running') audio.resume().catch(() => {});
  } catch {
    // Son indisponible : le chrono fonctionne sans
  }
}

function playNotes(audio: AudioContext, sound: TimerSound): void {
  const note = (freq: number, offset: number, duration: number) => {
    const start = audio.currentTime + offset;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    // Onde triangulaire : ressort mieux qu'une sinusoïde sur un haut-parleur de téléphone
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.45, start + 0.01);
    gain.gain.setValueAtTime(0.45, start + duration * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  };

  if (sound === 'tick') {
    note(660, 0, 0.12);
  } else if (sound === 'phase') {
    note(1175, 0, 0.45);
  } else {
    note(1047, 0, 0.16);
    note(1319, 0.18, 0.16);
    note(1568, 0.36, 0.7);
  }
}

export function playTimerSound(sound: TimerSound): void {
  try {
    const audio = getContext();
    if (!audio) return;
    if (audio.state === 'running') {
      playNotes(audio, sound);
      return;
    }
    const askedAt = Date.now();
    audio
      .resume()
      .then(() => {
        if (Date.now() - askedAt < MAX_DELAY_MS) playNotes(audio, sound);
      })
      .catch(() => {});
  } catch {
    // Son indisponible : le chrono fonctionne sans
  }
}
