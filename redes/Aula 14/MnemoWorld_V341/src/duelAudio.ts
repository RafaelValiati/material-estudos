/** Sons sintetizados localmente, sem arquivos externos. Tocam apenas após interação. */
export type DuelSound = 'select'|'summon'|'spell'|'attack'|'enemy'|'hit'|'miss'|'turn'|'win'|'lose';
let audio:AudioContext|null=null;
export function playDuelSound(kind:DuelSound,enabled=true){
 if(!enabled||typeof window==='undefined')return;
 try{
  const ctor=window.AudioContext;
  if(!ctor)return;
  if(!audio)audio=new ctor();
  if(audio.state==='suspended')void audio.resume();
  const ctx=audio,now=ctx.currentTime;
  const notes:Record<DuelSound,number[]>={select:[540],summon:[360,520,780],spell:[720,980,660],attack:[290,140],enemy:[190,125],hit:[120,75],miss:[310,210],turn:[370,480],win:[480,600,780],lose:[340,240,170]};
  const wave:OscillatorType=kind==='spell'||kind==='summon'?'sine':kind==='hit'||kind==='enemy'?'sawtooth':'triangle';
  notes[kind].forEach((frequency,i)=>{
   const start=now+i*.07,osc=ctx.createOscillator(),gain=ctx.createGain();
   osc.type=wave;osc.frequency.setValueAtTime(frequency,start);
   osc.frequency.exponentialRampToValueAtTime(Math.max(60,frequency*(kind==='attack'||kind==='enemy'?.5:1.06)),start+.11);
   gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(kind==='hit'?.045:.035,start+.018);
   gain.gain.exponentialRampToValueAtTime(.0001,start+.18);
   osc.connect(gain).connect(ctx.destination);osc.start(start);osc.stop(start+.2);
  });
 }catch{/* Navegadores sem WebAudio continuam jogáveis. */}
}
