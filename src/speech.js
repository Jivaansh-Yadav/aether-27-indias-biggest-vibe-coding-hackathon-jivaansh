/**
 * Speech output. Uses the browser's own speechSynthesis — no network, no key.
 */

let voices = [];
let listeners = new Set();

export function supported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function refreshVoices() {
  if (!supported()) return [];
  voices = window.speechSynthesis.getVoices().filter((v) => v.lang);
  listeners.forEach((fn) => fn(voices));
  return voices;
}

export function onVoices(fn) {
  listeners.add(fn);
  if (voices.length) fn(voices);
  return () => listeners.delete(fn);
}

if (supported()) {
  refreshVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
  // Safari populates the list late.
  window.setTimeout(refreshVoices, 400);
  window.setTimeout(refreshVoices, 1600);
}

export function voicesFor(lang) {
  const base = (lang || "en").slice(0, 2).toLowerCase();
  return voices.filter((v) => v.lang.toLowerCase().startsWith(base));
}

export function defaultVoice(lang) {
  const list = voicesFor(lang);
  return (
    list.find((v) => /samantha|serena|daniel|google|natural|premium/i.test(v.name)) ||
    list[0] ||
    voices[0] ||
    null
  );
}

export function speak(text, { voiceURI, rate = 1, lang = "en-US", onEnd } = {}) {
  if (!supported() || !text) return false;
  const synth = window.speechSynthesis;
  synth.cancel();

  const utter = new SpeechSynthesisUtterance(text);
  const voice = voices.find((v) => v.voiceURI === voiceURI) || defaultVoice(lang);
  if (voice) {
    utter.voice = voice;
    utter.lang = voice.lang;
  } else {
    utter.lang = lang;
  }
  utter.rate = rate;
  utter.pitch = 1;
  utter.volume = 1;
  if (onEnd) utter.onend = onEnd;
  synth.speak(utter);
  return true;
}

export function cancel() {
  if (supported()) window.speechSynthesis.cancel();
}

export function speaking() {
  return supported() && window.speechSynthesis.speaking;
}
