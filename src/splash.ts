/**
 * What a dolphin sounds like going through the water, as samples: a splash is not a
 * hiss. It is a sheet of water torn, dull within a tenth of a second; a hole closing
 * behind whatever went in, which is a bubble and rings, its note going up; and then
 * drops coming down one at a time, each a smaller bubble with a note of its own.
 * Worked out once when the sound is first turned on, and played back like a file.
 */
export type Splash = Float32Array<ArrayBuffer>

/** `into` the water, or out of it: out there is no hole to close, and more drops. */
export function splash(rate: number, into: boolean, rand: () => number = Math.random): Splash {
  const n = Math.floor(rate * 1.1)
  const d = new Float32Array(n)
  // The sheet: noise through a lowpass that shuts as it goes, twice over for the
  // slope, with the thump taken out from under it.
  let a = 0, b = 0, low = 0
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const hz = 420 + (into ? 2600 : 1900) * Math.exp(-t / 0.075)
    const k = 1 - Math.exp((-2 * Math.PI * hz) / rate)
    a += (rand() * 2 - 1 - a) * k
    b += (a - b) * k
    low += (b - low) * (1 - Math.exp((-2 * Math.PI * 190) / rate))
    const env = Math.min(t / (into ? 0.012 : 0.035), 1) * (Math.exp(-t / (into ? 0.085 : 0.07)) + 0.16 * Math.exp(-t / 0.27))
    d[i] = (b - low) * env * 1.5
  }
  // A bubble: a sine that goes up as it shrinks, and is gone in a few turns.
  const bubble = (at: number, hz: number, up: number, decay: number, level: number) => {
    let turn = 0
    for (let i = Math.floor(at * rate), j = 0; i < n && j < decay * 7 * rate; i++, j++) {
      const t = j / rate
      turn += (2 * Math.PI * hz * (1 + up * Math.min(t / (decay * 3), 1))) / rate
      d[i]! += Math.sin(turn) * Math.min(t / 0.003, 1) * Math.exp(-t / decay) * level
    }
  }
  if (into) {
    bubble(0.05 + rand() * 0.02, 190 + rand() * 60, 0.9, 0.045, 0.2)
    bubble(0.11 + rand() * 0.03, 330 + rand() * 90, 0.7, 0.028, 0.11)
  }
  const drops = into ? 20 : 26
  for (let k = 0; k < drops; k++) {
    // Thick at first, and further and further apart.
    const at = 0.07 + rand() ** 1.7 * 0.75
    bubble(at, 620 + rand() ** 1.5 * 1900, 0.12 + rand() * 0.3, 0.006 + rand() * 0.012, (0.03 + rand() ** 2 * 0.1) * Math.exp(-at * 1.6))
  }
  // Every one as loud as every other, and faded out by its end.
  let peak = 0
  for (let i = 0; i < n; i++) { d[i]! *= Math.min(1, (n - i) / (rate * 0.15)); peak = Math.max(peak, Math.abs(d[i]!)) }
  for (let i = 0; i < n; i++) d[i]! /= peak
  return d
}
