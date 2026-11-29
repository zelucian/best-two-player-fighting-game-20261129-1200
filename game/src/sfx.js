// Ember Clash — synthesized sound: every effect and the music loop are built
// from oscillators and filtered noise at run time, so the game ships no audio
// files. The context is created lazily on the first user gesture (autoplay
// policy); staged screenshots never touch it.
export function createSfx() {
  let ctx = null;
  let master = null;
  let musicTimer = null;
  let muted = false;
  let musicStep = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, slideTo) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  // A dark, driving loop: low pulse on the beat, a minor arpeggio above it.
  const BASS_LINE = [55, 55, 65.41, 49, 55, 55, 82.41, 73.42];
  const ARP_LINE = [220, 261.63, 329.63, 261.63, 220, 196, 246.94, 293.66];
  function musicTick() {
    if (!ctx || muted) return;
    const i = musicStep % 8;
    tone(BASS_LINE[i], 0.22, 'sawtooth', 0.16, BASS_LINE[i] * 0.98);
    if (musicStep % 2 === 0) tone(ARP_LINE[i], 0.16, 'triangle', 0.07);
    if (musicStep % 8 === 4) noise(0.05, 0.05, 6000);
    musicStep += 1;
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    startMusic() {
      if (!ensure() || musicTimer) return;
      musicTimer = window.setInterval(musicTick, 190);
    },
    stopMusic() {
      if (musicTimer) window.clearInterval(musicTimer);
      musicTimer = null;
    },
    punch() {
      noise(0.09, 0.5, 900, 300);
      tone(140, 0.1, 'sine', 0.5, 60);
    },
    kick() {
      noise(0.13, 0.6, 600, 180);
      tone(110, 0.16, 'sine', 0.6, 45);
    },
    block() {
      tone(1200, 0.05, 'square', 0.12, 900);
      noise(0.05, 0.18, 3200);
    },
    whiff() {
      noise(0.07, 0.12, 1800, 500);
    },
    fireball() {
      noise(0.35, 0.35, 700, 2600);
      tone(220, 0.3, 'sawtooth', 0.12, 440);
    },
    lunge() {
      noise(0.22, 0.4, 2400, 500);
      tone(330, 0.2, 'sawtooth', 0.14, 110);
    },
    hit() {
      noise(0.08, 0.45, 1400, 500);
      tone(180, 0.08, 'square', 0.22, 90);
    },
    ko() {
      tone(90, 0.7, 'sine', 0.7, 30);
      noise(0.6, 0.5, 400, 90);
      tone(55, 0.9, 'sawtooth', 0.25, 28);
    },
    bell() {
      tone(880, 0.5, 'sine', 0.3);
      tone(1318, 0.4, 'sine', 0.18);
    },
    select() {
      tone(660, 0.07, 'triangle', 0.25, 880);
    },
    confirm() {
      tone(523, 0.09, 'triangle', 0.3);
      tone(784, 0.14, 'triangle', 0.3);
    },
    jump() {
      tone(300, 0.12, 'sine', 0.14, 620);
    },
    dash() {
      noise(0.12, 0.22, 3000, 800);
    },
  };
}
