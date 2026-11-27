/**
 * MediaPipe HandLandmarker wrapper.
 *
 * The WASM runtime and the .task model are served from this site (see /vendor and
 * /models) so a CDN change or outage can never break the demo.
 */

const VISION_URL = new URL("../vendor/mediapipe/vision_bundle.mjs", import.meta.url);
const WASM_PATH = new URL("../vendor/mediapipe/wasm", import.meta.url).href;
const MODEL_PATH = new URL("../models/hand_landmarker.task", import.meta.url).href;

let modulePromise = null;

async function loadModule() {
  if (!modulePromise) modulePromise = import(VISION_URL.href);
  return modulePromise;
}

export class HandTracker {
  constructor() {
    this.landmarker = null;
    this.video = null;
    this.stream = null;
    this.running = false;
    this.lastTs = -1;
    this.fps = 0;
    this._fpsAccum = 0;
    this._fpsCount = 0;
    this._raf = 0;
  }

  /**
   * Loading is idempotent: the page may pre-warm the model while the user is
   * still reading, and the button may call in right after. Both share one run.
   */
  async init(onProgress = () => {}) {
    if (this.landmarker) return this.landmarker;
    if (!this._initPromise) {
      this._initPromise = this._create(onProgress).finally(() => {
        this._initPromise = null;
      });
    }
    return this._initPromise;
  }

  async _create(onProgress) {
    onProgress("runtime");
    const { FilesetResolver, HandLandmarker } = await loadModule();

    const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
    onProgress("model");

    const create = (delegate) =>
      HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_PATH, delegate },
        runningMode: "VIDEO",
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

    try {
      this.landmarker = await create("GPU");
    } catch (error) {
      console.warn("[tracker] GPU delegate unavailable, falling back to CPU", error);
      this.landmarker = await create("CPU");
    }
    onProgress("ready");
    return this.landmarker;
  }

  /**
   * Ask for the camera on its own, with no work in front of it. Browsers only
   * honour getUserMedia while the click that caused it still counts as user
   * activation, and awaiting a slow model download burns that activation —
   * Safari then fails silently. So the click handler calls this first.
   */
  async requestStream(facing = "user") {
    if (!navigator.mediaDevices?.getUserMedia) {
      const error = new Error("camera-unsupported");
      error.name = "NotSupportedError";
      throw error;
    }
    // ideal, not exact: a desktop with one webcam should still open rather than
    // fail because it cannot honour a facing hint.
    const preferred = {
      video: {
        facingMode: { ideal: facing },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    };
    try {
      return await navigator.mediaDevices.getUserMedia(preferred);
    } catch (error) {
      // Virtual cameras, capture cards and some phones reject the ideal sizes
      // or the facingMode hint. One relaxed retry separates "too picky" from
      // "actually unavailable".
      const retryable = [
        "OverconstrainedError",
        "ConstraintNotSatisfiedError",
        "NotReadableError",
        "TrackStartError",
        "AbortError",
      ];
      if (!retryable.includes(error?.name)) throw error;
      return navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing } },
        audio: false,
      });
    }
  }

  async attach(video, stream) {
    this.video = video;
    this.stream = stream;
    video.srcObject = stream;
    // play() only settles once a frame arrives; a camera that is slow to wake
    // must not hold the launch state hostage, so both waits are bounded.
    const play = video.play().catch(() => {});
    if (video.readyState < 2) {
      await Promise.race([
        play,
        new Promise((resolve) => video.addEventListener("loadeddata", resolve, { once: true })),
        new Promise((resolve) => setTimeout(resolve, 4000)),
      ]);
    }
    return stream;
  }

  async openCamera(video, facing = "user") {
    const stream = await this.requestStream(facing);
    await this.attach(video, stream);
    return stream;
  }

  start(onFrame) {
    if (this.running) return;
    this.running = true;
    this.lastTs = -1;

    const tick = () => {
      if (!this.running) return;
      const video = this.video;
      if (video && video.readyState >= 2 && video.videoWidth) {
        const now = performance.now();
        if (now !== this.lastTs) {
          this.lastTs = now;
          let result = null;
          try {
            result = this.landmarker.detectForVideo(video, now);
          } catch (error) {
            console.warn("[tracker] detect failed", error);
          }
          if (result) {
            this._countFrame(now);
            onFrame({
              landmarks: result.landmarks || [],
              handedness: (result.handednesses || []).map((h) => h[0]),
              fps: Math.round(this.fps),
              ts: now,
            });
          }
        }
      }
      this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  }

  _countFrame(now) {
    if (!this._lastFrameAt) this._lastFrameAt = now;
    this._fpsCount++;
    if (now - this._lastFrameAt > 500) {
      this.fps = (this._fpsCount * 1000) / (now - this._lastFrameAt);
      this._fpsCount = 0;
      this._lastFrameAt = now;
    }
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this._raf);
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
    }
  }
}
