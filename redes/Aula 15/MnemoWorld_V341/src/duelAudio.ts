export type DuelSound = 'select'|'draw'|'attack'|'enemy'|'hit'|'summon'|'spell'|'miss'|'turn'|'win'|'lose';

const preference = 'mnemo.duel.sound.enabled';
const volumeKey = 'mnemo.duel.softVolume';
const gestures = {
  draw:   {duration:.19, softness:.050},
  summon: {duration:.22, softness:.038},
  spell:  {duration:.31, softness:.028},
  hit:    {duration:.13, softness:.022},
} as const;
type Gesture = keyof typeof gestures;
let context: AudioContext | undefined;
let output: GainNode | undefined;
let generation = 0;
let nextStart = 0;
const buffers = new Map<Gesture, AudioBuffer>();

export function duelSoundEnabled() {
  try { return localStorage.getItem(preference) !== 'off'; } catch { return true; }
}

export function duelVolume() {
  try {
    const stored = localStorage.getItem(volumeKey);
    const value = stored === null ? 30 : Number(stored);
    return Number.isFinite(value) ? Math.max(0,Math.min(100,value)) : 30;
  } catch { return 30; }
}

function applyVolume(enabled: boolean, volume: number) {
  if (context && output) output.gain.setTargetAtTime(enabled ? volume / 100 * .045 : 0, context.currentTime, .015);
}

export function setDuelVolume(value: number) {
  const volume = Math.max(0,Math.min(100,value));
  try { localStorage.setItem(volumeKey,String(volume)); } catch { /* Preferência opcional. */ }
  applyVolume(duelSoundEnabled(),volume);
}

export function setDuelSoundEnabled(enabled: boolean) {
  generation++;
  try { localStorage.setItem(preference, enabled ? 'on' : 'off'); } catch { /* Sessão privada. */ }
  applyVolume(enabled,duelVolume());
}

// Fricção de papel com duas etapas de filtragem e envelope sem ataque abrupto.
function brush(ctx: AudioContext, kind: Gesture) {
  const cached = buffers.get(kind);
  if (cached) return cached;
  const {duration,softness} = gestures[kind];
  const rate = 24000;
  const buffer = ctx.createBuffer(1,Math.ceil(duration*rate),rate);
  const data = buffer.getChannelData(0);
  let smooth = 0, body = 0, baseline = 0, peak = 0;
  for (let i=0;i<data.length;i++) {
    smooth += softness * (Math.random()*2-1-smooth);
    body += .16 * (smooth-body);
    baseline += .017 * (body-baseline);
    const envelope = Math.sin(Math.PI*i/(data.length-1));
    data[i] = (body-baseline)*envelope*envelope;
    peak = Math.max(peak,Math.abs(data[i]));
  }
  if (peak) for (let i=0;i<data.length;i++) data[i] /= peak;
  buffers.set(kind,buffer);
  return buffer;
}

export function playDuelSound(kind: DuelSound, enabled = true) {
  if (!(kind in gestures) || !enabled || !duelSoundEnabled() || !duelVolume() || typeof AudioContext === 'undefined') return;
  try {
    const ctx = context ??= new AudioContext();
    if (!output) {
      output = ctx.createGain();
      output.gain.value = duelVolume()/100*.045;
      output.connect(ctx.destination);
    }
    const ticket = generation;
    const play = () => {
      if (!output || ticket !== generation || ctx.currentTime < nextStart) return;
      const sample = brush(ctx,kind as Gesture);
      nextStart = ctx.currentTime+sample.duration+.12;
      const source = ctx.createBufferSource();
      source.buffer = sample;
      source.connect(output);
      source.onended = () => source.disconnect();
      source.start();
    };
    if (ctx.state === 'running') play();
    else void ctx.resume().then(play).catch(()=>{});
  } catch { /* A partida pode prosseguir sem saída de áudio. */ }
}
