/** Generated ambience. Nothing here is a recording, so it works offline. */
export class Ambience {
  private ctx?: AudioContext; private out!: GainNode; private filter!: BiquadFilterNode; private osc: OscillatorNode[] = []; private last = -1; private level = 0;
  on = false;
  async set(on: boolean) {
    if (!this.ctx && !on) return;
    if (!this.ctx) {
      const c = this.ctx = new AudioContext(); this.out = c.createGain(); this.out.gain.value = 0;
      this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 500;
      const delay = c.createDelay(2), fb = c.createGain(); delay.delayTime.value = 0.62; fb.gain.value = 0.45;
      this.filter.connect(this.out); this.filter.connect(delay); delay.connect(fb).connect(delay); delay.connect(this.out); this.out.connect(c.destination);
      for (let i = 0; i < 8; i++) {
        const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
        o.type = i % 2 ? 'triangle' : 'sawtooth'; o.detune.value = i % 2 ? 6 : -6; g.gain.value = 0.035;
        l.frequency.value = 0.05 + i * 0.017; lg.gain.value = 0.02; l.connect(lg).connect(g.gain); o.connect(g).connect(this.filter); o.start(); l.start(); this.osc.push(o);
      }
    }
    await this.ctx.resume(); this.on = on; this.last = -1;
    if (!this.on) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
  }
  chapter(i: number, root: number, chord: number[], cutoff: number, level: number) {
    if (!this.ctx || !this.on || i === this.last && level === this.level) return;
    this.last = i; this.level = level; const t = this.ctx.currentTime;
    this.osc.forEach((o, k) => o.frequency.setTargetAtTime(root * 2 ** (chord[(k >> 1) % chord.length]! / 12), t, 0.9));
    this.filter.frequency.setTargetAtTime(cutoff, t, 1.2); this.out.gain.setTargetAtTime(level, t, 1.2);
  }
}
