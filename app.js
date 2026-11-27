import { HandTracker } from "./src/tracker.js?v=111";
import { Overlay } from "./src/overlay.js?v=111";
import { classify, SPACE_GESTURE } from "./src/letters.js?v=111";
import {
  describe as describeSign,
  photoFor,
  ANGLES as SIGN_ANGLES,
} from "./src/signnotes.js?v=111";
import { palmSize } from "./src/normalize.js?v=111";
import { Committer, VoteWindow, tidy } from "./src/smoothing.js?v=111";
import * as speech from "./src/speech.js?v=111";
import { poseLandmarks } from "./src/hand.js?v=111";

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const t = (key, params) => (window.appI18n ? window.appI18n.t(key, params) : key);

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
// pose, then a short gap where the hand leaves frame — that gap is what re-arms
// the repeat lock, exactly as it would in front of a real camera.
const DEMO_WORD = "FOLLOW";
// Letters are held, then briefly released, so the demo exercises the same hold
// timer and repeat lock a real hand goes through.
const DEMO_STEPS = [...DEMO_WORD].flatMap((letter) => [
  { pose: letter, ms: 1120 },
  { pose: null, ms: 480 },
]);
const RECORD_FRAMES = 100;
const WORD_FRAMES = 64;
const SETTINGS_KEY = "hts.settings.v1";

const state = {
  view: "translate",
  input: "idle", // idle | camera | demo
  facing: "user", // user | environment
  cameraCount: 0,
  flipping: false,
  card: null,
  caption: "",
  reading: null,
  hands: [],
  committer: new Committer({ holdMs: 520, minConf: 0.65 }),
  votes: new VoteWindow(7),
  lastSpoken: "",
  speakTimer: 0,
  fps: 0,
  demoFrame: 0,
  demoCycle: -1,
  rafId: 0,
  busy: false,
  settings: {
    holdMs: 520,
    minConf: 0.65,
    tidy: true,
    autoSpeak: true,
    voiceURI: "",
    rate: 0.95,
  },
};

const el = {};

/* ------------------------------------------------------------------ boot */

async function boot() {
  cacheElements();
  // Handlers first: the empty card is already painted in HTML, so a click in
  // the first second must still open the camera.
  bindUI();
  // Then give the dictionaries a moment so the card can be re-resolved from
  // its keys instead of showing raw strings.
  await Promise.race([
    window.appI18n?.ready?.catch(() => {}) || Promise.resolve(),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]);
  buildSignGrid();
  buildAngleSwitch();
  moveTabPill({ instant: true });
  document.fonts?.ready.then(() => moveTabPill({ instant: true }));
  renderSignLetter();
  initMoreSections();
  restoreSettings();
  loadQuizStats();
  await loadSession();
  renderAll();
  applyCard();
  el.overlay.resize();
  syncMeta();
  measureBannerOffset();
  window.setTimeout(measureBannerOffset, 500);
  window.addEventListener("load", measureBannerOffset);
  setupSpeech();
  prewarmTracker();
  // The rail model is decoration until it is looked at, so let the tracker and
  // dictionaries settle first; Three.js loads on the first frame of the card.
  // A hard timeout backs up requestIdleCallback, which some browsers throttle
  // inside background tabs and iframes.
  window.addEventListener("app:localechange", () => {
    syncMeta();
    renderAll();
    renderQuiz();
    if (el.sheet && !el.sheet.hidden) applySheetTitle(state.view);
    applyCard();
    moveTabPill({ instant: true });
  });
  window.addEventListener("resize", () => {
    el.overlay.resize();
    measureBannerOffset();
    moveTabPill({ instant: true });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) speech.cancel();
  });
}

/**
 * Fetch the runtime and the hand model while the page is idle, so the click
 * that opens the camera does not also wait on 8 MB. Cheap connections opt out.
 */
function prewarmTracker() {
  const conn = navigator.connection;
  if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ""))) return;
  const run = () => {
    if (state.input === "camera" || tracker.landmarker) return;
    tracker.init().catch((error) => console.warn("[tracker] prewarm failed", error));
  };
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(run, { timeout: 4000 });
  } else {
    window.setTimeout(run, 2500);
  }
}

/** Static metadata that the i18n binding attributes cannot reach. */
function syncMeta() {
  const description = document.querySelector('meta[data-meta="description"]');
  if (description) description.setAttribute("content", t("meta.description"));
}

/**
 * The host preview can pin a chrome bar above the app. Fixed panels have to start
 * below it, so measure the app shell's offset once and publish it as a variable.
 */
function measureBannerOffset() {
  const shell = document.querySelector(".shell");
  if (!shell) return;
  const top = Math.max(0, Math.round(shell.getBoundingClientRect().top));
  document.documentElement.style.setProperty("--banner-offset", `${top}px`);
}

function cacheElements() {
  el.stage = $("#stage");
  el.video = $("#cam");
  el.canvas = $("#overlay");
  el.overlay = new Overlay(el.canvas);
  el.seenLetter = $("#seenLetter");
  el.seenConf = $("#seenConf");
  el.ladder = $("#ladder");
  el.railLadder = $("#railLadder");
  el.deviceBadge = $("#deviceBadge");
  el.inputTag = $("#inputTag");
  el.fpsTag = $("#fpsTag");
  el.stageEmpty = $("#stageEmpty");
  el.stageToast = $("#stageToast");
  el.startCamBtn = $("#startCamBtn");
  el.openTabBtn = $("#openTabBtn");
  el.stopCamBtn = $("#stopCamBtn");
  el.flipCamBtn = $("#flipCamBtn");
  el.caption = $("#captionText");
  el.captionStats = $("#captionStats");
  el.tidyNote = $("#tidyNote");
  el.sourceNote = $("#sourceNote");
  el.holdInput = $("#holdInput");
  el.holdOut = $("#holdOut");
  el.confInput = $("#confInput");
  el.confOut = $("#confOut");
  el.tidyInput = $("#tidyInput");
  el.voiceSelect = $("#voiceSelect");
  el.rateInput = $("#rateInput");
  el.rateOut = $("#rateOut");
  el.recognitionSummary = $("#recognitionSummary");
  el.resetTuningBtn = $("#resetTuningBtn");
  el.signPhoto = $("#signPhoto");
  el.signPhotoMini = $("#signPhotoMini");
  el.signRailLetter = $("#signRailLetter");
  el.signRailNote = $("#signRailNote");
  el.signHeroLetter = $("#signHeroLetter");
  el.signHeroGhost = $("#signHeroGhost");
  el.signLiveLetter = $("#signLiveLetter");
  el.signLiveText = $("#signLiveText");
  el.signFingers = $("#signFingers");
  el.signExtra = $("#signExtra");
  el.signGrid = $("#signGrid");
  el.signWordInput = $("#signWordInput");
  el.signWordClear = $("#signWordClear");
  el.openSignsBtn = $("#openSignsBtn");
  el.aboutLink = $("#aboutLink");
  el.sheet = $("#sheet");
  el.scrim = $("#sheetScrim");
  el.sheetBody = $(".sheet-body");
  el.sheetTitle = $("#sheetTitle");
  el.quizPhoto = $("#quizPhoto");
  el.quizScore = $("#quizScore");
  el.quizStreak = $("#quizStreak");
  el.quizBest = $("#quizBest");
  el.quizCount = $("#quizCount");
  el.quizProgressBar = $("#quizProgressBar");
  el.quizStageSign = $("#quizStageSign");
  el.quizStageLetter = $("#quizStageLetter");
  el.quizLetterOptions = $("#quizLetterOptions");
  el.quizHandOptions = $("#quizHandOptions");
  el.quizFeedback = $("#quizFeedback");
  el.quizMark = $("#quizMark");
  el.quizFeedbackText = $("#quizFeedbackText");
  el.quizNext = $("#quizNext");
  el.quizResult = $("#quizResult");
  el.quizResultScore = $("#quizResultScore");
  el.quizResultLine = $("#quizResultLine");
  el.quizAgain = $("#quizAgain");
  el.quizAskLetter = $("#quizAskLetter");
  el.sheetKicker = $("#sheetKicker");
  el.panels = $$(".panel");
  el.tabs = $$(".tab");
  el.tabsBar = $(".tabs");
  el.tabPill = $(".tab-pill");
}

/* --------------------------------------------------------------- settings */

function restoreSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) Object.assign(state.settings, JSON.parse(raw));
  } catch (_e) {
    /* ignore */
  }
  const s = state.settings;
  el.holdInput.value = String(s.holdMs);
  el.confInput.value = String(s.minConf);
  el.tidyInput.checked = s.tidy;
  el.rateInput.value = String(s.rate);
  state.committer.configure({ holdMs: s.holdMs, minConf: s.minConf });
  syncSettingLabels();
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
  } catch (_e) {
    /* ignore */
  }
}

function syncSettingLabels() {
  el.holdOut.textContent = `${state.settings.holdMs} ms`;
  el.confOut.textContent = state.settings.minConf.toFixed(2);
  el.rateOut.textContent = state.settings.rate.toFixed(2);
  el.tidyNote.textContent = state.settings.tidy ? t("caption.tidyOn") : t("caption.tidyOff");
  el.tidyNote.dataset.state = state.settings.tidy ? "on" : "off";
  syncRecognitionSummary();
}

/** Plain-language echo of the tuning values, readable without opening them. */
function syncRecognitionSummary() {
  if (!el.recognitionSummary) return;
  const chips = [
    t("rail.sumHold", { s: (state.settings.holdMs / 1000).toFixed(2) }),
    t("rail.sumConf", { p: Math.round(state.settings.minConf * 100) }),
    t(state.settings.tidy ? "caption.tidyOn" : "caption.tidyOff"),
  ];
  el.recognitionSummary.replaceChildren(
    ...chips.map((label) => {
      const chip = document.createElement("span");
      chip.textContent = label;
      return chip;
    })
  );
}

const DEFAULTS = { holdMs: 520, minConf: 0.7, tidy: true, rate: 0.95 };

function resetTuning() {
  Object.assign(state.settings, {
    holdMs: DEFAULTS.holdMs,
    minConf: DEFAULTS.minConf,
    tidy: DEFAULTS.tidy,
    rate: DEFAULTS.rate,
  });
  el.holdInput.value = String(DEFAULTS.holdMs);
  el.confInput.value = String(DEFAULTS.minConf);
  el.tidyInput.checked = DEFAULTS.tidy;
  el.rateInput.value = String(DEFAULTS.rate);
  state.committer.configure({ holdMs: DEFAULTS.holdMs, minConf: DEFAULTS.minConf });
  saveSettings();
  syncSettingLabels();
  renderAll();
  showToast(t("toast.tuningReset"));
}

/* ------------------------------------------------------------ data load */

async function loadSession() {
  try {
  } catch (error) {
    console.warn("[store] unavailable", error);
    showToast(t("toast.storageOff"));
  }
}

/* --------------------------------------------------------------- speech */

/**
 * The caption is English fingerspelling, so it is spoken with an English voice
 * whatever the interface language is: a Japanese voice reading "HELLO" is not
 * the sound anyone is after. The voice picker still lists every installed voice.
 */
const SPEECH_LANG = "en-US";

function setupSpeech() {
  if (!speech.supported()) {
    el.voiceSelect.innerHTML = `<option>${t("rail.noVoices")}</option>`;
    return;
  }
  const fill = (voices) => {
    if (!voices.length) {
      el.voiceSelect.innerHTML = `<option value="">${t("rail.noVoices")}</option>`;
      return;
    }
    const current = state.settings.voiceURI;
    el.voiceSelect.innerHTML = "";
    const preferred = speech.defaultVoice(SPEECH_LANG);
    const all = voices.slice().sort((a, b) => a.lang.localeCompare(b.lang));
    for (const voice of all) {
      const option = document.createElement("option");
      option.value = voice.voiceURI;
      option.textContent = `${voice.name} · ${voice.lang}`;
      el.voiceSelect.appendChild(option);
    }
    if (current && all.some((v) => v.voiceURI === current)) el.voiceSelect.value = current;
    else if (preferred) el.voiceSelect.value = preferred.voiceURI;
  };
  speech.onVoices(fill);
  window.setTimeout(() => {
    if (!el.voiceSelect.options.length) el.voiceSelect.innerHTML = `<option value="">${t("rail.noVoices")}</option>`;
  }, 1200);
}

function speakText(text) {
  if (!text) return;
  const ok = speech.speak(text, {
    voiceURI: state.settings.voiceURI,
    rate: state.settings.rate,
    lang: SPEECH_LANG,
  });
  if (!ok) showToast(t("toast.noSpeech"));
}

/* --------------------------------------------------------------- capture */

const tracker = new HandTracker();

const CARD_START = {
  kind: "start",
  kicker: "stage.kicker",
  title: "stage.permissionTitle",
  body: "stage.permissionBody",
  action: "stage.startCamera",
};
const CARD_ASKING = {
  kind: "loading",
  kicker: "stage.kickerLoading",
  title: "stage.askingTitle",
  body: "stage.askingBody",
  action: "stage.asking",
  busy: true,
};
const CARD_LOADING = {
  kind: "loading",
  kicker: "stage.kickerLoading",
  title: "stage.loadingTitle",
  body: "stage.loadingBody",
  action: "stage.waiting",
  busy: true,
};

let camAttempt = 0;

async function startCamera() {
  if (state.busy || state.input === "camera") return;
  stopDemo();
  state.busy = true;
  // Every attempt gets a ticket, so a stop during the model load can cancel the
  // launch instead of reviving the stage seconds later.
  const attempt = ++camAttempt;
  const stale = () => attempt !== camAttempt;

  // 1. The permission request happens inside the click. Everything the visitor
  //    sees from here is driven by the stream, not by the model.
  showCard(CARD_ASKING);
  setInput("loading");

  let stream = null;
  try {
    stream = await tracker.requestStream(state.facing);
  } catch (error) {
    state.busy = false;
    if (!stale()) showCameraError(error);
    return;
  }
  /** Release only what this attempt opened — the tracker may have moved on. */
  const abortLaunch = () => {
    if (!stream) return;
    if (tracker.stream === stream) tracker.stop();
    else stream.getTracks().forEach((track) => track.stop());
  };
  if (stale()) {
    abortLaunch();
    return;
  }

  // 2. Permission is granted, so the card can stop talking about it.
  showCard(CARD_LOADING);
  try {
    await tracker.attach(el.video, stream);
  } catch (error) {
    tracker.stop();
    state.busy = false;
    if (!stale()) showCameraError(error);
    return;
  }

  if (stale()) {
    abortLaunch();
    return;
  }

  try {
    await tracker.init((step) => {
      if (step === "model" && !stale()) showCard(CARD_LOADING);
    });
  } catch (error) {
    console.warn("[tracker]", error);
    state.busy = false;
    if (stale()) {
      abortLaunch();
      return;
    }
    tracker.stop();
    el.stage.classList.remove("is-live");
    showCard({
      kind: "error",
      kicker: "stage.kickerModel",
      title: "stage.modelTitle",
      body: "stage.modelBody",
      action: "stage.retry",
    });
    setInput("idle");
    return;
  }
  if (stale()) {
    abortLaunch();
    return;
  }

  el.stage.classList.add("is-live");
  el.stageEmpty.hidden = true;
  applyFacing(stream);
  setInput("camera");
  maybeShowStartHint();
  el.overlay.resize();
  tracker.start(handleFrame);
  state.busy = false;
  refreshCameras();
}

/** Mirror the preview only when the stream is the selfie camera. */
function applyFacing(stream) {
  const reported = stream?.getVideoTracks?.()[0]?.getSettings?.().facingMode;
  if (reported === "user" || reported === "environment") state.facing = reported;
  const mirror = state.facing !== "environment";
  el.overlay.mirror = mirror;
  el.stage.classList.toggle("is-rear", !mirror);
}

/** A flip only makes sense on hardware that actually has a second camera. */
async function refreshCameras() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    state.cameraCount = devices.filter((device) => device.kind === "videoinput").length;
  } catch {
    state.cameraCount = 0;
  }
  // Phones hide their second camera from enumerateDevices more often than they
  // hide the camera itself, and a failed flip is recoverable — so on mobile the
  // button stays available even when the count looks short.
  if (state.cameraCount < 2 && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    state.cameraCount = 2;
  }
  if (el.flipCamBtn) el.flipCamBtn.hidden = state.input !== "camera" || state.cameraCount < 2;
}

async function flipCamera() {
  if (state.input !== "camera" || state.flipping) return;
  state.flipping = true;
  el.flipCamBtn.disabled = true;
  const previous = tracker.stream;
  const next = state.facing === "environment" ? "user" : "environment";
  const ticket = camAttempt;
  // Releasing the current camera first keeps phones happy: many refuse a second
  // simultaneous open with NotReadableError.
  previous?.getTracks().forEach((track) => track.stop());
  try {
    const stream = await tracker.requestStream(next);
    if (ticket !== camAttempt) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    await tracker.attach(el.video, stream);
    if (ticket !== camAttempt) {
      tracker.stop();
      return;
    }
    state.facing = next;
    applyFacing(stream);
    el.overlay.resize();
    showToast(t("toast.flipped"));
  } catch (error) {
    console.warn("[camera] flip failed", error);
    showToast(t("toast.flipFailed"));
    try {
      const stream = await tracker.requestStream(state.facing);
      await tracker.attach(el.video, stream);
    } catch (restoreError) {
      console.warn("[camera] could not reopen", restoreError);
      stopInput();
      showCameraError(restoreError);
    }
  } finally {
    state.flipping = false;
    if (el.flipCamBtn) {
      el.flipCamBtn.disabled = false;
      el.flipCamBtn.hidden = state.input !== "camera" || state.cameraCount < 2;
    }
  }
}

/** Turn a getUserMedia / play() failure into something the visitor can act on. */
function showCameraError(error) {
  console.warn("[camera]", error?.name || "", error?.message || error);
  const name = error?.name || "";
  const framed = window.self !== window.top;
  const policyBlocked = cameraBlockedByPolicy();
  const frameBlocked = policyBlocked === true || (framed && policyBlocked === null);
  const refuse = ["NotAllowedError", "PermissionDeniedError", "SecurityError"];

  let title = "stage.errorTitle";
  let body = "stage.errorBody";
  if (name === "NotSupportedError") {
    title = "stage.unsupportedTitle";
    body = "stage.unsupportedBody";
  } else if (refuse.includes(name)) {
    if (frameBlocked) {
      title = "stage.blockedFrameTitle";
      body = "stage.blockedFrameBody";
    } else {
      title = "stage.deniedTitle";
      body = "stage.deniedBody";
    }
  } else if (name === "NotFoundError" || name === "OverconstrainedError") {
    title = "stage.missingTitle";
    body = "stage.missingBody";
  } else if (["NotReadableError", "TrackStartError", "AbortError"].includes(name)) {
    title = "stage.busyTitle";
    body = "stage.busyBody";
  }

  showCard({
    kind: "error",
    kicker: "stage.kickerError",
    title,
    body,
    action: "stage.retry",
    openTab: framed,
  });
  setInput("idle");
  el.deviceBadge.dataset.state = "error";
  el.deviceBadge.querySelector("span:last-child").textContent = t("status.error");
}

/** True when a parent frame's allow list keeps this page from the camera. */
function cameraBlockedByPolicy() {
  try {
    const policy = document.featurePolicy || document.permissionsPolicy;
    if (policy && typeof policy.allowsFeature === "function") {
      return policy.allowsFeature("camera") === false;
    }
  } catch {
    /* older browsers drop featurePolicy entirely */
  }
  return null;
}

/**
 * The empty card is state, not markup: the copy is re-resolved from its keys
 * whenever the locale changes, so a failed camera keeps its explanation.
 */
function showCard(card) {
  state.card = card;
  applyCard();
}

function applyCard() {
  const card = state.card || CARD_START;
  el.stageEmpty.hidden = false;
  el.stageEmpty.dataset.kind = card.kind;
  el.startCamBtn.disabled = Boolean(card.busy);
  el.openTabBtn.hidden = !card.openTab;
  // Before the dictionaries land, t() hands back the key itself. Leaving the
  // static English in place beats painting "stage.permissionTitle" on screen.
  if (t("stage.startCamera") === "stage.startCamera") return;
  el.stageEmpty.querySelector(".empty-kicker").textContent = t(card.kicker);
  el.stageEmpty.querySelector("h2").textContent = t(card.title);
  el.stageEmpty.querySelector("p:not(.empty-kicker):not(.empty-note)").textContent = t(card.body);
  el.startCamBtn.querySelector("span").textContent = t(card.action);
  el.openTabBtn.querySelector("span").textContent = t("stage.openTab");
}

function setInput(mode) {
  state.input = mode;
  const badge = el.deviceBadge;
  const label = badge.querySelector("span:last-child");
  if (el.stopCamBtn) el.stopCamBtn.hidden = mode === "idle" || mode === "loading";
  if (el.flipCamBtn) el.flipCamBtn.hidden = mode !== "camera" || state.cameraCount < 2;
  if (mode === "camera") {
    badge.dataset.state = "live";
    label.textContent = t("status.live");
    el.inputTag.textContent = t("status.live");
  } else if (mode === "demo") {
    badge.dataset.state = "demo";
    label.textContent = t("status.demo");
    el.inputTag.textContent = t("status.demo");
  } else if (mode === "loading") {
    badge.dataset.state = "idle";
    label.textContent = t("status.loading");
    el.inputTag.textContent = t("status.loading");
  } else {
    badge.dataset.state = "idle";
    label.textContent = t("status.onDevice");
    el.inputTag.textContent = t("status.camOff");
  }
  if (mode === "idle" && sign.live) {
    sign.live = false;
    renderSignStatus();
  }
}

/** Back to the start card from either live input, camera or synthetic. */
function stopInput() {
  camAttempt++;
  if (state.input === "demo") cancelAnimationFrame(state.rafId);
  else tracker.stop();
  el.overlay.clear();
  el.stage.classList.remove("is-live");
  state.busy = false;
  setInput("idle");
  showCard(CARD_START);
}

/* ------------------------------------------------------------ demo input */

let demoStart = 0;

function startDemo() {
  if (state.input === "camera") stopInput();
  state.demoFrame = 0;
  state.demoCycle = -1;
  demoStart = performance.now();
  el.stageEmpty.hidden = true;
  el.stage.classList.remove("is-live");
  setInput("demo");
  maybeShowStartHint();
  el.overlay.resize();
  cancelAnimationFrame(state.rafId);
  const loop = (now) => {
    if (state.input !== "demo") return;
    const total = DEMO_STEPS.reduce((sum, step) => sum + step.ms, 0);
    const cycle = Math.floor((now - demoStart) / total);
    if (cycle !== state.demoCycle) {
      if (state.demoCycle >= 0) clearCaption();
      state.demoCycle = cycle;
    }
    let cursor = (now - demoStart) % total;
    let pose = null;
    for (const step of DEMO_STEPS) {
      if (cursor < step.ms) {
        pose = step.pose;
        break;
      }
      cursor -= step.ms;
    }
    const landmarks = pose
      ? [poseLandmarks(pose, { scale: 0.44, cy: 0.56, wobble: now / 620 })]
      : [];
    handleFrame({ landmarks, handedness: [{ categoryName: "Right" }], fps: 30, ts: now });
    state.rafId = requestAnimationFrame(loop);
  };
  state.rafId = requestAnimationFrame(loop);
}

function stopDemo() {
  if (state.input !== "demo") return;
  cancelAnimationFrame(state.rafId);
  setInput("idle");
}

/* --------------------------------------------------------------- reading */

function recognize(landmarks) {
  const builtin = classify(landmarks);
  return {
    label: builtin.label,
    confidence: builtin.confidence,
    candidates: builtin.candidates,
    source: "builtin",
  };
}

function handleFrame({ landmarks, fps, ts }) {
  const now = ts || performance.now();
  state.fps = fps || state.fps;

  // primary hand = biggest palm in frame
  let primary = null;
  if (landmarks?.length) {
    primary = landmarks
      .slice()
      .sort((a, b) => palmSize(b) - palmSize(a))[0];
  }

  let reading = null;
  if (primary) reading = recognize(primary);
  state.reading = reading;

  // vote window turns flicker into a stable label
  const voted = reading ? state.votes.push(reading) : (state.votes.clear(), null);
  const effective = voted
    ? { ...reading, label: voted.label, confidence: Math.max(voted.confidence, reading.confidence) }
    : null;

  const tick = state.committer.update(effective, now);
  if (tick.committed) commitSymbol(tick.committed);

  // overlay
  state.hands = primary
    ? [
        {
          landmarks: primary,
          progress: tick.progress,
          state: tick.committed ? "committed" : tick.state,
          label: reading?.label,
        },
      ]
    : [];

  renderHud(reading, tick);
  el.overlay.draw(state.hands, el.video);

}

/* ----------------------------------------------------------------- text */

function commitSymbol(symbol) {
  if (symbol === SPACE_GESTURE) {
    if (!state.caption || state.caption.endsWith(" ")) return;
    state.caption += " ";
  } else if (symbol.length > 1) {
    state.caption = `${state.caption.trim()} ${symbol} `.replace(/^\s+/, "");
  } else {
    state.caption += symbol;
  }
  state.committer.progress = 0;
  renderCaption();
  scheduleAutoSpeak();
}

function appendSymbol(symbol) {
  commitSymbol(symbol);
}

function backspace() {
  state.caption = state.caption.slice(0, -1).trimEnd();
  renderCaption();
}

function clearCaption() {
  state.caption = "";
  state.committer.reset();
  renderCaption();
}

function renderCaption() {
  const raw = state.caption;
  const letters = raw.replace(/[^A-Za-z]/g, "").length;
  const words = raw.trim() ? raw.trim().split(/\s+/).length : 0;

  const caret = document.createElement("span");
  caret.className = "caret";

  el.caption.textContent = "";
  if (!raw) {
    const hint = document.createElement("span");
    hint.className = "dim";
    hint.textContent = t("caption.empty");
    el.caption.append(hint, caret);
  } else {
    const lastSpace = raw.lastIndexOf(" ");
    const head = raw.slice(0, lastSpace + 1);
    const tail = raw.slice(lastSpace + 1);
    if (head) el.caption.append(document.createTextNode(head));
    const chunk = document.createElement("span");
    chunk.className = "chunk";
    chunk.textContent = tail;
    el.caption.append(chunk, caret);
  }
  el.captionStats.textContent = [
    t(letters === 1 ? "caption.oneLetter" : "caption.letters", { count: letters }),
    t(words === 1 ? "caption.oneWord" : "caption.words", { count: words }),
  ].join(t("caption.sep"));
}

function scheduleAutoSpeak() {
  if (!state.settings.autoSpeak) return;
  clearTimeout(state.speakTimer);
  state.speakTimer = window.setTimeout(() => {
    const word = state.caption.trim().split(/\s+/).pop() || "";
    if (word.length < 2) return;
    const spoken = state.settings.tidy ? tidy(word) : word;
    if (spoken && spoken !== state.lastSpoken) {
      state.lastSpoken = spoken;
      speakText(spoken);
    }
  }, 1900);
}

/* ------------------------------------------------------------------ hud */

function renderHud(reading, tick) {
  const label = reading?.label;
  const shown = !label || label === "?" ? "–" : label === SPACE_GESTURE ? "␣" : label;
  el.seenLetter.textContent = shown;
  el.seenLetter.dataset.locked = tick.committed ? "true" : "false";
  el.seenConf.textContent = reading ? (reading.confidence || 0).toFixed(2) : "0.00";

  const candidates = reading?.candidates || [];
  renderLadder(el.ladder, candidates);
  renderLadder(el.railLadder, candidates);

  el.fpsTag.textContent = `${state.fps || 0} fps`;

  noteLiveLetter(label);
}

function renderLadder(node, candidates) {
  if (!node) return;
  const list = candidates.slice(0, 3);
  if (!list.length) {
    node.innerHTML = "";
    return;
  }
  node.innerHTML = list
    .map((c) => {
      const name = c.label === SPACE_GESTURE ? "␣" : c.label;
      const pct = Math.round(Math.max(0, Math.min(1, c.score ?? 0)) * 100);
      return `<li><span class="l-name">${name}</span><span class="l-bar"><span style="width:${pct}%"></span></span><span class="l-val">${(c.score ?? 0).toFixed(2)}</span></li>`;
    })
    .join("");
}

/* ----------------------------------------------------------------- signs */

// One live model in the rail, one big model in the library. Both are the same
// view class; Three.js itself is only fetched once one of them is needed.
const ANGLE_KEY = "hts.angle.v1";

const sign = {
  letter: "A",
  live: false,
  word: "",
  angle: loadAngle(),
  seen: { label: null, since: 0 },
  timer: 0,
};

function loadAngle() {
  try {
    const saved = localStorage.getItem(ANGLE_KEY);
    return SIGN_ANGLES.includes(saved) ? saved : "front";
  } catch (_e) {
    return "front";
  }
}

/**
 * Swap a photo without flashing: the old hand stays up until the new file has
 * decoded, which matters when spelling a word one letter at a time.
 */
function paintPhoto(node, letter, angle) {
  if (!node) return;
  const src = photoFor(letter, angle);
  if (node.getAttribute("src") === src) return;
  const settle = () => {
    node.src = src;
    node.classList.remove("is-loading");
  };
  const img = new Image();
  img.decoding = "async";
  img.onload = settle;
  img.onerror = settle;
  node.classList.add("is-loading");
  img.src = src;
}

/** The next couple of letters, so typing a word never waits on the network. */
function warmPhotos(letter) {
  const at = LETTERS.indexOf(letter);
  [1, 2, 25].forEach((step) => {
    const img = new Image();
    img.decoding = "async";
    img.src = photoFor(LETTERS[(at + step) % 26], sign.angle);
  });
}

function paintSignPhotos() {
  paintPhoto(el.signPhoto, sign.letter, sign.angle);
  paintPhoto(el.signPhotoMini, sign.letter, sign.angle);
  warmPhotos(sign.letter);
  $$(".sign-angle").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.dataset.angle === sign.angle ? "true" : "false");
  });
}

function setAngle(angle) {
  if (!SIGN_ANGLES.includes(angle) || angle === sign.angle) return;
  sign.angle = angle;
  try {
    localStorage.setItem(ANGLE_KEY, angle);
  } catch (_e) {
    /* private mode: keep it for this visit only */
  }
  paintSignPhotos();
  paintQuizPhotos();
}

function signStatusText() {
  if (sign.word) return t("signs.spelling", { word: sign.word });
  if (sign.live) return t("signs.liveOn", { letter: sign.letter });
  return t("signs.liveOff");
}

function renderSignLetter() {
  const letter = sign.letter;
  for (const node of [el.signRailLetter, el.signHeroLetter, el.signHeroGhost]) {
    if (node) node.textContent = letter;
  }
  if (el.signLiveLetter) {
    const showing = sign.live || Boolean(sign.word);
    el.signLiveLetter.textContent = showing ? letter : "–";
    el.signLiveLetter.dataset.live = showing ? "true" : "false";
  }
  paintSignPhotos();
  el.signGrid?.querySelectorAll(".sign-chip").forEach((chip) => {
    chip.setAttribute("aria-pressed", chip.dataset.letter === letter ? "true" : "false");
  });
  renderSignDetail();
  renderSignStatus();
}

function renderSignStatus() {
  const text = signStatusText();
  if (el.signRailNote) el.signRailNote.textContent = text;
  if (el.signLiveText) el.signLiveText.textContent = text;
}

function renderSignDetail() {
  if (!el.signFingers) return;
  const info = describeSign(sign.letter);
  el.signFingers.innerHTML = info.fingers
    .map(
      (row) =>
        `<li><span class="sign-finger-name">${t(`signs.finger.${row.key}`)}</span>` +
        `<span class="sign-finger-state" data-state="${row.state}">${t(`signs.state.${row.state}`)}</span></li>`
    )
    .join("");
  const extra = [];
  if (info.motion) extra.push(t("signs.motion"));
  if (info.sameAs.length) extra.push(t("signs.sameShape", { letters: info.sameAs.join(", ") }));
  el.signExtra.hidden = extra.length === 0;
  el.signExtra.textContent = extra.join(" ");
}

function setSignLetter(letter, source = "pick") {
  const next = LETTERS.includes(letter) ? letter : "A";
  sign.letter = next;
  if (source === "live") {
    sign.live = true;
    sign.word = "";
    if (el.signWordInput && el.signWordInput.value) el.signWordInput.value = "";
    if (el.signWordClear) el.signWordClear.hidden = true;
  } else if (source === "word") {
    sign.live = false;
  } else {
    sign.live = false;
    sign.word = "";
  }
  renderSignLetter();
}

/** Spell a word one letter at a time — the model shows each handshape. */
function spellWord(raw) {
  window.clearTimeout(sign.timer);
  const word = String(raw || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 24);
  sign.word = word;
  if (el.signWordClear) el.signWordClear.hidden = word.length === 0;
  if (!word) {
    sign.letter = "A";
    sign.live = false;
    renderSignLetter();
    return;
  }
  let index = 0;
  const step = () => {
    sign.letter = word[index];
    sign.live = false;
    renderSignLetter();
    index += 1;
    if (index < word.length) sign.timer = window.setTimeout(step, 520);
    else sign.timer = window.setTimeout(() => { sign.word = ""; renderSignStatus(); }, 900);
  };
  step();
}

/** Letters coming from the camera, once one has been steady long enough. */
function noteLiveLetter(label) {
  if (!label || label.length !== 1 || !LETTERS.includes(label)) {
    sign.seen.label = null;
    return;
  }
  if (document.activeElement === el.signWordInput) return;
  const now = performance.now();
  if (sign.seen.label !== label) {
    sign.seen.label = label;
    sign.seen.since = now;
    return;
  }
  if (now - sign.seen.since < 420) return;
  if (sign.letter === label && sign.live) return;
  setSignLetter(label, "live");
}

function buildAngleSwitch() {
  $$(".sign-angle").forEach((btn) => {
    btn.addEventListener("click", () => setAngle(btn.dataset.angle));
    btn.setAttribute("aria-pressed", btn.dataset.angle === sign.angle ? "true" : "false");
  });
}

function buildSignGrid() {
  if (!el.signGrid) return;
  el.signGrid.innerHTML = "";
  for (const letter of LETTERS) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "sign-chip";
    chip.dataset.letter = letter;
    chip.textContent = letter;
    chip.setAttribute("aria-pressed", letter === sign.letter ? "true" : "false");
    chip.addEventListener("click", () => {
      window.clearTimeout(sign.timer);
      if (el.signWordInput) el.signWordInput.value = "";
      setSignLetter(letter, "pick");
    });
    el.signGrid.appendChild(chip);
  }
}

/* ---------------------------------------------------------------- quiz */

/**
 * A ten-question round in both directions: show a handshape and ask for the
 * letter, or show a letter and ask which of four hands signs it. Wrong answers
 * come from a table of shapes that actually get confused, so a miss teaches
 * something instead of being random noise.
 */
const SIMILAR = {
  A: ["S", "T", "E", "M"],
  B: ["D", "P", "R", "F"],
  C: ["O", "E", "U", "S"],
  D: ["B", "P", "F", "O"],
  E: ["S", "A", "T", "C"],
  F: ["D", "B", "W", "O"],
  G: ["H", "Q", "Z", "P"],
  H: ["G", "N", "U", "Q"],
  I: ["J", "Y", "L", "D"],
  J: ["I", "Z", "Y", "X"],
  K: ["P", "V", "H", "R"],
  L: ["I", "Y", "G", "J"],
  M: ["N", "W", "T", "A"],
  N: ["M", "T", "H", "W"],
  O: ["C", "E", "F", "D"],
  P: ["K", "D", "Q", "B"],
  Q: ["G", "P", "K", "H"],
  R: ["U", "V", "B", "K"],
  S: ["A", "E", "T", "M"],
  T: ["M", "N", "S", "E"],
  U: ["V", "R", "H", "N"],
  V: ["U", "R", "K", "W"],
  W: ["M", "V", "F", "U"],
  X: ["Y", "R", "K", "J"],
  Y: ["I", "J", "X", "L"],
  Z: ["G", "J", "X", "L"],
};

const QUIZ_LENGTH = 10;
const QUIZ_KEY = "hts.quiz.v1";

const quiz = {
  mode: "sign",
  order: [],
  index: 0,
  score: 0,
  streak: 0,
  best: 0,
  storedBest: 0,
  question: null,
  answered: false,
  built: false,
};

function loadQuizStats() {
  try {
    const raw = JSON.parse(localStorage.getItem(QUIZ_KEY) || "{}");
    quiz.storedBest = Number(raw.bestStreak) || 0;
    quiz.bestRound = Number(raw.bestRound) || 0;
  } catch (_e) {
    quiz.storedBest = 0;
    quiz.bestRound = 0;
  }
}

function saveQuizStats() {
  try {
    localStorage.setItem(
      QUIZ_KEY,
      JSON.stringify({ bestStreak: quiz.storedBest, bestRound: quiz.bestRound })
    );
  } catch (_e) {
    /* private mode: keep it for this visit only */
  }
}

function shuffle(list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Four letters, one right answer, three that look like it. */
function optionsFor(letter) {
  const pool = shuffle(SIMILAR[letter] || []).filter((l) => l !== letter);
  const rest = shuffle(LETTERS.filter((l) => l !== letter && !pool.includes(l)));
  const picks = pool.concat(rest).slice(0, 3);
  return shuffle([letter, ...picks]);
}

/** The quiz shows whatever angle the reader is studying in. */
function paintQuizPhotos() {
  const letter = quiz.order[quiz.index];
  if (!letter) return;
  if (currentMode() === "sign") {
    paintPhoto(el.quizPhoto, letter, sign.angle);
    return;
  }
  el.quizHandOptions?.querySelectorAll(".quiz-option").forEach((btn) => {
    paintPhoto(btn.querySelector("img"), btn.dataset.letter, sign.angle);
  });
}

function buildQuiz() {
  if (quiz.built) return;
  quiz.built = true;

  el.quizModes = $$(".quiz-mode");
  el.quizModes.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.classList.contains("is-active")) return;
      quiz.mode = btn.dataset.mode;
      el.quizModes.forEach((b) => b.classList.toggle("is-active", b === btn));
      startRound();
    });
  });

  if (el.quizLetterOptions) {
    el.quizLetterOptions.innerHTML = "";
    for (let i = 0; i < 4; i += 1) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-option quiz-option--letter";
      btn.dataset.index = String(i);
      btn.addEventListener("click", () => answer(btn.dataset.letter));
      el.quizLetterOptions.appendChild(btn);
    }
  }

  if (el.quizHandOptions) {
    el.quizHandOptions.innerHTML = "";
    for (let i = 0; i < 4; i += 1) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-option quiz-option--hand";
      btn.dataset.index = String(i);
      const img = document.createElement("img");
      img.alt = "";
      img.decoding = "async";
      img.className = "quiz-option-photo";
      const tag = document.createElement("span");
      tag.className = "quiz-option-tag";
      btn.append(img, tag);
      btn.addEventListener("click", () => answer(btn.dataset.letter));
      el.quizHandOptions.appendChild(btn);
    }
  }

  el.quizNext?.addEventListener("click", () => advance());
  el.quizAgain?.addEventListener("click", () => startRound());
}

function startRound() {
  quiz.order = shuffle(LETTERS).slice(0, QUIZ_LENGTH);
  quiz.index = 0;
  quiz.score = 0;
  quiz.streak = 0;
  quiz.best = 0;
  quiz.answered = false;
  if (el.quizResult) el.quizResult.hidden = true;
  [el.quizStageSign, el.quizStageLetter].forEach((n) => n && (n.hidden = false));
  if (el.quizFeedback) el.quizFeedback.hidden = true;
  updateQuizStats();
  renderQuizQuestion();
}

function currentMode() {
  if (quiz.mode !== "mixed") return quiz.mode;
  return quiz.index % 2 === 0 ? "sign" : "letter";
}

function renderQuizQuestion() {
  const letter = quiz.order[quiz.index];
  if (!letter) return renderQuizResult();
  const mode = currentMode();
  quiz.answered = false;
  quiz.question = { letter, mode };

  if (el.quizFeedback) el.quizFeedback.hidden = true;
  if (el.quizStageSign) el.quizStageSign.hidden = mode !== "sign";
  if (el.quizStageLetter) el.quizStageLetter.hidden = mode !== "letter";

  const options = optionsFor(letter);
  quiz.question.options = options;

  if (mode === "sign") {
    paintPhoto(el.quizPhoto, letter, sign.angle);
    el.quizLetterOptions?.querySelectorAll(".quiz-option").forEach((btn, i) => {
      const value = options[i];
      btn.dataset.letter = value;
      btn.textContent = value;
      btn.disabled = false;
      btn.className = "quiz-option quiz-option--letter";
      btn.setAttribute("aria-label", t("quiz.option", { letter: value }));
    });
  } else {
    if (el.quizAskLetter) el.quizAskLetter.textContent = letter;
    el.quizHandOptions?.querySelectorAll(".quiz-option").forEach((btn, i) => {
      const value = options[i];
      btn.dataset.letter = value;
      btn.disabled = false;
      btn.className = "quiz-option quiz-option--hand";
      btn.setAttribute("aria-label", t("quiz.option", { letter: value }));
      const tag = btn.querySelector(".quiz-option-tag");
      if (tag) tag.textContent = value;
      paintPhoto(btn.querySelector("img"), value, sign.angle);
    });
  }
  updateQuizStats();
  warmPhotos(letter);
}

function answer(picked) {
  const q = quiz.question;
  if (!q || quiz.answered) return;
  quiz.answered = true;
  const right = picked === q.letter;
  if (right) {
    quiz.score += 1;
    quiz.streak += 1;
    quiz.best = Math.max(quiz.best, quiz.streak);
  } else {
    quiz.streak = 0;
  }

  const container = q.mode === "sign" ? el.quizLetterOptions : el.quizHandOptions;
  container?.querySelectorAll(".quiz-option").forEach((btn) => {
    btn.disabled = true;
    if (btn.dataset.letter === q.letter) btn.classList.add("is-correct");
    else if (btn.dataset.letter === picked) btn.classList.add("is-wrong");
    else btn.classList.add("is-dim");
  });

  if (el.quizFeedback) {
    el.quizFeedback.hidden = false;
    el.quizFeedback.dataset.state = right ? "right" : "wrong";
    if (el.quizMark) el.quizMark.textContent = right ? "✓" : "✕";
    if (el.quizFeedbackText) {
      el.quizFeedbackText.textContent = right
        ? t("quiz.correct")
        : t("quiz.wrong", { letter: q.letter });
    }
    const label = quiz.index + 1 >= QUIZ_LENGTH ? t("quiz.finish") : t("quiz.next");
    const span = el.quizNext?.querySelector("span");
    if (span) span.textContent = label;
    else if (el.quizNext) el.quizNext.textContent = label;
  }
  updateQuizStats();
}

function advance() {
  if (!quiz.answered) return;
  quiz.index += 1;
  if (quiz.index >= QUIZ_LENGTH) renderQuizResult();
  else renderQuizQuestion();
}

function updateQuizStats() {
  if (el.quizScore) el.quizScore.textContent = String(quiz.score);
  if (el.quizStreak) el.quizStreak.textContent = String(quiz.streak);
  if (el.quizBest) el.quizBest.textContent = String(Math.max(quiz.storedBest, quiz.best));
  if (el.quizCount) {
    const n = Math.min(quiz.index + 1, QUIZ_LENGTH);
    el.quizCount.textContent = t("quiz.progress", { n, total: QUIZ_LENGTH });
  }
  if (el.quizProgressBar) {
    const done = quiz.answered ? quiz.index + 1 : quiz.index;
    el.quizProgressBar.style.width = `${(done / QUIZ_LENGTH) * 100}%`;
  }
}

function renderQuizResult() {
  const best = Math.max(quiz.storedBest, quiz.best);
  if (quiz.best > quiz.storedBest) quiz.storedBest = quiz.best;
  quiz.bestRound = Math.max(quiz.bestRound || 0, quiz.score);
  saveQuizStats();
  if (el.quizStageSign) el.quizStageSign.hidden = true;
  if (el.quizStageLetter) el.quizStageLetter.hidden = true;
  if (el.quizFeedback) el.quizFeedback.hidden = true;
  if (el.quizResult) el.quizResult.hidden = false;
  if (el.quizResultScore) el.quizResultScore.textContent = String(quiz.score);
  if (el.quizResultLine) {
    el.quizResultLine.textContent = t("quiz.resultLine", { total: QUIZ_LENGTH, best });
  }
  if (el.quizProgressBar) el.quizProgressBar.style.width = "100%";
  if (el.quizBest) el.quizBest.textContent = String(best);
}

/** Re-label everything the quiz renders, after a language switch. */
function renderQuiz() {
  if (!quiz.built) return;
  if (quiz.resultVisible()) {
    renderQuizResult();
    updateQuizStats();
  }
  else if (quiz.question && quiz.answered) {
    updateQuizStats();
    if (el.quizFeedbackText) {
      el.quizFeedbackText.textContent =
        el.quizFeedback?.dataset.state === "right"
          ? t("quiz.correct")
          : t("quiz.wrong", { letter: quiz.question.letter });
    }
  } else if (quiz.question) {
    updateQuizStats();
    const container = quiz.question.mode === "sign" ? el.quizLetterOptions : el.quizHandOptions;
    container?.querySelectorAll(".quiz-option").forEach((btn) => {
      btn.setAttribute("aria-label", t("quiz.option", { letter: btn.dataset.letter }));
    });
  }
}

quiz.resultVisible = () => Boolean(el.quizResult && !el.quizResult.hidden);

/* --------------------------------------------------------------- views */

/** Slide the active-tab pill under the current label. */
function moveTabPill({ instant = false } = {}) {
  const bar = el.tabsBar;
  const pill = el.tabPill;
  if (!bar || !pill) return;
  const active = el.tabs.find((tab) => tab.classList.contains("is-active"));
  const rect = active?.getBoundingClientRect();
  const barRect = bar.getBoundingClientRect();
  if (!rect || !rect.width) {
    pill.classList.remove("is-ready");
    return;
  }
  if (instant) pill.style.transition = "none";
  pill.style.width = `${rect.width}px`;
  pill.style.transform = `translateX(${
    rect.left - barRect.left - bar.clientLeft + bar.scrollLeft
  }px)`;
  if (instant) {
    void pill.offsetWidth;
    pill.style.transition = "";
  }
  pill.classList.add("is-ready");
}

const SHEET_TITLES = {
  quiz: ["quiz.kicker", "quiz.title"],
  signs: ["signs.kicker", "signs.title"],
  about: ["about.kicker", "about.title"],
};

/** The sheet header belongs to whichever panel is showing, so it re-labels too. */
function applySheetTitle(view) {
  const [kicker, title] = SHEET_TITLES[view] || SHEET_TITLES.signs;
  el.sheetKicker.textContent = t(kicker);
  el.sheetTitle.textContent = t(title);
}

function setView(view) {
  state.view = view;
  el.tabs.forEach((tab) => tab.classList.toggle("is-active", tab.dataset.view === view));
  moveTabPill();
  if (view === "translate") {
    closeSheet();
    return;
  }
  el.panels.forEach((panel) => {
    panel.hidden = panel.dataset.panel !== view;
  });
  // Panels share one scroll container, so a deep scroll in the library would
  // otherwise land the quiz half way down.
  if (el.sheetBody) el.sheetBody.scrollTop = 0;
  applySheetTitle(view);
  openSheet();
  if (view === "signs") {
    renderSignLetter();
  }
  if (view === "quiz") {
    buildQuiz();
    paintQuizPhotos();
    if (!quiz.order.length) startRound();
    else renderQuizQuestion();
  }
}

function openSheet() {
  measureBannerOffset();
  el.sheet.hidden = false;
  el.scrim.hidden = false;
  requestAnimationFrame(() => {
    el.sheet.classList.add("is-open");
    el.scrim.classList.add("is-open");
  });
  document.body.style.overflow = "hidden";
}

function closeSheet() {
  el.sheet.classList.remove("is-open");
  el.scrim.classList.remove("is-open");
  document.body.style.overflow = "";
  window.setTimeout(() => {
    if (!el.sheet.classList.contains("is-open")) {
      el.sheet.hidden = true;
      el.scrim.hidden = true;
    }
  }, 380);
  el.tabs.forEach((tab) => tab.classList.toggle("is-active", tab.dataset.view === "translate"));
  moveTabPill();
}

/* ------------------------------------------------------------- bindings */

function bindUI() {
  el.tabs.forEach((tab) => tab.addEventListener("click", () => setView(tab.dataset.view)));
  el.openSignsBtn?.addEventListener("click", () => setView("signs"));
  el.aboutLink?.addEventListener("click", () => setView("about"));

  let wordTimer = 0;
  el.signWordInput?.addEventListener("input", (event) => {
    const value = event.target.value;
    window.clearTimeout(wordTimer);
    wordTimer = window.setTimeout(() => spellWord(value), 240);
  });
  el.signWordInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      window.clearTimeout(wordTimer);
      spellWord(event.target.value);
      event.target.blur();
    }
  });
  el.signWordClear?.addEventListener("click", () => {
    window.clearTimeout(wordTimer);
    if (el.signWordInput) {
      el.signWordInput.value = "";
      el.signWordInput.focus();
    }
    spellWord("");
  });
  $("#sheetClose").addEventListener("click", () => setView("translate"));
  el.scrim.addEventListener("click", () => setView("translate"));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.view !== "translate") setView("translate");
  });

  $("#startCamBtn").addEventListener("click", startCamera);
  $("#demoBtn").addEventListener("click", startDemo);
  $("#openTabBtn").addEventListener("click", () => {
    window.open(window.location.href, "_blank", "noopener");
  });
  $("#stopCamBtn").addEventListener("click", () => {
    stopInput();
    showToast(t("toast.cameraStopped"));
  });
  $("#flipCamBtn").addEventListener("click", flipCamera);

  $("#speakBtn").addEventListener("click", () => {
    const text = state.settings.tidy ? tidy(state.caption) : state.caption.trim();
    if (!text) {
      showToast(t("toast.nothingToSay"));
      return;
    }
    state.lastSpoken = text;
    speakText(text);
  });
  $("#spaceBtn").addEventListener("click", () => appendSymbol(SPACE_GESTURE));
  $("#backBtn").addEventListener("click", backspace);
  $("#clearBtn").addEventListener("click", clearCaption);

  const autoBtn = $("#autoSpeakBtn");
  autoBtn.setAttribute("aria-pressed", String(state.settings.autoSpeak));
  autoBtn.addEventListener("click", () => {
    state.settings.autoSpeak = !state.settings.autoSpeak;
    autoBtn.setAttribute("aria-pressed", String(state.settings.autoSpeak));
    saveSettings();
  });

  el.holdInput.addEventListener("input", () => {
    state.settings.holdMs = Number(el.holdInput.value);
    state.committer.configure({ holdMs: state.settings.holdMs });
    syncSettingLabels();
    saveSettings();
  });
  el.confInput.addEventListener("input", () => {
    state.settings.minConf = Number(el.confInput.value);
    state.committer.configure({ minConf: state.settings.minConf });
    syncSettingLabels();
    saveSettings();
  });
  el.tidyInput.addEventListener("change", () => {
    state.settings.tidy = el.tidyInput.checked;
    syncSettingLabels();
    saveSettings();
  });
  el.tidyNote.addEventListener("click", () => {
    state.settings.tidy = !state.settings.tidy;
    el.tidyInput.checked = state.settings.tidy;
    syncSettingLabels();
    saveSettings();
  });
  el.resetTuningBtn.addEventListener("click", resetTuning);
  el.rateInput.addEventListener("input", () => {
    state.settings.rate = Number(el.rateInput.value);
    syncSettingLabels();
    saveSettings();
  });
  el.voiceSelect.addEventListener("change", () => {
    state.settings.voiceURI = el.voiceSelect.value;
    saveSettings();
  });
  $("#testVoiceBtn").addEventListener("click", () =>
    speakText(t("rail.testPhrase")),
  );
}

/* --------------------------------------------------------------- render */

function renderAll() {
  syncSettingLabels();
  if (el.signFingers) {
    renderSignDetail();
    renderSignStatus();
  }
  renderCaption();
  renderHud(state.reading, { committed: null, progress: 0 });
  setInput(state.input === "camera" ? "camera" : state.input === "demo" ? "demo" : "idle");
}

let toastTimer = 0;
function showToast(message, duration = 2600) {
  if (!message) return;
  el.stageToast.hidden = false;
  el.stageToast.textContent = message;
  clearTimeout(toastTimer);
  el.stageToast.classList.remove("is-out");
  toastTimer = window.setTimeout(() => {
    el.stageToast.classList.add("is-out");
    toastTimer = window.setTimeout(() => {
      el.stageToast.hidden = true;
      el.stageToast.classList.remove("is-out");
    }, 200);
  }, duration);
}

const HINT_KEY = "hts.hint.v1";
let hintShown = false;

/** One short coaching line the first time a hand actually reaches the stage. */
function maybeShowStartHint() {
  if (hintShown) return;
  hintShown = true;
  try {
    if (localStorage.getItem(HINT_KEY)) return;
    localStorage.setItem(HINT_KEY, "1");
  } catch (_e) {
    /* private mode: just show it */
  }
  showToast(t("stage.firstHint"), 5200);
}

const MORE_KEY = "hts.more.v1";

/**
 * A native <details> snaps open, which reads as a glitch next to the rest of the
 * page. Animate its body height instead, and keep the default behaviour for
 * anyone who asked their system to reduce motion.
 */
function animateDisclosure(details, expand) {
  const body = details.querySelector(":scope > .more-body");
  if (!body) return;
  if (!("animate" in body)) return;
  const done = () => {
    details.dataset.state = "";
    body.style.height = "";
    body.style.opacity = "";
    if (!expand) details.open = false;
    details.dataset.animating = "";
  };
  clearTimeout(details._moreTimer);
  details.dataset.animating = "1";
  if (expand) {
    details.open = true;
    body.style.height = "0px";
    body.style.opacity = "0";
    void body.offsetHeight;
    body.style.height = `${body.scrollHeight}px`;
    body.style.opacity = "1";
  } else {
    details.dataset.state = "closing";
    body.style.height = `${body.offsetHeight}px`;
    body.style.opacity = "1";
    void body.offsetHeight;
    body.style.height = "0px";
    body.style.opacity = "0";
  }
  details._moreTimer = window.setTimeout(done, 320);
}

function setupDisclosure(details) {
  const summary = details.querySelector(":scope > .more-sum");
  if (!summary) return;
  summary.addEventListener("click", (event) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    event.preventDefault();
    if (details.dataset.animating) return;
    animateDisclosure(details, !details.open);
  });
}

/** Keep "More settings" as the user left it — open for tinkerers, closed for everyone else. */
function initMoreSections() {
  const sections = $$("details.more");
  if (!sections.length) return;
  try {
    const open = new Set(JSON.parse(localStorage.getItem(MORE_KEY) || "[]"));
    sections.forEach((section) => {
      if (open.has(section.id)) section.open = true;
    });
  } catch (_e) {
    /* ignore a corrupt record */
  }
  sections.forEach((section) => {
    setupDisclosure(section);
    section.addEventListener("toggle", () => {
      try {
        localStorage.setItem(
          MORE_KEY,
          JSON.stringify(sections.filter((s) => s.open).map((s) => s.id))
        );
      } catch (_e) {
        /* ignore */
      }
    });
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}

