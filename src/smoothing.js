/**
 * The difference between a toy and something you would actually use: a single
 * frame should almost never type a letter. This layer votes, waits, and locks
 * out repeats until the hand has clearly changed.
 */

export class Committer {
  constructor({ holdMs = 520, minConf = 0.7 } = {}) {
    this.holdMs = holdMs;
    this.minConf = minConf;
    this.reset();
  }

  configure({ holdMs, minConf } = {}) {
    if (typeof holdMs === "number") this.holdMs = holdMs;
    if (typeof minConf === "number") this.minConf = minConf;
  }

  reset() {
    this.candidate = null;
    this.progress = 0;
    this.lastTick = 0;
    this.lastCommitAt = 0;
    this.lockLabel = null;
    this.released = true;
    this.otherLabelSince = 0;
    this.lastSeenAt = 0;
    this.state = "idle";
  }

  /**
   * @param {{label: string, confidence: number}|null} reading
   * @param {number} now milliseconds
   * @returns {{progress: number, committed: string|null, candidate: string|null, state: string}}
   */
  update(reading, now) {
    const dt = this.lastTick ? Math.min(120, now - this.lastTick) : 16;
    this.lastTick = now;

    const label = reading?.label && reading.label !== "?" ? reading.label : null;

    if (!label) {
      this.candidate = null;
      this.progress = Math.max(0, this.progress - dt / 320);
      this.state = reading ? "low" : "idle";
      if (now - this.lastSeenAt > 450) this.released = true;
      return this.snapshot(null);
    }

    this.lastSeenAt = now;

    // Seeing a *different* sign releases the repeat lock even when that sign is
    // too uncertain to type — otherwise "LL" in a word can never be spelled.
    if (this.lockLabel && label !== this.lockLabel) {
      if (!this.otherLabelSince) this.otherLabelSince = now;
      if (now - this.otherLabelSince > 200) this.released = true;
    } else {
      this.otherLabelSince = 0;
    }

    if (reading.confidence < this.minConf) {
      this.candidate = label;
      this.progress = Math.max(0, this.progress - dt / 700);
      this.state = "low";
      return this.snapshot(null);
    }

    if (label !== this.candidate) {
      this.candidate = label;
      this.progress = 0;
      if (label !== this.lockLabel) this.released = true;
    }

    this.progress = Math.min(1, this.progress + dt / this.holdMs);
    this.state = this.lockLabel === label && !this.released ? "locked" : "holding";

    if (this.progress >= 1 && now - this.lastCommitAt > 320 && this.released) {
      this.lastCommitAt = now;
      this.lockLabel = label;
      this.released = false;
      this.otherLabelSince = 0;
      this.progress = 0;
      this.state = "locked";
      return this.snapshot(label);
    }

    return this.snapshot(null);
  }

  snapshot(committed) {
    return {
      progress: this.progress,
      committed,
      candidate: this.candidate,
      state: this.state,
    };
  }
}

/**
 * Majority vote over a short window, used when the raw classifier flickers
 * between two adjacent shapes (M/N, U/V, S/A).
 */
export class VoteWindow {
  constructor(size = 7) {
    this.size = size;
    this.items = [];
  }

  push(reading) {
    const label = reading?.label && reading.label !== "?" ? reading.label : null;
    if (!label) {
      this.items.length = 0;
      return null;
    }
    this.items.push({ label, confidence: reading.confidence });
    if (this.items.length > this.size) this.items.shift();

    const tally = new Map();
    for (const item of this.items) {
      const prev = tally.get(item.label) || { count: 0, conf: 0 };
      tally.set(item.label, { count: prev.count + 1, conf: Math.max(prev.conf, item.confidence) });
    }

    let best = null;
    for (const [label, v] of tally) {
      if (!best || v.count > best.count) best = { label, ...v };
    }
    if (!best || best.count < Math.ceil(this.size * 0.6)) return null;
    return { label: best.label, confidence: best.conf };
  }

  clear() {
    this.items.length = 0;
  }
}

/** Turn spelled text into something worth hearing. */
const TIDY = new Map([
  ["HELO", "HELLO"],
  ["HELLO", "HELLO"],
  ["THANKS", "THANKS"],
  ["THX", "THANKS"],
  ["PLS", "PLEASE"],
  ["PLZ", "PLEASE"],
  ["AR", "ARE"],
  ["U", "YOU"],
  ["UR", "YOUR"],
  ["IM", "I'M"],
  ["IAM", "I AM"],
  ["NAME", "NAME"],
  ["GOOD", "GOOD"],
  ["MORNIN", "MORNING"],
  ["NITE", "NIGHT"],
  ["WELCOM", "WELCOME"],
  ["SORY", "SORRY"],
  ["SORRY", "SORRY"],
  ["HELP", "HELP"],
  ["YES", "YES"],
  ["NO", "NO"],
]);

export function tidy(text) {
  if (!text) return text;
  return text
    .trim()
    .split(/\s+/)
    .map((word) => {
      const clean = word.replace(/[^A-Z']/gi, "").toUpperCase();
      if (!clean) return word;
      return TIDY.get(clean) || word;
    })
    .join(" ");
}
