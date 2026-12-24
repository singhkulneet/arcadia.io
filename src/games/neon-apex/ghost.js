// The time-trial ghost: your best lap, stored as a small list of whole numbers and played back.
export const GHOST_STEP = 0.2;
export const GHOST_MAX = 4000;   // numbers per track, enough for a lap of over three minutes

export function createRecorder() {
  let data = [], next = 0;
  return {
    restart() { data = []; next = 0; },
    // t is the time into the current lap.
    sample(t, car) {
      while (t >= next && data.length + 4 <= GHOST_MAX) {
        data.push(Math.round(car.x * 10), Math.round(car.y * 10), Math.round(car.z * 10), Math.round(car.h * 100));
        next += GHOST_STEP;
      }
    },
    take(time) { return { t: +time.toFixed(3), d: data.slice() }; }
  };
}

// Where the ghost is at time t into a lap, or null once its lap is over.
export function ghostAt(ghost, t) {
  const n = ghost.d.length / 4, f = t / GHOST_STEP, i = Math.floor(f);
  if (t < 0 || i >= n - 1) return null;
  const a = i * 4, b = a + 4, k = f - i, d = ghost.d;
  const mix = j => d[a + j] + (d[b + j] - d[a + j]) * k;
  let turn = (d[b + 3] - d[a + 3]) / 100;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  return { x: mix(0) / 10, y: mix(1) / 10, z: mix(2) / 10, h: d[a + 3] / 100 + turn * k };
}
