// Click sounds are made on the fly with Web Audio. There are no sound files.
import { state, switchType } from './state.js';

let ctx, noise;
function ready() {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * .06, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
}

// phase "down" is the snap, "up" the lighter return. pan puts it on the side of the button you pressed.
export function click(phase = 'down', { type = state.switch, pan = 0, gain = 1 } = {}) {
  if (!state.sound) return;
  try {
    ready();
    const s = switchType(type), up = phase === 'up', t = ctx.currentTime;
    const out = ctx.createGain(); out.gain.value = s.level * gain * (up ? .5 : 1);
    const side = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (side) { side.pan.value = pan; out.connect(side).connect(ctx.destination); } else out.connect(ctx.destination);
    const f = s.pitch * (up ? 1.3 : 1) * (1 + (Math.random() - .5) * .03);
    [[f, 1, .012], [f * .43, .5, .024], [130, up ? .15 : .5, .03]].forEach(([hz, vol, decay]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = hz; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + decay);
      o.connect(g).connect(out); o.start(t); o.stop(t + decay + .01);
    });
    const n = ctx.createBufferSource(), band = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noise; band.type = 'bandpass'; band.frequency.value = 2200 + s.pitch * 1.4; band.Q.value = .7;
    g.gain.setValueAtTime(s.bite, t); g.gain.exponentialRampToValueAtTime(.0008, t + .012);
    n.connect(band).connect(g).connect(out); n.start(t);
  } catch { /* sound is a bonus, never a blocker */ }
}
export const tick = () => click('up', { type: 'soft', gain: .5 });
