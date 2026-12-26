// The test sound. The generator and the page share it, so the true position of every pulse is known.
export const seconds = 10;
const times = [0.25, 0.9, 1.7, 2.35, 3.3, 4.05, 4.9, 5.75, 6.4, 7.3, 8.1, 8.95];
const pulseLength = 0.006;
// Each stem has its own slot, so that its pulses can be found in a mix of all stems
export const pulseTimes = (slot, channel) => times.map((time) => time + slot * 0.02 + channel * 0.2);
export const pulse = (t) => (t < 0 || t >= pulseLength ? 0 : 0.6 * Math.sin(2 * Math.PI * 1500 * t) * Math.sin((Math.PI * t) / pulseLength) ** 2);

export function makeStem(rate, channels, slot, { clicks = true } = {}) {
  return Array.from({ length: channels }, (_, channel) => {
    const samples = new Float32Array(seconds * rate);
    for (let i = 0; i < samples.length; i += 1) samples[i] = 0.02 * Math.sin(2 * Math.PI * (220 + 40 * slot) * (i / rate));
    for (const time of clicks ? pulseTimes(slot, channel) : []) {
      const first = Math.ceil(time * rate);
      for (let i = first; i < first + Math.ceil(pulseLength * rate) && i < samples.length; i += 1) samples[i] += pulse(i / rate - time);
    }
    return samples;
  });
}

// How far each pulse is from its true position, in milliseconds. null means that it was not found
export function findPulses(samples, rate, slot, channel, { reachMs = 8, until = Infinity } = {}) {
  const length = Math.ceil(pulseLength * rate);
  const reach = Math.ceil((reachMs / 1000) * rate);
  return pulseTimes(slot, channel).filter((time) => time + pulseLength + reachMs / 1000 < Math.min(until, samples.length / rate)).map((time) => {
    const base = Math.round(time * rate);
    const shape = Float32Array.from({ length }, (_, i) => pulse(i / rate));
    const energy = shape.reduce((sum, value) => sum + value * value, 0);
    const match = (by) => { let sum = 0; for (let i = 0; i < length; i += 1) sum += (samples[base + by + i] ?? 0) * shape[i]; return sum / energy; };
    let best = -reach;
    let height = -Infinity;
    for (let by = -reach; by <= reach; by += 1) { const value = match(by); if (value > height) { height = value; best = by; } }
    if (height < 0.4) return null;
    const [before, after] = [match(best - 1), match(best + 1)];
    const part = (before - after) / (2 * (before - 2 * height + after) || 1);
    return ((base + best + part) / rate - time) * 1000;
  });
}
