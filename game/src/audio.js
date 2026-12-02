// Tiny WebAudio blips, synthesised at play time: no sound files, no network. Each effect is
// one short oscillator note (or two), so the garden answers every action at once.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context === null) {
      try {
        const Ctor = window.AudioContext ?? window.webkitAudioContext;
        context = Ctor ? new Ctor() : null;
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function blip(frequency, duration, type, volume, when = 0) {
    const ctx = ensure();
    if (ctx === null) return;
    try {
      const start = ctx.currentTime + when;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    } catch {
      // Sound is garnish: a failed note never breaks the game.
    }
  }

  return {
    /** A soft pop when a seed goes in. */
    plant() { blip(320, 0.12, 'sine', 0.12); blip(480, 0.1, 'sine', 0.08, 0.05); },
    /** A falling sprinkle while the can tips. */
    water() { blip(900, 0.08, 'sine', 0.06); blip(700, 0.08, 'sine', 0.06, 0.07); blip(520, 0.1, 'sine', 0.06, 0.14); },
    /** A bright two-note chime for a harvest; higher when the combo is hot. */
    harvest(combo) {
      const lift = (combo - 1) * 90;
      blip(660 + lift, 0.12, 'triangle', 0.12);
      blip(990 + lift, 0.16, 'triangle', 0.1, 0.07);
    },
    /** A low buzz when a pest is shooed. */
    shoo() { blip(180, 0.14, 'square', 0.07); },
    /** A sad descending note when a crop dies. */
    wither() { blip(220, 0.3, 'sawtooth', 0.06); blip(150, 0.35, 'sawtooth', 0.05, 0.12); },
    /** A gentle bell when a new day dawns. */
    dawn() { blip(523, 0.2, 'sine', 0.08); blip(784, 0.28, 'sine', 0.07, 0.12); },
    /** A short click for a button or a tool change. */
    click() { blip(600, 0.05, 'sine', 0.06); },
    /** A dull thud for a refused action. */
    denied() { blip(140, 0.12, 'square', 0.06); },
  };
}
