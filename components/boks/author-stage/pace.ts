/**
 * How many pixels the moving cloth is drawn with. The lighting is paid per
 * pixel, so a phone that falls behind gets fewer while the curtain moves,
 * and a sharper still once it rests. A screen that is simply slow (30 frames
 * a second in a phone's power saving) gains nothing from that: when a step
 * down does not help, the pixels come back and stay.
 */
const moving = [2_150_000, 1_100_000, 600_000];
const resting = [4_800_000, 2_150_000, 1_600_000];
/** Slower than about 45 frames a second. */
const slow = 22;
const sample = 8;

export class Pace {
  private level = 0;
  private final = false;
  private last = -Infinity;
  private gaps: number[] = [];
  private before = 0;

  budget(inMotion: boolean, now: number) {
    const gap = now - this.last;
    this.last = now;
    if (!inMotion || gap > 250) {
      // A pause is not a slow frame.
      this.gaps = [];
    } else if (!this.final && gap > 1) {
      this.gaps.push(gap);
      if (this.gaps.length === sample) this.judge();
    }
    return (inMotion ? moving : resting)[this.level];
  }

  private judge() {
    // The middle one: a single hitch says nothing about the pace.
    const typical = this.gaps.sort((a, b) => a - b)[sample / 2];
    this.gaps = [];
    if (this.level > 0 && this.before && typical > this.before * 0.85) {
      this.level--;
      this.final = true;
    } else if (typical > slow && this.level < moving.length - 1) {
      this.before = typical;
      this.level++;
    } else {
      this.before = 0;
    }
  }
}
