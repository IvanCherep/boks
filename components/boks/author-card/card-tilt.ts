/**
 * How a визитка leans under the pointer (designer's `tilt.js`, v152): exact
 * critically damped motion, the same at any frame rate. Velocity is kept when
 * the pointer turns or comes back while the card is still settling.
 */

type Axis = { value: number; velocity: number; target: number };
const axis = (): Axis => ({ value: 0, velocity: 0, target: 0 });

function advance(state: Axis, rate: number, seconds: number) {
  const offset = state.value - state.target;
  const drift = state.velocity + rate * offset;
  const decay = Math.exp(-rate * seconds);
  state.value = state.target + (offset + drift * seconds) * decay;
  state.velocity = (state.velocity - rate * drift * seconds) * decay;
  if (Math.abs(state.value - state.target) < 0.001 && Math.abs(state.velocity) < 0.015) {
    state.value = state.target;
    state.velocity = 0;
    return false;
  }
  return true;
}

export type CardTilt = ReturnType<typeof createCardTilt>;

/** `x` and `y` run from -1 to 1 across the card, `lift` from 0 to 1. */
export function createCardTilt() {
  const horizontal = axis();
  const vertical = axis();
  const lift = axis();
  return {
    get x() { return horizontal.value * lift.value; },
    get y() { return vertical.value * lift.value; },
    get lift() { return lift.value; },
    aim(x: number, y: number) {
      horizontal.target = x;
      vertical.target = y;
      // From flat, the pointer may come in anywhere without a visible jump.
      if (!lift.value && !lift.velocity) {
        horizontal.value = x;
        vertical.value = y;
        horizontal.velocity = vertical.velocity = 0;
      }
      lift.target = 1;
    },
    release() { lift.target = 0; },
    /** Moves by `seconds`; false when at rest. */
    step(seconds: number) {
      const rising = advance(lift, lift.target ? 14 : 11.5, seconds);
      const turning = advance(horizontal, 23, seconds);
      const tipping = advance(vertical, 23, seconds);
      return rising || (lift.value > 0 && (turning || tipping));
    },
  };
}
