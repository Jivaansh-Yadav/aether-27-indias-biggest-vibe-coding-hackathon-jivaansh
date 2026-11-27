/**
 * Canvas overlay: skeleton, joints, and the hold ring.
 * Everything is drawn in CSS pixels; the video supplies the background.
 */

const HOLD = "255, 138, 117";   // coral: still holding
const LOCKED = "52, 211, 153";  // mint: committed

const EDGES = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const FINGER_CHAINS = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
];

export class Overlay {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.dpr = 1;
    this.w = 0;
    this.h = 0;
    // The selfie camera is previewed mirrored, so the skeleton mirrors with it.
    // The rear camera is not, and neither is its skeleton.
    this.mirror = true;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(1, Math.round(rect.width));
    this.h = Math.max(1, Math.round(rect.height));
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  /** Map normalised landmark coords onto the visible (cover-cropped) canvas. */
  projector(video) {
    const vw = video?.videoWidth || 0;
    const vh = video?.videoHeight || 0;
    const flip = this.mirror ? (x) => 1 - x : (x) => x;
    if (vw && vh) {
      const scale = Math.max(this.w / vw, this.h / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      const ox = (this.w - dw) / 2;
      const oy = (this.h - dh) / 2;
      return (p) => ({ x: ox + flip(p.x) * dw, y: oy + p.y * dh, s: dw });
    }
    // No video: treat the frame as the canvas box.
    return (p) => ({ x: flip(p.x) * this.w, y: p.y * this.h, s: this.w });
  }

  clear() {
    this.ctx.clearRect(0, 0, this.w, this.h);
  }

  /**
   * @param {Array} hands  [{landmarks, progress, state, word}]
   * @param {HTMLVideoElement} video
   */
  draw(hands, video) {
    const ctx = this.ctx;
    this.clear();
    if (!hands?.length) return;

    const project = this.projector(video);

    hands.forEach((hand, index) => {
      const lm = hand.landmarks;
      const pts = lm.map(project);
      const tone = hand.state === "committed" || hand.state === "locked" ? LOCKED : HOLD;

      // palm membrane
      ctx.beginPath();
      [0, 5, 9, 13, 17].forEach((i, n) => {
        if (n === 0) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      });
      ctx.closePath();
      ctx.fillStyle = `rgba(${tone}, 0.07)`;
      ctx.fill();

      // bones
      ctx.lineCap = "round";
      ctx.lineWidth = 1.35;
      ctx.strokeStyle = `rgba(${tone}, 0.82)`;
      ctx.shadowColor = `rgba(${tone}, 0.55)`;
      ctx.shadowBlur = 7;
      ctx.beginPath();
      for (const [a, b] of EDGES) {
        ctx.moveTo(pts[a].x, pts[a].y);
        ctx.lineTo(pts[b].x, pts[b].y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // joints
      for (let i = 0; i < pts.length; i++) {
        const isTip = [4, 8, 12, 16, 20].includes(i);
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, isTip ? 3.1 : 1.9, 0, Math.PI * 2);
        ctx.fillStyle = isTip ? `rgba(${tone}, 0.95)` : "rgba(255, 255, 255, 0.82)";
        ctx.fill();
      }

      // hold ring, centred on the palm so it frames the hand
      const progress = hand.progress || 0;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const p of pts) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const radius = Math.max(34, Math.hypot(maxX - minX, maxY - minY) * 0.40);

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${tone}, 0.16)`;
      ctx.lineWidth = 1;
      ctx.stroke();

      if (progress > 0.005) {
        const start = -Math.PI / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, start, start + Math.PI * 2 * progress);
        ctx.strokeStyle = `rgba(${tone}, 0.95)`;
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.shadowColor = `rgba(${tone}, 0.8)`;
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // a faint tick at the end of the arc reads like an instrument needle
        const end = start + Math.PI * 2 * progress;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(end) * radius, cy + Math.sin(end) * radius, 3.4, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${tone}, 1)`;
        ctx.fill();
      }

      if (index === 0 && hand.label) {
        // small glyph under the wrist when the app is unsure
        if (hand.state === "low") {
          ctx.beginPath();
          ctx.arc(cx, cy, radius + 8, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
          ctx.setLineDash([2, 5]);
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    });
  }
}

