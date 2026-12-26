import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Volume2, VolumeX, MessageCircle, Sprout } from "lucide-react";
import { LANG_HINTS, PLANT_STAGE_LINES_I18N, normalizeSpeechText } from "./i18n.js";

/* ============================================================================
 * STAGE METADATA & TASK-TO-STAGE MAPPING
 * ========================================================================== */
export const PLANT_STAGE_NAMES = [
  "",
  "Stage 1 · Tiny Seed",
  "Stage 2 · Happy Sprout",
  "Stage 3 · Stretching Tall",
  "Stage 4 · Leafy Branches",
  "Stage 5 · Flower Buds",
  "Stage 6 · First Bloom",
  "Stage 7 · Magical Garden",
];

const STAGE_LINES = PLANT_STAGE_LINES_I18N["en-IN"];

function getStageLine(st, lang = "en-IN") {
  const arr = PLANT_STAGE_LINES_I18N[lang] || STAGE_LINES;
  return arr[st] || STAGE_LINES[st] || "";
}

export function computePlantStage(doneCount, totalCount) {
  const safeTotal = Math.max(1, Number(totalCount) || 1);
  const safeDone = Math.max(0, Math.min(safeTotal, Number(doneCount) || 0));
  if (safeDone === 0) return 1;
  if (safeDone >= safeTotal) return 7;
  return Math.min(6, Math.max(2, 1 + Math.round((safeDone / safeTotal) * 6)));
}

/* ============================================================================
 * 1. AUDIO ENGINE: Web Audio API SFX + Warm Web Speech API Encouragement
 * ========================================================================== */
class GardenAudio {
  constructor(initialEnabled = true, initialLang = "en-IN") {
    this.ctx = null;
    this.enabled = initialEnabled;
    this.language = initialLang || "en-IN";
    this.preferredVoice = null;
    this.isSpeaking = false;
    this.speechEndTime = 0;
    this.disposed = false;
    this._initVoices();
  }

  _pickVoice() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      const voices = window.speechSynthesis.getVoices();
      if (!voices || !voices.length) return;
      const normLang = (v) => (v.lang || "").toLowerCase().replace("_", "-");
      const target = (this.language || "en-IN").toLowerCase().replace("_", "-");
      const base = target.split("-")[0];
      const nameRe = LANG_HINTS[this.language]?.re;
      const googleHi =
        voices.find((v) => /google/i.test(v.name || "") && normLang(v) === "hi-in") ||
        voices.find((v) => /google/i.test(v.voiceURI || "") && normLang(v) === "hi-in") ||
        voices.find(
          (v) =>
            /google/i.test(v.name || "") &&
            /hi[-_]in|hindi|हिन्दी/i.test(`${v.name || ""} ${v.lang || ""}`)
        ) ||
        voices.find((v) => normLang(v) === "hi-in");

      if (target === "en-in" || target === "hi-in") {
        if (googleHi) {
          this.preferredVoice = googleHi;
          return;
        }
      }

      const exact = voices.find((v) => normLang(v) === target);
      const sameBase = voices.find(
        (v) => normLang(v).startsWith(`${base}-`) || normLang(v) === base
      );
      const byName = nameRe
        ? voices.find((v) => nameRe.test(`${v.name || ""} ${v.voiceURI || ""}`))
        : null;
      const inFemale = voices.find(
        (v) =>
          /en[-_]IN/i.test(v.lang) &&
          /neerja|heera|female|veena|raveena|priya|aditi|google/i.test(v.name)
      );
      const inAny = voices.find((v) => /en[-_]IN/i.test(v.lang));
      if (target !== "en-in") {
        this.preferredVoice = exact || sameBase || byName || null;
        return;
      }
      this.preferredVoice = inFemale || inAny || voices.find((v) => /^en/i.test(v.lang)) || null;
    } catch {
      /* noop */
    }
  }

  _initVoices() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const pick = () => this._pickVoice();
    pick();
    window.speechSynthesis.addEventListener?.("voiceschanged", pick);
    this._onVoicesChanged = pick;
  }

  setLanguage(lang) {
    this.language = lang || "en-IN";
    this._pickVoice();
  }

  setEnabled(on) {
    this.enabled = Boolean(on);
    if (!this.enabled) {
      this._stopAudio();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          /* noop */
        }
      }
      this.isSpeaking = false;
      this.speechEndTime = 0;
    }
  }

  _stopAudio() {
    try {
      if (this.audioEl) {
        this.audioEl.pause();
        this.audioEl.src = "";
        this.audioEl = null;
      }
    } catch {
      /* noop */
    }
  }

  ensureCtx() {
    if (this.disposed) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  playWaterSound() {
    if (!this.enabled || this.disposed) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const bufSize = Math.floor(this.ctx.sampleRate * 0.65);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * 0.35;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.value = 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.038, now + 0.12);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(this.ctx.destination);
    noise.start(now);

    for (let i = 0; i < 6; i++) {
      const t = now + 0.1 + i * 0.085 + Math.random() * 0.025;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      const f0 = 540 + Math.random() * 280;
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.55, t + 0.065);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.048, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.11);
    }
  }

  playGrowthChime(stageNum) {
    if (!this.enabled || this.disposed) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 659.25];
    const f = notes[Math.max(0, Math.min(stageNum - 1, notes.length - 1))];
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(f, now);
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(f * 2, now);
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.2;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    osc.connect(g);
    osc2.connect(g2);
    g2.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.6);
    osc2.stop(now + 0.6);
  }

  playBloomArpeggio() {
    if (!this.enabled || this.disposed) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const freqs = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66];
    const now = this.ctx.currentTime;
    freqs.forEach((f, i) => {
      const t = now + i * 0.085;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 1.2);
    });
  }

  playSparkleCascade() {
    if (!this.enabled || this.disposed) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const freqs = [1046.5, 1318.5, 1567.98, 2093.0, 1760.0, 2349.32];
    const now = this.ctx.currentTime;
    freqs.forEach((f, i) => {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.045, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  speak(text, stageNum) {
    if (!this.enabled || this.disposed) return;
    this._stopAudio();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* noop */
      }
    }

    const bundledLangs = ["ta-IN", "te-IN", "kn-IN", "ml-IN"];
    const fallbackSpeech = () => {
      if (this.disposed || !this.enabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
        return;
      }
      try {
        const spoken = normalizeSpeechText(text, this.language);
        const u = new SpeechSynthesisUtterance(spoken);
        if (this.preferredVoice) {
          u.voice = this.preferredVoice;
          u.lang = this.preferredVoice.lang || this.language || "en-IN";
        } else {
          u.lang = this.language || "en-IN";
        }
        u.pitch = 1.14;
        u.rate = 0.94;
        u.volume = 0.92;
        const estMs = Math.max(1800, spoken.length * 68);
        this.isSpeaking = true;
        this.speechEndTime = performance.now() + estMs;
        u.onstart = () => {
          this.isSpeaking = true;
          this.speechEndTime = performance.now() + estMs;
        };
        u.onend = () => {
          this.isSpeaking = false;
          this.speechEndTime = 0;
        };
        u.onerror = () => {
          this.isSpeaking = false;
          this.speechEndTime = 0;
        };
        window.speechSynthesis.speak(u);
      } catch {
        this.isSpeaking = false;
      }
    };

    if (stageNum >= 1 && stageNum <= 7 && bundledLangs.includes(this.language)) {
      try {
        const url = `${import.meta.env.BASE_URL}audio/${this.language}/plant-stage-${stageNum}.mp3`;
        const el = new Audio(url);
        this.audioEl = el;
        el.volume = 0.96;
        el.onplay = () => {
          this.isSpeaking = true;
          this.speechEndTime = performance.now() + Math.max(2000, (el.duration || 4) * 1000);
        };
        el.onended = () => {
          this.isSpeaking = false;
          this.speechEndTime = 0;
          if (this.audioEl === el) this.audioEl = null;
        };
        el.onerror = () => {
          if (this.audioEl === el) this.audioEl = null;
          fallbackSpeech();
        };
        const p = el.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            if (this.audioEl === el) this.audioEl = null;
            fallbackSpeech();
          });
        }
        return;
      } catch {
        /* fallback */
      }
    }

    fallbackSpeech();
  }

  dispose() {
    this.disposed = true;
    this.setEnabled(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window && this._onVoicesChanged) {
      window.speechSynthesis.removeEventListener?.("voiceschanged", this._onVoicesChanged);
    }
    if (this.ctx) {
      this.ctx.close?.().catch(() => {});
      this.ctx = null;
    }
  }
}

/* ============================================================================
 * 2. PROCEDURAL CANVAS TEXTURES (MEADOW, SOIL, LEAVES, STEMS, PETALS, WINGS)
 * ========================================================================== */
function markSRGB(tex) {
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMeadowGroundTexture() {
  const s = 512;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(s * 0.5, s * 0.5, 16, s * 0.5, s * 0.5, s * 0.55);
  g.addColorStop(0, "#58a83e");
  g.addColorStop(0.55, "#68b948");
  g.addColorStop(1, "#79c652");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const r = 1 + Math.random() * 3.5;
    ctx.fillStyle =
      Math.random() < 0.5 ? "rgba(175, 232, 110, 0.14)" : "rgba(42, 102, 34, 0.12)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 600; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    ctx.strokeStyle =
      Math.random() < 0.5 ? "rgba(130, 204, 82, 0.25)" : "rgba(48, 108, 36, 0.22)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 4, y - 4 - Math.random() * 6);
    ctx.stroke();
  }
  const tex = markSRGB(new THREE.CanvasTexture(c));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function makeSoilTexture() {
  const s = 256;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#5c402d";
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const r = 0.8 + Math.random() * 3.2;
    const pick = Math.random();
    if (pick < 0.35) ctx.fillStyle = "rgba(42, 26, 16, 0.45)";
    else if (pick < 0.72) ctx.fillStyle = "rgba(120, 86, 62, 0.38)";
    else ctx.fillStyle = "rgba(168, 134, 104, 0.24)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = markSRGB(new THREE.CanvasTexture(c));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function makeLeafTexture(variant = "mid") {
  const s = 256;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, s, 0, 0);
  if (variant === "baby") {
    g.addColorStop(0, "#4f9c2e");
    g.addColorStop(0.45, "#76c947");
    g.addColorStop(1, "#a9ea6c");
  } else if (variant === "deep") {
    g.addColorStop(0, "#1e5720");
    g.addColorStop(0.5, "#337d2b");
    g.addColorStop(1, "#4ea339");
  } else {
    g.addColorStop(0, "#296b26");
    g.addColorStop(0.48, "#469936");
    g.addColorStop(0.88, "#6cbf49");
    g.addColorStop(1, "#82d156");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  for (let i = 0; i < 650; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const r = 1.5 + Math.random() * 5.5;
    ctx.fillStyle =
      Math.random() < 0.5 ? "rgba(220,255,165,0.06)" : "rgba(18,52,18,0.075)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = "rgba(20,62,18,0.32)";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s);
  ctx.lineTo(s * 0.5, s * 0.05);
  ctx.stroke();

  ctx.strokeStyle =
    variant === "deep" ? "rgba(165,220,120,0.5)" : "rgba(218,250,175,0.7)";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s);
  ctx.lineTo(s * 0.5, s * 0.05);
  ctx.stroke();

  for (let i = 1; i <= 8; i++) {
    const y = s * (0.91 - i * 0.098);
    const span = Math.sin((i / 9) * Math.PI) * 0.95 + 0.15;
    ctx.strokeStyle = "rgba(210,248,160,0.42)";
    ctx.lineWidth = 2.4 - i * 0.14;
    [-1, 1].forEach((side) => {
      const cx1 = s * (0.5 + side * 0.22 * span);
      const cy1 = y - 14;
      const ex = s * (0.5 + side * 0.45 * span);
      const ey = y - 34;
      ctx.beginPath();
      ctx.moveTo(s * 0.5, y);
      ctx.quadraticCurveTo(cx1, cy1, ex, ey);
      ctx.stroke();

      ctx.strokeStyle = "rgba(210,248,160,0.22)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx1, cy1 - 3);
      ctx.quadraticCurveTo(cx1 + side * 14, cy1 - 12, ex + side * 6, ey - 16);
      ctx.stroke();
      ctx.strokeStyle = "rgba(210,248,160,0.42)";
      ctx.lineWidth = 2.4 - i * 0.14;
    });
  }
  return markSRGB(new THREE.CanvasTexture(c));
}

function makeLeafBumpTexture() {
  const s = 256;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#7c7c7c";
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = "#ececec";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s);
  ctx.lineTo(s * 0.5, s * 0.04);
  ctx.stroke();
  ctx.strokeStyle = "#c8c8c8";
  ctx.lineWidth = 3;
  for (let i = 1; i <= 8; i++) {
    const y = s * (0.91 - i * 0.098);
    const span = Math.sin((i / 9) * Math.PI) * 0.95 + 0.15;
    [-1, 1].forEach((side) => {
      ctx.beginPath();
      ctx.moveTo(s * 0.5, y);
      ctx.quadraticCurveTo(
        s * (0.5 + side * 0.22 * span),
        y - 14,
        s * (0.5 + side * 0.45 * span),
        y - 34
      );
      ctx.stroke();
    });
  }
  return new THREE.CanvasTexture(c);
}

function makeStemTexture() {
  const s = 128;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#478f32";
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * s;
    ctx.fillStyle =
      Math.random() < 0.5 ? "rgba(30,72,20,0.22)" : "rgba(130,198,85,0.2)";
    ctx.fillRect(x, 0, 1 + Math.random() * 2.5, s);
  }
  const tex = markSRGB(new THREE.CanvasTexture(c));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  return tex;
}

function makeSkinBumpTexture() {
  const s = 128;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 500; i++) {
    const v = 105 + Math.floor(Math.random() * 48);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.arc(Math.random() * s, Math.random() * s, 0.8 + Math.random() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makePetalTexture(cBase, cMid, cTip) {
  const s = 256;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, s, 0, 0);
  g.addColorStop(0, cBase);
  g.addColorStop(0.28, cMid);
  g.addColorStop(0.75, cTip);
  g.addColorStop(1, "#ffffff");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  for (let i = -8; i <= 8; i++) {
    ctx.strokeStyle = i % 2 === 0 ? "rgba(255,255,255,0.22)" : "rgba(120,40,60,0.08)";
    ctx.lineWidth = i % 2 === 0 ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.moveTo(s * 0.5, s);
    ctx.quadraticCurveTo(s * 0.5 + i * 16, s * 0.52, s * 0.5 + i * 24, 0);
    ctx.stroke();
  }
  return markSRGB(new THREE.CanvasTexture(c));
}

function makeButterflyWingTex(pal) {
  const s = 256;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, s, s);

  ctx.beginPath();
  ctx.moveTo(10, s * 0.5);
  ctx.bezierCurveTo(60, 12, 220, 18, 244, s * 0.34);
  ctx.bezierCurveTo(252, s * 0.48, 210, s * 0.56, 175, s * 0.56);
  ctx.bezierCurveTo(215, s * 0.66, 225, s * 0.88, 170, s * 0.94);
  ctx.bezierCurveTo(95, s * 0.98, 22, s * 0.78, 10, s * 0.5);
  ctx.closePath();

  const g = ctx.createRadialGradient(20, s * 0.5, 10, 130, s * 0.5, 220);
  g.addColorStop(0, pal.inner);
  g.addColorStop(0.55, pal.mid);
  g.addColorStop(0.86, pal.edge);
  g.addColorStop(1, pal.border);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 4.5;
  for (let a = -0.65; a <= 0.65; a += 0.25) {
    ctx.beginPath();
    ctx.moveTo(10, s * 0.5);
    ctx.quadraticCurveTo(120, s * 0.5 + Math.sin(a) * 65, 250, s * 0.5 + Math.sin(a) * 125);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(224, 52 + i * 28, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 8;
  ctx.stroke();

  return markSRGB(new THREE.CanvasTexture(c));
}

/* Lazy module-level cache so procedural textures are painted ONCE per session */
const PETAL_HUES = [
  ["#e11d48", "#fb7185", "#ffe4e6"],
  ["#d97706", "#fbbf24", "#fef9c3"],
  ["#7c3aed", "#c084fc", "#f3e8ff"],
  ["#db2777", "#f472b6", "#fce7f3"],
];
const BUTTERFLY_PALETTES = [
  { inner: "#0ea5e9", mid: "#38bdf8", edge: "#6366f1", border: "#1e1b4b" },
  { inner: "#eab308", mid: "#fde047", edge: "#fef08a", border: "#27272a" },
  { inner: "#f97316", mid: "#fb923c", edge: "#fbbf24", border: "#1c1917" },
  { inner: "#e879f9", mid: "#f472b6", edge: "#fbcfe8", border: "#4a044e" },
  { inner: "#10b981", mid: "#34d399", edge: "#a7f3d0", border: "#064e3b" },
];
let cachedTextures = null;
function getSharedTextures() {
  if (cachedTextures) return cachedTextures;
  cachedTextures = {
    meadowTex: makeMeadowGroundTexture(),
    soilTex: makeSoilTexture(),
    leafBumpTex: makeLeafBumpTexture(),
    stemTex: makeStemTexture(),
    skinBumpTex: makeSkinBumpTexture(),
    babyLeafTex: makeLeafTexture("baby"),
    midLeafTex: makeLeafTexture("mid"),
    deepLeafTex: makeLeafTexture("deep"),
    petalTexs: PETAL_HUES.map((h) => makePetalTexture(...h)),
    wingTexs: BUTTERFLY_PALETTES.map((p) => makeButterflyWingTex(p)),
  };
  return cachedTextures;
}

function makeTaperedTubeGeo(curve, segs, radSegs, rFn) {
  const frames = curve.computeFrenetFrames(segs, false);
  const verts = [];
  const norms = [];
  const uvs = [];
  const indices = [];
  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);
    const r = Math.max(0.004, rFn(t));
    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const sin = Math.sin(a);
      const cos = -Math.cos(a);
      v.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z
      ).normalize();
      norms.push(v.x, v.y, v.z);
      verts.push(P.x + r * v.x, P.y + r * v.y, P.z + r * v.z);
      uvs.push(j / radSegs, t);
    }
  }
  const stride = radSegs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(norms, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function makeLeafGeo(len = 0.72, wid = 0.42, curl = 0.22, cup = 0.08) {
  const g = new THREE.PlaneGeometry(wid, len, 10, 14);
  g.translate(0, len * 0.5, 0);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const origX = pos.getX(i);
    const origY = pos.getY(i);
    const t = THREE.MathUtils.clamp(origY / len, 0, 1);
    const xNorm = wid > 0 ? origX / (wid * 0.5) : 0;
    const env = Math.sin(Math.pow(t, 0.56) * Math.PI);
    const serrate = 1 + Math.sin(t * Math.PI * 10) * 0.036 * env;
    const x = origX * env * serrate;
    const z =
      -Math.pow(t, 1.65) * curl +
      Math.pow(Math.abs(xNorm), 1.3) * cup * env +
      Math.sin(t * Math.PI * 4) * 0.014 * Math.abs(xNorm);
    pos.setXYZ(i, x, t * len, z);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function makePetalGeo() {
  const g = new THREE.PlaneGeometry(0.28, 0.44, 8, 10);
  g.translate(0, 0.22, 0);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const origX = pos.getX(i);
    const origY = pos.getY(i);
    const t = THREE.MathUtils.clamp(origY / 0.44, 0, 1);
    const env = Math.sin(Math.pow(t, 0.65) * Math.PI) * 1.18;
    const x = origX * env;
    const ruffle = Math.sin(origX * 26) * 0.016 * t;
    const z = Math.pow(t, 1.9) * 0.09 - Math.pow(origX / 0.16, 2) * 0.055 + ruffle;
    pos.setXYZ(i, x, t * 0.44, z);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/* ============================================================================
 * 3. REACT COMPONENT: TASK-DRIVEN 3D LITTLE GARDEN FRIEND
 * ========================================================================== */
export default function PlantGrowthToy({
  stage = 1,
  startFromStage,
  autoCelebrate = false,
  celebrateTrigger = 0,
  paused = false,
  disableSpeech = false,
  showControls = true,
  reducedMotion = false,
  audioEnabled = true,
  language = "en-IN",
  shouldCelebrateGrowth = false,
  onCelebrated,
  className = "",
}) {
  const safeStage = Math.max(1, Math.min(7, Number(stage) || 1));
  const safeStartStage =
    startFromStage !== undefined
      ? Math.max(1, Math.min(safeStage, Number(startFromStage) || 1))
      : undefined;
  const containerRef = useRef(null);
  const controllerRef = useRef(null);
  const audioRef = useRef(null);
  const initialCelebrateTriggerRef = useRef(celebrateTrigger);
  const [soundOn, setSoundOn] = useState(Boolean(audioEnabled));
  const [webglFailed, setWebglFailed] = useState(false);

  const propsRef = useRef({
    stage: safeStage,
    startFromStage: safeStartStage,
    autoCelebrate,
    paused,
    disableSpeech,
    reducedMotion,
    language,
    shouldCelebrateGrowth,
    onCelebrated,
  });
  propsRef.current = {
    stage: safeStage,
    startFromStage: safeStartStage,
    autoCelebrate,
    paused,
    disableSpeech,
    reducedMotion,
    language,
    shouldCelebrateGrowth,
    onCelebrated,
  };

  useEffect(() => {
    setSoundOn(Boolean(audioEnabled));
  }, [audioEnabled]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.setEnabled(soundOn);
  }, [soundOn]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.setLanguage(language);
  }, [language]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    const audio = new GardenAudio(soundOn, propsRef.current.language);
    audioRef.current = audio;

    const scene = new THREE.Scene();
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.set(0, 1.85, 5.2);
    const lookTarget = new THREE.Vector3(0, 0.95, 0);
    camera.lookAt(lookTarget);

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);

    const sharedTex = getSharedTextures();

    // Sky gradient dome (converted through Three.js colorspace pipeline for r188)
    const skyGeo = new THREE.SphereGeometry(65, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color("#6dc0ff") },
        midColor: { value: new THREE.Color("#d6f1ff") },
        bottomColor: { value: new THREE.Color("#fff5d6") },
      },
      vertexShader: `
        varying vec3 vP;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vP = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        varying vec3 vP;
        void main() {
          float h = normalize(vP).y;
          vec3 c = mix(bottomColor, midColor, smoothstep(-0.08, 0.25, h));
          c = mix(c, topColor, smoothstep(0.25, 0.85, h));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Warm glowing sun high in upper-left corner
    const sunGroup = new THREE.Group();
    sunGroup.position.set(-14, 14, -22);
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.6, 32),
      new THREE.MeshBasicMaterial({ color: "#fff8c4" })
    );
    sunGroup.add(sunDisc);
    const sunGlow = new THREE.Mesh(
      new THREE.CircleGeometry(5.6, 32),
      new THREE.MeshBasicMaterial({
        color: "#fde68a",
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    sunGlow.position.z = -0.1;
    sunGroup.add(sunGlow);

    const raysGroup = new THREE.Group();
    const rayGeo = new THREE.PlaneGeometry(1.1, 14);
    const rayMat = new THREE.MeshBasicMaterial({
      color: "#fef9c3",
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    for (let i = 0; i < 8; i++) {
      const ray = new THREE.Mesh(rayGeo, rayMat);
      ray.rotation.z = (i / 8) * Math.PI * 2;
      raysGroup.add(ray);
    }
    raysGroup.position.z = -0.2;
    sunGroup.add(raysGroup);
    scene.add(sunGroup);

    // Fluffy drifting 3D clouds
    const clouds = [];
    const cloudMat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 0.95,
      emissive: "#e6f4ff",
      emissiveIntensity: 0.25,
    });
    const cloudPuffGeo = new THREE.SphereGeometry(1, 10, 8);
    const createCloud = (x, y, z, scale) => {
      const g = new THREE.Group();
      const puffs = [
        [0, 0, 0, 1.15],
        [-0.95, -0.18, 0.1, 0.82],
        [0.95, -0.15, -0.1, 0.88],
        [0.35, 0.42, 0, 0.78],
        [-0.4, 0.35, -0.1, 0.72],
      ];
      puffs.forEach(([px, py, pz, r]) => {
        const m = new THREE.Mesh(cloudPuffGeo, cloudMat);
        m.position.set(px, py, pz);
        m.scale.set(1.2 * r, 0.82 * r, 0.8 * r);
        g.add(m);
      });
      g.position.set(x, y, z);
      g.scale.setScalar(scale);
      scene.add(g);
      clouds.push({ g, speed: 0.18 + Math.random() * 0.16 });
    };
    createCloud(-10, 7.5, -18, 1.25);
    createCloud(7, 8.8, -21, 1.4);
    createCloud(-2, 10.2, -25, 1.1);
    createCloud(14, 6.2, -16, 0.95);

    // Physically-calibrated 3-point sunlit meadow lighting (Three.js r188)
    scene.add(new THREE.HemisphereLight("#d8f1ff", "#6ea448", 2.35));

    const sunLight = new THREE.DirectionalLight("#fff5dc", 3.25);
    sunLight.position.set(-7, 11, 7);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 30;
    const sd = 6.5;
    sunLight.shadow.camera.left = -sd;
    sunLight.shadow.camera.right = sd;
    sunLight.shadow.camera.top = sd;
    sunLight.shadow.camera.bottom = -sd;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight("#cbe9ff", 1.2);
    rimLight.position.set(6, 5, -6);
    scene.add(rimLight);

    // Lush grassy meadow
    const meadowTex = sharedTex.meadowTex;
    const groundGeo = new THREE.PlaneGeometry(60, 60, 36, 36);
    groundGeo.rotateX(-Math.PI / 2);
    const gp = groundGeo.attributes.position;
    for (let i = 0; i < gp.count; i++) {
      const x = gp.getX(i);
      const z = gp.getZ(i);
      const dist = Math.hypot(x, z);
      const hill =
        dist > 3.2
          ? Math.sin(x * 0.22) * Math.cos(z * 0.18) * 0.95 +
            Math.pow((dist - 3.2) * 0.08, 1.7)
          : 0;
      gp.setY(i, hill * (z < 0 ? 1.0 : 0.35));
    }
    groundGeo.computeVertexNormals();
    const groundMesh = new THREE.Mesh(
      groundGeo,
      new THREE.MeshStandardMaterial({ map: meadowTex, roughness: 0.96, metalness: 0.0 })
    );
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Crumbly dark loam soil mound
    const soilTex = sharedTex.soilTex;
    const soilMat = new THREE.MeshStandardMaterial({
      map: soilTex,
      bumpMap: soilTex,
      bumpScale: 0.055,
      roughness: 0.95,
      color: "#b8a596",
    });
    const moundMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.18, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.48),
      soilMat
    );
    moundMesh.scale.set(1.12, 0.24, 1.05);
    moundMesh.position.y = -0.02;
    moundMesh.receiveShadow = true;
    scene.add(moundMesh);

    // Pebbles
    const pebbleCoords = [
      [-0.95, 0.06, 0.42, 0.14],
      [0.92, 0.05, 0.36, 0.12],
      [-0.62, 0.05, 0.85, 0.11],
      [0.68, 0.06, 0.82, 0.15],
      [-1.12, 0.06, -0.3, 0.16],
      [1.08, 0.06, -0.25, 0.13],
    ];
    pebbleCoords.forEach(([x, y, z, s], i) => {
      const pm = new THREE.Mesh(
        new THREE.SphereGeometry(s, 12, 10),
        new THREE.MeshStandardMaterial({
          color: [0x9ca3af, 0xb8ad9e, 0x8b959e, 0xc2b8a8][i % 4],
          roughness: 0.65,
        })
      );
      pm.scale.set(1.3, 0.55, 0.95);
      pm.position.set(x, y, z);
      pm.rotation.y = Math.random() * Math.PI;
      pm.castShadow = true;
      pm.receiveShadow = true;
      scene.add(pm);
    });

    // 180 instanced swaying grass blades (smooth on phones & laptops)
    const GRASS_COUNT = 180;
    const bladeGeo = new THREE.ConeGeometry(0.042, 0.58, 4);
    bladeGeo.translate(0, 0.29, 0);
    const bladeMat = new THREE.MeshStandardMaterial({
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    const grassInst = new THREE.InstancedMesh(bladeGeo, bladeMat, GRASS_COUNT);
    grassInst.castShadow = false;
    grassInst.receiveShadow = true;
    const grassData = [];
    const dummy = new THREE.Object3D();
    const colorPalette = [0x3d8b35, 0x4ca13b, 0x5fb442, 0x73c24a, 0x88cc52];
    let placed = 0;
    while (placed < GRASS_COUNT) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 1.05 + Math.pow(Math.random(), 0.75) * 6.8;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      if (z > 0.2 && Math.abs(x) < 1.35) continue;
      const hScale = 0.55 + Math.random() * 0.95;
      const rotY = Math.random() * Math.PI * 2;
      const baseTilt = (Math.random() - 0.5) * 0.28;
      dummy.position.set(x, 0, z);
      dummy.rotation.set(baseTilt, rotY, (Math.random() - 0.5) * 0.2);
      dummy.scale.set(0.8 + Math.random() * 0.6, hScale, 1);
      dummy.updateMatrix();
      grassInst.setMatrixAt(placed, dummy.matrix);
      grassInst.setColorAt(placed, new THREE.Color(colorPalette[placed % colorPalette.length]));
      grassData.push({ x, z, rotY, baseTilt, hScale, phase: Math.random() * Math.PI * 2 });
      placed++;
    }
    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    scene.add(grassInst);

    // Distant wild clover dots
    const cloverMat = new THREE.MeshBasicMaterial({ color: "#fffde7" });
    const cloverYellow = new THREE.MeshBasicMaterial({ color: "#fef08a" });
    const cloverGeo = new THREE.SphereGeometry(0.065, 8, 8);
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const cx = side * (2.6 + Math.random() * 5.2);
      const cz = -1.5 - Math.random() * 6.5;
      const dot = new THREE.Mesh(cloverGeo, i % 3 === 0 ? cloverYellow : cloverMat);
      dot.position.set(cx, 0.25 + Math.random() * 0.15, cz);
      scene.add(dot);
    }

    // Animated 3D watering can
    const wateringCan = new THREE.Group();
    const canMat = new THREE.MeshStandardMaterial({
      color: "#60b8f8",
      roughness: 0.28,
      metalness: 0.22,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: "#e0ad52",
      roughness: 0.3,
      metalness: 0.72,
    });
    const cBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.56, 24), canMat);
    cBody.castShadow = true;
    wateringCan.add(cBody);
    const cHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.21, 0.032, 10, 24, Math.PI * 1.15),
      canMat
    );
    cHandle.position.set(0.3, 0.02, 0);
    cHandle.rotation.z = -Math.PI * 0.58;
    wateringCan.add(cHandle);
    const cSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.062, 0.54, 14), brassMat);
    cSpout.position.set(-0.37, 0.08, 0);
    cSpout.rotation.z = 0.85;
    cSpout.castShadow = true;
    wateringCan.add(cSpout);
    const cNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.042, 0.09, 16), brassMat);
    cNozzle.position.set(-0.56, 0.25, 0);
    cNozzle.rotation.z = 0.85;
    wateringCan.add(cNozzle);
    wateringCan.position.set(3.4, 3.0, 0.4);
    wateringCan.visible = false;
    scene.add(wateringCan);

    // Droplets pool
    const drops = [];
    const dropGeo = new THREE.SphereGeometry(0.042, 8, 8);
    dropGeo.scale(0.82, 1.45, 0.82);
    const dropMat = new THREE.MeshPhysicalMaterial({
      color: "#a5f3fc",
      roughness: 0.08,
      transparent: true,
      opacity: 0.88,
    });
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(dropGeo, dropMat);
      m.visible = false;
      scene.add(m);
      drops.push({ mesh: m, active: false, vel: new THREE.Vector3(), life: 0 });
    }

    // Concentric soil ripples
    const ripples = [];
    const ringGeo = new THREE.RingGeometry(0.1, 0.14, 24);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const rm = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: "#bae6fd",
          transparent: true,
          opacity: 0.75,
          depthWrite: false,
        })
      );
      rm.visible = false;
      scene.add(rm);
      ripples.push({ mesh: rm, active: false, age: 0 });
    }
    const spawnRipple = (x, z) => {
      const r = ripples.find((v) => !v.active);
      if (!r) return;
      r.active = true;
      r.age = 0;
      r.mesh.position.set(x, 0.23, z);
      r.mesh.scale.setScalar(0.5);
      r.mesh.visible = true;
    };

    // Sparkle confetti pool
    const confetti = [];
    const confGeo = new THREE.OctahedronGeometry(0.065, 0);
    for (let i = 0; i < 65; i++) {
      const cm = new THREE.Mesh(
        confGeo,
        new THREE.MeshBasicMaterial({ color: "#fde047", transparent: true, opacity: 0.95 })
      );
      cm.visible = false;
      scene.add(cm);
      confetti.push({ mesh: cm, active: false, vel: new THREE.Vector3(), life: 0, maxLife: 1.2 });
    }
    const burstSparkles = (origin, count = 24) => {
      const cols = [0xfde047, 0xfb7185, 0x38bdf8, 0xa78bfa, 0x4ade80, 0xfb923c];
      let n = 0;
      for (const c of confetti) {
        if (!c.active && n < count) {
          c.active = true;
          c.life = 0;
          c.maxLife = 0.85 + Math.random() * 0.65;
          c.mesh.visible = true;
          c.mesh.material.color.setHex(cols[n % cols.length]);
          c.mesh.position.copy(origin);
          const a = Math.random() * Math.PI * 2;
          const s = 0.8 + Math.random() * 1.9;
          c.vel.set(Math.cos(a) * s, 1.4 + Math.random() * 2.2, Math.sin(a) * s);
          n++;
        }
      }
    };

    // Floating golden pollen motes
    const pollenCount = 28;
    const pollenPos = new Float32Array(pollenCount * 3);
    for (let i = 0; i < pollenCount; i++) {
      pollenPos[i * 3] = (Math.random() - 0.5) * 7.0;
      pollenPos[i * 3 + 1] = 0.5 + Math.random() * 4.2;
      pollenPos[i * 3 + 2] = (Math.random() - 0.5) * 4.5;
    }
    const pollenGeo = new THREE.BufferGeometry();
    pollenGeo.setAttribute("position", new THREE.BufferAttribute(pollenPos, 3));
    const pollenPts = new THREE.Points(
      pollenGeo,
      new THREE.PointsMaterial({
        color: "#fff3a8",
        size: 0.08,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(pollenPts);

    // Living plant character
    const plantRoot = new THREE.Group();
    plantRoot.position.y = 0.14;
    scene.add(plantRoot);

    const leafBumpTex = sharedTex.leafBumpTex;
    const stemTex = sharedTex.stemTex;
    const skinBumpTex = sharedTex.skinBumpTex;
    const babyLeafTex = sharedTex.babyLeafTex;
    const midLeafTex = sharedTex.midLeafTex;
    const deepLeafTex = sharedTex.deepLeafTex;

    const babyLeafMat = new THREE.MeshStandardMaterial({
      map: babyLeafTex,
      bumpMap: leafBumpTex,
      bumpScale: 0.022,
      side: THREE.DoubleSide,
      roughness: 0.34,
      metalness: 0.02,
      emissive: "#386e1e",
      emissiveIntensity: 0.14,
    });
    const midLeafMat = new THREE.MeshStandardMaterial({
      map: midLeafTex,
      bumpMap: leafBumpTex,
      bumpScale: 0.032,
      side: THREE.DoubleSide,
      roughness: 0.36,
      metalness: 0.03,
      emissive: "#235217",
      emissiveIntensity: 0.12,
    });
    const deepLeafMat = new THREE.MeshStandardMaterial({
      map: deepLeafTex,
      bumpMap: leafBumpTex,
      bumpScale: 0.036,
      side: THREE.DoubleSide,
      roughness: 0.38,
      metalness: 0.02,
      emissive: "#173810",
      emissiveIntensity: 0.08,
    });
    const stemMat = new THREE.MeshStandardMaterial({
      map: stemTex,
      bumpMap: stemTex,
      bumpScale: 0.015,
      color: "#88c966",
      roughness: 0.56,
    });
    const seedSkinMat = new THREE.MeshStandardMaterial({
      color: "#7a4e2b",
      bumpMap: skinBumpTex,
      bumpScale: 0.016,
      roughness: 0.44,
    });
    const dewMat = new THREE.MeshPhysicalMaterial({
      color: "#e0f7ff",
      roughness: 0.04,
      metalness: 0.0,
      transparent: true,
      opacity: 0.85,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });

    // Roots
    const rootsGroup = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.35;
      const rCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang) * 0.08, 0.24, Math.sin(ang) * 0.08 - 0.04),
        new THREE.Vector3(Math.cos(ang) * 0.3, 0.09, Math.sin(ang) * 0.3 - 0.02),
        new THREE.Vector3(Math.cos(ang) * 0.52, -0.02, Math.sin(ang) * 0.52),
      ]);
      const rMesh = new THREE.Mesh(
        makeTaperedTubeGeo(rCurve, 10, 7, (t) => THREE.MathUtils.lerp(0.085, 0.018, t)),
        stemMat
      );
      rMesh.castShadow = true;
      rMesh.receiveShadow = true;
      rootsGroup.add(rMesh);
    }
    rootsGroup.scale.setScalar(0.3);
    plantRoot.add(rootsGroup);

    // Tapered S-curved main stem
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.02, -0.05),
      new THREE.Vector3(-0.04, 0.58, -0.1),
      new THREE.Vector3(0.05, 1.25, -0.14),
      new THREE.Vector3(-0.03, 1.85, -0.12),
      new THREE.Vector3(0, 2.38, -0.09),
    ]);
    const mainStem = new THREE.Mesh(
      makeTaperedTubeGeo(stemCurve, 34, 12, (t) =>
        THREE.MathUtils.lerp(0.155, 0.055, Math.pow(t, 0.8))
      ),
      stemMat
    );
    mainStem.scale.set(1, 0.05, 1);
    mainStem.castShadow = true;
    mainStem.receiveShadow = true;
    plantRoot.add(mainStem);

    const growthItems = [];
    const animatedLeaves = [];
    const addGrowthItem = (obj, minStage, targetScale = 1, parent = plantRoot) => {
      obj.scale.set(0.001, 0.001, 0.001);
      obj.visible = false;
      parent.add(obj);
      growthItems.push({ obj, minStage, targetScale, curScale: 0.001 });
    };

    // Secondary arching branches
    const branchSpecs = [
      { pts: [[0, 0.65, -0.12], [-0.45, 0.92, -0.22], [-0.95, 1.24, -0.26]], minStage: 3 },
      { pts: [[0, 0.68, -0.12], [0.46, 0.95, -0.22], [0.98, 1.26, -0.26]], minStage: 3 },
      { pts: [[0, 1.25, -0.14], [-0.52, 1.62, -0.24], [-1.06, 1.88, -0.24]], minStage: 4 },
      { pts: [[0, 1.28, -0.14], [0.54, 1.65, -0.24], [1.08, 1.9, -0.24]], minStage: 4 },
      { pts: [[0, 1.15, -0.16], [0, 1.58, -0.46], [0, 2.02, -0.68]], minStage: 4 },
    ];
    branchSpecs.forEach((bs) => {
      const bc = new THREE.CatmullRomCurve3(bs.pts.map((p) => new THREE.Vector3(...p)));
      const bm = new THREE.Mesh(
        makeTaperedTubeGeo(bc, 16, 8, (t) => THREE.MathUtils.lerp(0.068, 0.025, t)),
        stemMat
      );
      bm.castShadow = true;
      addGrowthItem(bm, bs.minStage, 1.0, plantRoot);
    });

    // Plump Face-Pod Character Head
    const facePod = new THREE.Group();
    facePod.position.set(0, 0.36, 0.06);
    plantRoot.add(facePod);

    const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), seedSkinMat);
    headSphere.scale.set(1.06, 0.96, 0.92);
    headSphere.castShadow = true;
    facePod.add(headSphere);

    // Calyx collar
    const collarGroup = new THREE.Group();
    collarGroup.position.set(0, -0.31, -0.02);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 6), midLeafMat);
      leaf.position.set(Math.cos(a) * 0.19, 0.05, Math.sin(a) * 0.19);
      leaf.rotation.z = -Math.cos(a) * 1.15;
      leaf.rotation.x = Math.sin(a) * 1.15;
      collarGroup.add(leaf);
    }
    addGrowthItem(collarGroup, 2, 1.0, facePod);

    // Expressive 3D face
    const faceGroup = new THREE.Group();
    faceGroup.position.set(0, 0.02, 0.34);
    facePod.add(faceGroup);

    const eyes = [];
    const scleraMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.1 });
    const irisMat = new THREE.MeshStandardMaterial({ color: "#3b2416", roughness: 0.12 });
    const catchMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
    const eyelidMat = new THREE.MeshStandardMaterial({ color: "#7a4e2b", roughness: 0.45 });

    [-0.155, 0.155].forEach((ex) => {
      const eg = new THREE.Group();
      eg.position.set(ex, 0.06, 0);

      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.098, 18, 14), scleraMat);
      sclera.scale.set(1, 1.08, 0.55);
      eg.add(sclera);

      const pupilPivot = new THREE.Group();
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12), irisMat);
      iris.position.set(0, 0, 0.036);
      iris.scale.set(1, 1.05, 0.45);
      pupilPivot.add(iris);

      const catch1 = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), catchMat);
      catch1.position.set(-0.02, 0.026, 0.062);
      pupilPivot.add(catch1);

      const catch2 = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), catchMat);
      catch2.position.set(0.022, -0.018, 0.061);
      pupilPivot.add(catch2);
      eg.add(pupilPivot);

      const lid = new THREE.Mesh(
        new THREE.SphereGeometry(0.104, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        eyelidMat
      );
      lid.scale.set(1, 1.08, 0.58);
      lid.rotation.x = -Math.PI * 0.55;
      eg.add(lid);

      const squintCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.075, -0.02, 0.05),
        new THREE.Vector3(0, 0.055, 0.065),
        new THREE.Vector3(0.075, -0.02, 0.05),
      ]);
      const squint = new THREE.Mesh(
        new THREE.TubeGeometry(squintCurve, 12, 0.016, 6, false),
        irisMat
      );
      squint.visible = false;
      eg.add(squint);

      const brow = new THREE.Mesh(
        new THREE.TorusGeometry(0.062, 0.012, 6, 14, Math.PI * 0.72),
        new THREE.MeshStandardMaterial({ color: "#2b6e1e", roughness: 0.48 })
      );
      brow.position.set(0, 0.135, 0.02);
      brow.rotation.z = Math.PI * 0.14;
      eg.add(brow);

      faceGroup.add(eg);
      eyes.push({ pupilPivot, lid, squint, brow });
    });

    const cheekMat = new THREE.MeshBasicMaterial({
      color: "#fb7185",
      transparent: true,
      opacity: 0.38,
    });
    const cheeks = [-0.245, 0.245].map((cx) => {
      const ch = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), cheekMat.clone());
      ch.scale.set(1.25, 0.65, 0.25);
      ch.position.set(cx, -0.045, 0.0);
      faceGroup.add(ch);
      return ch;
    });

    const mouthGroup = new THREE.Group();
    mouthGroup.position.set(0, -0.095, 0.032);
    faceGroup.add(mouthGroup);

    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.085, 0.02, 0),
      new THREE.Vector3(0, -0.045, 0.018),
      new THREE.Vector3(0.085, 0.02, 0),
    ]);
    const smileMesh = new THREE.Mesh(
      new THREE.TubeGeometry(smileCurve, 16, 0.016, 8, false),
      new THREE.MeshStandardMaterial({ color: "#7f1d1d", roughness: 0.35 })
    );
    mouthGroup.add(smileMesh);

    const openMouth = new THREE.Group();
    const cavity = new THREE.Mesh(
      new THREE.SphereGeometry(0.058, 14, 12),
      new THREE.MeshBasicMaterial({ color: "#5c1414" })
    );
    cavity.scale.set(1.1, 0.85, 0.35);
    openMouth.add(cavity);
    const tongue = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 10, 8),
      new THREE.MeshBasicMaterial({ color: "#fb7185" })
    );
    tongue.position.set(0, -0.022, 0.012);
    tongue.scale.set(1.2, 0.65, 0.4);
    openMouth.add(tongue);
    openMouth.scale.set(0.01, 0.01, 0.01);
    mouthGroup.add(openMouth);

    // Leaf geometries & unit builder
    const babyLeafGeo = makeLeafGeo(0.5, 0.31, 0.16, 0.055);
    const broadLeafGeo = makeLeafGeo(0.95, 0.58, 0.28, 0.09);
    const midLeafGeo = makeLeafGeo(0.76, 0.45, 0.23, 0.075);
    const smallLeafGeo = makeLeafGeo(0.54, 0.32, 0.15, 0.06);
    const petioleGeo = new THREE.CylinderGeometry(0.016, 0.026, 0.18, 6);
    petioleGeo.translate(0, 0.09, 0);
    const dewGeo = new THREE.SphereGeometry(0.036, 10, 8);
    dewGeo.scale(1.0, 0.68, 1.0);

    const buildLeafUnit = (geo, mat, addDew = false) => {
      const unit = new THREE.Group();
      const stalk = new THREE.Mesh(petioleGeo, stemMat);
      stalk.castShadow = true;
      unit.add(stalk);

      const lm = new THREE.Mesh(geo, mat);
      lm.position.y = 0.14;
      lm.rotation.y = Math.PI;
      lm.castShadow = true;
      lm.receiveShadow = true;
      unit.add(lm);

      if (addDew) {
        const drop = new THREE.Mesh(dewGeo, dewMat);
        drop.position.set((Math.random() - 0.5) * 0.1, 0.46, 0.08);
        lm.add(drop);
      }
      return unit;
    };

    // Baby cotyledon leaves
    const babyLeftPivot = new THREE.Group();
    babyLeftPivot.position.set(-0.08, 0.35, -0.02);
    babyLeftPivot.rotation.set(0.28, -0.25, 0.78);
    const babyLeft = new THREE.Mesh(babyLeafGeo, babyLeafMat);
    babyLeft.castShadow = true;
    babyLeftPivot.add(babyLeft);
    facePod.add(babyLeftPivot);
    animatedLeaves.push({
      pivot: babyLeftPivot,
      baseX: 0.28,
      baseZ: 0.78,
      phase: 0.2,
      amp: 0.06,
      heightNorm: 0.2,
    });

    const babyRightPivot = new THREE.Group();
    babyRightPivot.position.set(0.08, 0.35, -0.02);
    babyRightPivot.rotation.set(0.28, 0.25, -0.78);
    const babyRight = new THREE.Mesh(babyLeafGeo, babyLeafMat);
    babyRight.castShadow = true;
    babyRightPivot.add(babyRight);
    facePod.add(babyRightPivot);
    animatedLeaves.push({
      pivot: babyRightPivot,
      baseX: 0.28,
      baseZ: -0.78,
      phase: 1.4,
      amp: 0.06,
      heightNorm: 0.2,
    });

    // Side waving leaf arms (Stage 2)
    const sideLeafArms = [];
    [-1, 1].forEach((side, idx) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.38, 0.0, -0.06);
      const lm = buildLeafUnit(midLeafGeo, midLeafMat, idx === 0);
      lm.rotation.set(0.18, side * 0.4, -side * 1.15);
      lm.scale.setScalar(0.92);
      pivot.add(lm);
      addGrowthItem(pivot, 2, 1.0, facePod);
      sideLeafArms.push({ pivot, side });
    });

    // Foliage ring scatter helper
    const addFoliageRing = ({
      count,
      minStage,
      yStart,
      yStep,
      rBase,
      yawOffset,
      geo,
      mats,
      pitchMin,
      pitchMax,
      scaleMin,
      scaleMax,
      protectFrontFace = false,
      dewChance = 0.0,
    }) => {
      const goldenAngle = 2.3999632;
      for (let i = 0; i < count; i++) {
        let yaw = yawOffset + i * goldenAngle;
        yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
        const y = yStart + i * yStep;
        if (protectFrontFace && Math.abs(yaw) < 0.88) {
          yaw = yaw >= 0 ? 0.92 + (i % 4) * 0.16 : -0.92 - (i % 4) * 0.16;
        }
        const yawGrp = new THREE.Group();
        yawGrp.position.set(Math.sin(yaw) * rBase, y, Math.cos(yaw) * rBase - 0.1);
        yawGrp.rotation.y = yaw;

        const pitchPivot = new THREE.Group();
        const pitch = THREE.MathUtils.lerp(pitchMin, pitchMax, Math.random());
        const roll = (Math.random() - 0.5) * 0.24;
        pitchPivot.rotation.set(pitch, 0, roll);

        const unit = buildLeafUnit(geo, mats[i % mats.length], Math.random() < dewChance);
        unit.scale.setScalar(THREE.MathUtils.lerp(scaleMin, scaleMax, Math.random()));
        pitchPivot.add(unit);
        yawGrp.add(pitchPivot);

        addGrowthItem(yawGrp, minStage, 1.0, plantRoot);
        animatedLeaves.push({
          pivot: pitchPivot,
          baseX: pitch,
          baseZ: roll,
          phase: Math.random() * Math.PI * 2,
          amp: 0.055 + Math.random() * 0.045,
          heightNorm: THREE.MathUtils.clamp(y / 2.4, 0, 1),
        });
      }
    };

    addFoliageRing({
      count: 12,
      minStage: 2,
      yStart: 0.08,
      yStep: 0.025,
      rBase: 0.16,
      yawOffset: 0.25,
      geo: broadLeafGeo,
      mats: [deepLeafMat, midLeafMat],
      pitchMin: 1.18,
      pitchMax: 1.48,
      scaleMin: 0.9,
      scaleMax: 1.24,
      dewChance: 0.28,
    });
    addFoliageRing({
      count: 16,
      minStage: 3,
      yStart: 0.48,
      yStep: 0.052,
      rBase: 0.15,
      yawOffset: 1.1,
      geo: broadLeafGeo,
      mats: [deepLeafMat, midLeafMat, midLeafMat],
      pitchMin: 0.85,
      pitchMax: 1.28,
      scaleMin: 0.86,
      scaleMax: 1.18,
      protectFrontFace: true,
      dewChance: 0.2,
    });
    addFoliageRing({
      count: 18,
      minStage: 4,
      yStart: 1.05,
      yStep: 0.055,
      rBase: 0.12,
      yawOffset: 2.0,
      geo: midLeafGeo,
      mats: [midLeafMat, babyLeafMat, deepLeafMat],
      pitchMin: 0.68,
      pitchMax: 1.18,
      scaleMin: 0.82,
      scaleMax: 1.12,
      protectFrontFace: true,
      dewChance: 0.22,
    });
    addFoliageRing({
      count: 16,
      minStage: 5,
      yStart: 1.65,
      yStep: 0.042,
      rBase: 0.09,
      yawOffset: 0.6,
      geo: smallLeafGeo,
      mats: [babyLeafMat, midLeafMat],
      pitchMin: 0.55,
      pitchMax: 1.06,
      scaleMin: 0.88,
      scaleMax: 1.2,
      dewChance: 0.18,
    });

    const branchLeafAnchors = [
      [-0.78, 1.12, -0.22, -1.25],
      [-0.95, 1.24, -0.26, -0.85],
      [-0.62, 1.04, -0.18, -1.65],
      [0.8, 1.14, -0.22, 1.25],
      [0.98, 1.26, -0.26, 0.85],
      [0.64, 1.05, -0.18, 1.65],
      [-0.86, 1.76, -0.22, -1.0],
      [-1.06, 1.88, -0.24, -0.7],
      [0.88, 1.78, -0.22, 1.0],
      [1.08, 1.9, -0.24, 0.7],
    ];
    branchLeafAnchors.forEach(([x, y, z, yaw], idx) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = yaw;
      const p = new THREE.Group();
      const pitch = 0.88 + (idx % 3) * 0.16;
      p.rotation.x = pitch;
      const lu = buildLeafUnit(
        idx % 2 === 0 ? midLeafGeo : smallLeafGeo,
        idx % 3 === 0 ? babyLeafMat : midLeafMat,
        idx % 4 === 0
      );
      lu.scale.setScalar(0.88 + (idx % 3) * 0.1);
      p.add(lu);
      g.add(p);
      addGrowthItem(g, idx < 6 ? 3 : 4, 1.0, plantRoot);
      animatedLeaves.push({
        pivot: p,
        baseX: pitch,
        baseZ: 0,
        phase: idx * 0.9,
        amp: 0.08,
        heightNorm: THREE.MathUtils.clamp(y / 2.4, 0, 1),
      });
    });

    // 11 multi-layered flowers + 4 side buds
    const flowerHeads = [];
    const petalHues = PETAL_HUES;
    const petalGeo = makePetalGeo();
    const petalMats = petalHues.map(
      (h, idx) =>
        new THREE.MeshStandardMaterial({
          map: sharedTex.petalTexs[idx],
          side: THREE.DoubleSide,
          roughness: 0.4,
          emissive: new THREE.Color(h[1]),
          emissiveIntensity: 0.08,
        })
    );
    const centerMat = new THREE.MeshStandardMaterial({
      color: "#d97706",
      bumpMap: skinBumpTex,
      bumpScale: 0.025,
      roughness: 0.65,
    });
    const antherMat = new THREE.MeshStandardMaterial({
      color: "#fde047",
      emissive: "#ca8a04",
      emissiveIntensity: 0.22,
      roughness: 0.4,
    });
    const filamentMat = new THREE.MeshStandardMaterial({ color: "#fef3c7", roughness: 0.5 });
    const sepalMat = new THREE.MeshStandardMaterial({
      map: deepLeafTex,
      roughness: 0.5,
      side: THREE.DoubleSide,
    });

    const flowerSpecs = [
      { pos: new THREE.Vector3(0.0, 2.52, -0.04), base: new THREE.Vector3(0, 1.82, -0.1), hue: 0, hero: true, sc: 1.08 },
      { pos: new THREE.Vector3(-0.76, 2.18, -0.1), base: new THREE.Vector3(-0.1, 1.56, -0.12), hue: 1, hero: true, sc: 1.0 },
      { pos: new THREE.Vector3(0.76, 2.2, -0.1), base: new THREE.Vector3(0.1, 1.56, -0.12), hue: 2, hero: true, sc: 1.0 },
      { pos: new THREE.Vector3(-0.46, 2.48, -0.26), base: new THREE.Vector3(-0.08, 1.76, -0.15), hue: 3, hero: true, sc: 0.94 },
      { pos: new THREE.Vector3(0.48, 2.46, -0.24), base: new THREE.Vector3(0.08, 1.76, -0.15), hue: 0, hero: true, sc: 0.95 },
      { pos: new THREE.Vector3(-1.12, 1.74, -0.14), base: new THREE.Vector3(-0.28, 1.32, -0.16), hue: 2, hero: false, sc: 0.9 },
      { pos: new THREE.Vector3(1.14, 1.72, -0.14), base: new THREE.Vector3(0.28, 1.32, -0.16), hue: 1, hero: false, sc: 0.9 },
      { pos: new THREE.Vector3(-0.88, 1.34, -0.16), base: new THREE.Vector3(-0.34, 0.96, -0.18), hue: 3, hero: false, sc: 0.85 },
      { pos: new THREE.Vector3(0.9, 1.32, -0.16), base: new THREE.Vector3(0.34, 0.96, -0.18), hue: 0, hero: false, sc: 0.85 },
      { pos: new THREE.Vector3(-0.22, 2.08, -0.52), base: new THREE.Vector3(-0.04, 1.58, -0.22), hue: 1, hero: false, sc: 0.9 },
      { pos: new THREE.Vector3(0.26, 2.06, -0.52), base: new THREE.Vector3(0.04, 1.58, -0.22), hue: 3, hero: false, sc: 0.9 },
    ];

    flowerSpecs.forEach((spec, fIdx) => {
      const grp = new THREE.Group();
      const mid = spec.base.clone().lerp(spec.pos, 0.5);
      mid.y += 0.16;
      const fStem = new THREE.Mesh(
        makeTaperedTubeGeo(
          new THREE.CatmullRomCurve3([spec.base, mid, spec.pos]),
          14,
          7,
          (t) => THREE.MathUtils.lerp(0.042, 0.025, t)
        ),
        stemMat
      );
      fStem.castShadow = true;
      grp.add(fStem);

      const head = new THREE.Group();
      head.position.copy(spec.pos);
      head.scale.setScalar(spec.sc);
      head.rotation.x = 0.34;
      head.rotation.z = -spec.pos.x * 0.18;
      grp.add(head);

      const calyx = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), sepalMat);
      calyx.scale.set(1, 0.65, 1);
      calyx.position.y = -0.05;
      head.add(calyx);
      for (let i = 0; i < 5; i++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 5), sepalMat);
        const a = (i / 5) * Math.PI * 2;
        sp.position.set(Math.cos(a) * 0.08, -0.02, Math.sin(a) * 0.08);
        sp.rotation.z = -Math.cos(a) * 0.72;
        sp.rotation.x = Math.sin(a) * 0.72;
        head.add(sp);
      }

      const pMat = petalMats[spec.hue];
      const petals = [];
      [
        { n: 7, off: 0.0, s: 1.05, open: 1.24 },
        { n: 6, off: 0.28, s: 0.86, open: 0.96 },
        { n: 5, off: 0.55, s: 0.66, open: 0.68 },
      ].forEach((l) => {
        for (let i = 0; i < l.n; i++) {
          const piv = new THREE.Group();
          piv.rotation.y = (i / l.n) * Math.PI * 2 + l.off;
          const pm = new THREE.Mesh(petalGeo, pMat);
          pm.scale.setScalar(l.s);
          pm.rotation.x = 0.2;
          pm.castShadow = true;
          piv.add(pm);
          head.add(piv);
          petals.push({ mesh: pm, maxOpen: l.open });
        }
      });

      const ctr = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), centerMat);
      ctr.scale.set(1, 0.58, 1);
      ctr.position.y = 0.04;
      head.add(ctr);

      for (let i = 0; i < 8; i++) {
        const sa = (i / 8) * Math.PI * 2;
        const sg = new THREE.Group();
        sg.rotation.y = sa;
        const fil = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 5), filamentMat);
        fil.position.set(0.06, 0.09, 0);
        fil.rotation.z = -0.35;
        sg.add(fil);
        const anth = new THREE.Mesh(new THREE.SphereGeometry(0.02, 7, 6), antherMat);
        anth.position.set(0.088, 0.155, 0);
        sg.add(anth);
        head.add(sg);
      }

      addGrowthItem(grp, 5, 1.0, plantRoot);
      flowerHeads.push({
        head,
        petals,
        open: 0,
        hero: spec.hero,
        baseRotX: 0.34,
        baseRotZ: -spec.pos.x * 0.18,
        phase: fIdx * 0.85,
      });
    });

    // 4 cute accent buds
    const budPositions = [
      [-1.18, 1.48, -0.22],
      [1.2, 1.45, -0.22],
      [-0.58, 1.98, -0.34],
      [0.62, 1.95, -0.34],
    ];
    budPositions.forEach(([x, y, z], i) => {
      const bud = new THREE.Group();
      bud.position.set(x, y, z);
      bud.rotation.set(0.2, 0, -x * 0.3);
      const bc = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), sepalMat);
      bc.scale.set(0.85, 1.35, 0.85);
      bud.add(bc);
      const bt = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 10, 10),
        petalMats[i % petalMats.length]
      );
      bt.scale.set(0.82, 1.25, 0.82);
      bt.position.y = 0.06;
      bud.add(bt);
      addGrowthItem(bud, 5, 1.0, plantRoot);
    });

    // 5 distinct realistic 3D butterflies
    const butterflies = [];
    const bWingGeo = new THREE.PlaneGeometry(0.55, 0.55);
    bWingGeo.translate(0.275, 0, 0);
    const antMat = new THREE.MeshStandardMaterial({ color: "#1c1917", roughness: 0.6 });
    const spawnButterfly = (idx) => {
      const g = new THREE.Group();
      const tex = sharedTex.wingTexs[idx % sharedTex.wingTexs.length];
      const wm = new THREE.MeshStandardMaterial({
        map: tex,
        alphaTest: 0.35,
        side: THREE.DoubleSide,
        roughness: 0.36,
      });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.014, 0.32, 8), antMat);
      body.rotation.x = Math.PI / 2;
      g.add(body);

      [-1, 1].forEach((side) => {
        const ac = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.01, 0.01, 0.14),
          new THREE.Vector3(side * 0.045, 0.045, 0.21),
          new THREE.Vector3(side * 0.07, 0.075, 0.26),
        ]);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(ac, 6, 0.005, 4, false), antMat));
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), antMat);
        tip.position.set(side * 0.07, 0.075, 0.26);
        g.add(tip);
      });

      const lw = new THREE.Group();
      const lwm = new THREE.Mesh(bWingGeo, wm);
      lwm.rotation.x = -Math.PI / 2;
      lwm.scale.x = -1;
      lw.add(lwm);
      g.add(lw);

      const rw = new THREE.Group();
      const rwm = new THREE.Mesh(bWingGeo, wm);
      rwm.rotation.x = -Math.PI / 2;
      rw.add(rwm);
      g.add(rw);

      g.scale.setScalar(0.78);
      g.position.set(idx % 2 === 0 ? -4.2 : 4.2, 4.4, -1.5);
      scene.add(g);

      butterflies.push({
        g,
        lw,
        rw,
        targetFlower: flowerHeads[idx % flowerHeads.length],
        state: "flying",
        timer: 2.2 + idx * 0.6,
        angle: idx * 1.25,
        flap: Math.random() * Math.PI * 2,
      });
    };

    const syncButterfliesToStage = (st) => {
      const targetCount = st >= 7 ? 5 : st === 6 ? 2 : 0;
      while (butterflies.length < targetCount) {
        spawnButterfly(butterflies.length);
      }
      while (butterflies.length > targetCount) {
        const b = butterflies.pop();
        scene.remove(b.g);
      }
    };

    // Runtime animation state
    const animState = {
      currentStage: propsRef.current.stage,
      partyIdx: 0,
      coolingDown: false,
      wateringTimer: 0,
      wetSoilTimer: 0,
      bounceVel: 0,
      bouncePos: 0,
      waveTimer: 0,
      growthWaveTime: -1,
      gaspTimer: 0,
      squintTimer: 0,
      cheekGlow: 0.38,
      blinkTimer: 2.4,
      blinking: false,
      blinkProg: 0,
      currentLine: getStageLine(propsRef.current.stage, propsRef.current.language),
    };

    // Pre-snap plant neatly to its current progress stage on mount
    const snapToStage = (st) => {
      const targetStemY = Math.max(0.05, Math.min(1, (st - 1) / 4.2));
      mainStem.scale.y = targetStemY;
      const targetRootS = THREE.MathUtils.lerp(0.32, 1.05, Math.min(1, (st - 1) / 4));
      rootsGroup.scale.setScalar(targetRootS);
      facePod.position.y = THREE.MathUtils.lerp(0.36, 1.08, Math.min(1, (st - 1) / 5));
      const headColor = st === 1 ? new THREE.Color("#7a4e2b") : new THREE.Color("#5fb242");
      headSphere.material.color.copy(headColor);
      eyes.forEach((e) => e.lid.material.color.copy(headColor));
      growthItems.forEach((it) => {
        const active = st >= it.minStage;
        it.curScale = active ? it.targetScale : 0.001;
        it.obj.visible = active;
        it.obj.scale.setScalar(it.curScale);
      });
      flowerHeads.forEach((f) => {
        const openVal = (st === 6 && f.hero) || st >= 7 ? 1 : 0;
        f.open = openVal;
        f.petals.forEach((p) => {
          p.mesh.rotation.x = THREE.MathUtils.lerp(0.2, p.maxOpen, openVal);
        });
      });
      camera.position.x = 0;
      camera.position.y = THREE.MathUtils.lerp(1.75, 2.35, (st - 1) / 6);
      camera.position.z = THREE.MathUtils.lerp(4.9, 6.75, (st - 1) / 6);
      lookTarget.y = THREE.MathUtils.lerp(0.75, 1.48, (st - 1) / 6);
      camera.lookAt(lookTarget);
      syncButterfliesToStage(st);
    };

    const celebrateStageGrowth = (newStage, speak = true) => {
      animState.wateringTimer = 1.2;
      animState.wetSoilTimer = 3.2;
      animState.bounceVel = 5.2;
      animState.waveTimer = 1.35;
      animState.growthWaveTime = 0;
      animState.gaspTimer = 0.65;
      animState.cheekGlow = 1.0;

      audio.playWaterSound();
      audio.playGrowthChime(newStage);
      syncButterfliesToStage(newStage);

      const line = getStageLine(newStage, propsRef.current.language);
      animState.currentLine = line;
      if (speak && !propsRef.current.disableSpeech) audio.speak(line, newStage);

      if (newStage === 6) {
        audio.playBloomArpeggio();
        animState.squintTimer = 2.6;
        burstSparkles(new THREE.Vector3(0, 2.35, 0.2), 30);
      } else if (newStage >= 7) {
        audio.playBloomArpeggio();
        audio.playSparkleCascade();
        animState.squintTimer = 3.4;
        burstSparkles(new THREE.Vector3(0, 2.55, 0.2), 48);
      } else {
        burstSparkles(new THREE.Vector3(0, 0.8 + newStage * 0.25, 0.25), 18);
      }
    };

    // Trigger growth or cheer animation cleanly on mount
    let growTimer = null;
    const playWaterCheer = (targetStage) => {
      animState.wateringTimer = 1.2;
      animState.wetSoilTimer = 3.2;
      animState.bounceVel = 5.2;
      animState.waveTimer = 1.35;
      animState.growthWaveTime = 0;
      animState.gaspTimer = 0.65;
      animState.cheekGlow = 1.0;
      animState.squintTimer = targetStage >= 6 ? 2.6 : 1.4;
      audio.playWaterSound();
      if (targetStage >= 7) {
        audio.playSparkleCascade();
        burstSparkles(new THREE.Vector3(0, 2.45, 0.25), 44);
        butterflies.forEach((b) => {
          b.state = "flying";
          b.timer = 2.2 + Math.random();
        });
      } else {
        audio.playGrowthChime(targetStage);
        burstSparkles(new THREE.Vector3(0, 0.8 + targetStage * 0.25, 0.25), 22);
      }
    };

    const triggerInitialCelebration = () => {
      if (growTimer) clearTimeout(growTimer);
      const targetStage = propsRef.current.stage;
      const startSt =
        propsRef.current.startFromStage !== undefined &&
        propsRef.current.startFromStage < targetStage
          ? propsRef.current.startFromStage
          : propsRef.current.shouldCelebrateGrowth && targetStage > 1
          ? Math.max(1, targetStage - 1)
          : null;

      if (startSt !== null) {
        animState.currentStage = startSt;
        snapToStage(startSt);
        growTimer = setTimeout(() => {
          if (!audio.disposed) {
            animState.currentStage = propsRef.current.stage;
            celebrateStageGrowth(propsRef.current.stage, true);
            propsRef.current.onCelebrated?.(propsRef.current.stage);
          }
        }, 60);
      } else if (propsRef.current.autoCelebrate) {
        snapToStage(targetStage);
        animState.currentLine = getStageLine(targetStage, propsRef.current.language);
        growTimer = setTimeout(() => {
          if (!audio.disposed) {
            playWaterCheer(propsRef.current.stage);
            propsRef.current.onCelebrated?.(propsRef.current.stage);
          }
        }, 60);
      } else {
        snapToStage(targetStage);
        animState.currentLine = getStageLine(targetStage, propsRef.current.language);
      }
    };

    if (!propsRef.current.paused) {
      triggerInitialCelebration();
    } else {
      const preStage =
        propsRef.current.startFromStage !== undefined
          ? propsRef.current.startFromStage
          : propsRef.current.stage;
      animState.currentStage = preStage;
      snapToStage(preStage);
      animState.currentLine = getStageLine(preStage, propsRef.current.language);
    }

    // Cursor tracking relative to container
    const cursorNDC = new THREE.Vector2(0, 0);
    const onPointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      cursorNDC.x = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      cursorNDC.y = THREE.MathUtils.clamp(-((e.clientY - rect.top) / rect.height) * 2 + 1, -1, 1);
    };
    window.addEventListener("pointermove", onPointerMove);

    const onCanvasTap = () => {
      animState.bounceVel = Math.max(animState.bounceVel, 3.8);
      animState.waveTimer = 0.8;
      animState.growthWaveTime = 0;
      animState.cheekGlow = 0.85;
      audio.playGrowthChime(Math.min(animState.currentStage + 1, 7));
      if (animState.currentStage >= 7) {
        burstSparkles(new THREE.Vector3(0, 2.3, 0.2), 18);
      }
    };
    renderer.domElement.addEventListener("pointerup", onCanvasTap);

    // Scratch vectors/colors allocated ONCE outside the animation loop (zero per-frame GC)
    const wetSoilCol = new THREE.Color("#6b5546");
    const drySoilCol = new THREE.Color("#b8a596");
    const seedBrownCol = new THREE.Color("#7a4e2b");
    const sproutGreenCol = new THREE.Color("#5fb242");
    const canPourPos = new THREE.Vector3(1.45, 2.7, 0.35);
    const canExitPos = new THREE.Vector3(3.8, 3.3, 0.4);
    const tmpMouthScale = new THREE.Vector3(0.01, 0.01, 1);
    const tmpFwPos = new THREE.Vector3();
    const tmpDest = new THREE.Vector3();

    // Pause-aware 60fps animation loop (pre-warms 1 frame on mount, then 0% CPU while paused)
    let rafId = 0;
    let isLoopRunning = false;
    const clock = new THREE.Clock();

    const startLoop = () => {
      if (isLoopRunning) return;
      isLoopRunning = true;
      clock.getDelta();
      rafId = requestAnimationFrame(animate);
    };

    const stopLoop = () => {
      isLoopRunning = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    // Pre-compile WebGL shaders & render one initial warm-up frame right away
    renderer.compile(scene, camera);
    renderer.render(scene, camera);

    // Imperative controller for React buttons, preloading pause/resume & stage updates
    controllerRef.current = {
      setStage: (nextStage) => {
        if (propsRef.current.paused) {
          animState.currentStage = nextStage;
          snapToStage(nextStage);
          renderer.render(scene, camera);
          return;
        }
        const prev = animState.currentStage;
        animState.currentStage = nextStage;
        if (nextStage > prev) {
          if (growTimer) {
            clearTimeout(growTimer);
            growTimer = null;
          }
          celebrateStageGrowth(nextStage, true);
          propsRef.current.onCelebrated?.(nextStage);
        } else if (nextStage < prev) {
          syncButterfliesToStage(nextStage);
          animState.currentLine = getStageLine(nextStage, propsRef.current.language);
        }
      },
      setPaused: (nextPaused) => {
        if (nextPaused) {
          if (growTimer) {
            clearTimeout(growTimer);
            growTimer = null;
          }
          stopLoop();
        } else {
          const w = Math.max(1, container.clientWidth);
          const h = Math.max(1, container.clientHeight);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
          startLoop();
          triggerInitialCelebration();
        }
      },
      replayCelebration: () => {
        playWaterCheer(animState.currentStage);
      },
      replayLine: () => {
        audio.speak(animState.currentLine, animState.currentStage);
      },
    };

    // Responsive container resize
    const resizeObserver = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height);
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    const animate = () => {
      if (!isLoopRunning) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const st = animState.currentStage;
      const calm = Boolean(propsRef.current.reducedMotion);

      // Vertical-only camera framing (strictly front-facing)
      const camY = THREE.MathUtils.lerp(1.75, 2.35, (st - 1) / 6);
      const camZ = THREE.MathUtils.lerp(4.9, 6.75, (st - 1) / 6);
      const targetY = THREE.MathUtils.lerp(0.75, 1.48, (st - 1) / 6);
      camera.position.x = 0;
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, camY, calm ? 0.25 : dt * 2.2);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, camZ, calm ? 0.25 : dt * 2.2);
      lookTarget.y = THREE.MathUtils.lerp(lookTarget.y, targetY, calm ? 0.25 : dt * 2.2);
      camera.lookAt(lookTarget);

      if (!calm) {
        raysGroup.rotation.z = t * 0.08;
        clouds.forEach((c) => {
          c.g.position.x += c.speed * dt;
          if (c.g.position.x > 20) c.g.position.x = -20;
        });

        for (let i = 0; i < grassData.length; i++) {
          const gd = grassData[i];
          const sway = Math.sin(t * 1.9 + gd.x * 0.6 + gd.phase) * 0.1;
          dummy.position.set(gd.x, 0, gd.z);
          dummy.rotation.set(gd.baseTilt + sway, gd.rotY, sway * 0.4);
          dummy.scale.set(1, gd.hScale, 1);
          dummy.updateMatrix();
          grassInst.setMatrixAt(i, dummy.matrix);
        }
        grassInst.instanceMatrix.needsUpdate = true;

        const pp = pollenGeo.attributes.position;
        for (let i = 0; i < pollenCount; i++) {
          let py = pp.getY(i) + dt * 0.16;
          if (py > 4.6) py = 0.5;
          pp.setY(i, py);
          pp.setX(i, pp.getX(i) + Math.sin(t * 0.9 + i) * dt * 0.08);
        }
        pp.needsUpdate = true;
      }

      // Wet soil darkening
      if (animState.wetSoilTimer > 0) {
        animState.wetSoilTimer -= dt;
        soilMat.color.lerp(wetSoilCol, dt * 4);
      } else {
        soilMat.color.lerp(drySoilCol, dt * 0.6);
      }

      // Watering can pour animation
      if (animState.wateringTimer > 0) {
        animState.wateringTimer -= dt;
        wateringCan.visible = true;
        const p = 1 - Math.max(0, animState.wateringTimer / 1.2);
        if (p < 0.25) {
          wateringCan.position.lerp(canPourPos, 0.18);
          wateringCan.rotation.z = THREE.MathUtils.lerp(wateringCan.rotation.z, 0.55, 0.2);
        } else if (p < 0.72) {
          wateringCan.position.set(1.45, 2.7 + Math.sin(t * 14) * 0.03, 0.35);
          wateringCan.rotation.z = 0.6;
          if (Math.random() < 0.85) {
            const d = drops.find((v) => !v.active);
            if (d) {
              d.active = true;
              d.life = 0;
              d.mesh.visible = true;
              d.mesh.position.set(0.85, 2.52, 0.35);
              d.vel.set(-1.6 + (Math.random() - 0.5) * 0.45, -0.4, (Math.random() - 0.5) * 0.3);
            }
          }
        } else {
          wateringCan.position.lerp(canExitPos, dt * 3.5);
          wateringCan.rotation.z = THREE.MathUtils.lerp(wateringCan.rotation.z, 0, dt * 4);
        }
      } else {
        wateringCan.visible = false;
      }

      // Droplets & ripples
      drops.forEach((d) => {
        if (!d.active) return;
        d.life += dt;
        d.vel.y -= 9.8 * dt;
        d.mesh.position.addScaledVector(d.vel, dt);
        if (d.mesh.position.y <= 0.22) {
          spawnRipple(d.mesh.position.x, d.mesh.position.z);
          d.active = false;
          d.mesh.visible = false;
        }
      });
      ripples.forEach((r) => {
        if (!r.active) return;
        r.age += dt;
        r.mesh.scale.setScalar(0.5 + r.age * 3.2);
        r.mesh.material.opacity = Math.max(0, 0.72 - r.age * 1.1);
        if (r.age > 0.65) {
          r.active = false;
          r.mesh.visible = false;
        }
      });

      // Sparkles
      confetti.forEach((c) => {
        if (!c.active) return;
        c.life += dt;
        c.vel.y -= 3.6 * dt;
        c.mesh.position.addScaledVector(c.vel, dt);
        c.mesh.rotation.x += dt * 4.5;
        c.mesh.rotation.y += dt * 3.8;
        const fade = Math.max(0, 1 - c.life / c.maxLife);
        c.mesh.scale.setScalar(fade);
        c.mesh.material.opacity = fade;
        if (c.life >= c.maxLife) {
          c.active = false;
          c.mesh.visible = false;
        }
      });

      // Spring bounce & gentle sway
      const springK = 140;
      const damping = 8.5;
      const accel = -springK * animState.bouncePos - damping * animState.bounceVel;
      animState.bounceVel += accel * dt;
      animState.bouncePos += animState.bounceVel * dt;
      const squashY = calm ? 1 : THREE.MathUtils.clamp(1 + animState.bouncePos * 0.14, 0.82, 1.24);
      const squashXZ = 1 / Math.sqrt(squashY);
      plantRoot.scale.set(squashXZ, squashY, squashXZ);
      if (!calm) {
        plantRoot.rotation.z = Math.sin(t * 1.35) * 0.025;
        plantRoot.rotation.x = Math.cos(t * 0.95) * 0.012;
      } else {
        plantRoot.rotation.set(0, 0, 0);
      }

      // Smooth stem rise, root spread & seed-to-green transition
      const targetStemY = Math.max(0.05, Math.min(1, (st - 1) / 4.2));
      mainStem.scale.y = THREE.MathUtils.lerp(mainStem.scale.y, targetStemY, calm ? 0.3 : dt * 3.8);
      const targetRootS = THREE.MathUtils.lerp(0.32, 1.05, Math.min(1, (st - 1) / 4));
      rootsGroup.scale.setScalar(
        THREE.MathUtils.lerp(rootsGroup.scale.x, targetRootS, calm ? 0.3 : dt * 3.2)
      );
      const targetFaceY = THREE.MathUtils.lerp(0.36, 1.08, Math.min(1, (st - 1) / 5));
      facePod.position.y = THREE.MathUtils.lerp(facePod.position.y, targetFaceY, calm ? 0.3 : dt * 3.2);
      headSphere.material.color.lerp(st === 1 ? seedBrownCol : sproutGreenCol, calm ? 0.3 : dt * 3.5);
      eyes.forEach((e) => e.lid.material.color.copy(headSphere.material.color));

      // Leaf arms & foliage wind wave
      if (animState.waveTimer > 0) animState.waveTimer -= dt;
      sideLeafArms.forEach((a) => {
        const w = calm
          ? 0
          : animState.waveTimer > 0
          ? Math.sin(t * 16) * 0.38 * Math.min(1, animState.waveTimer)
          : Math.sin(t * 2.2) * 0.05;
        a.pivot.rotation.z = a.side * w;
      });

      if (animState.growthWaveTime >= 0) {
        animState.growthWaveTime += dt;
        if (animState.growthWaveTime > 1.6) animState.growthWaveTime = -1;
      }
      for (let i = 0; i < animatedLeaves.length; i++) {
        const lf = animatedLeaves[i];
        const windX = calm ? 0 : Math.sin(t * 2.0 + lf.phase) * lf.amp;
        const windZ = calm ? 0 : Math.cos(t * 1.6 + lf.phase * 1.3) * lf.amp * 0.65;
        let waveBounce = 0;
        if (!calm && animState.growthWaveTime >= 0) {
          const dist = animState.growthWaveTime - lf.heightNorm * 0.55;
          if (dist > 0 && dist < 0.75) {
            waveBounce = -Math.sin((dist / 0.75) * Math.PI * 2) * 0.24 * (1 - dist / 0.75);
          }
        }
        lf.pivot.rotation.x = lf.baseX + windX + waveBounce;
        lf.pivot.rotation.z = lf.baseZ + windZ;
      }

      // Growth items scale easing
      growthItems.forEach((it) => {
        const target = st >= it.minStage ? it.targetScale : 0.001;
        it.curScale = THREE.MathUtils.lerp(it.curScale, target, calm ? 0.3 : dt * 4.2);
        if (it.curScale > 0.01) {
          it.obj.visible = true;
          it.obj.scale.setScalar(it.curScale);
        } else {
          it.obj.visible = false;
        }
      });

      // Flower petal unfurling
      flowerHeads.forEach((f) => {
        const shouldOpen = (st === 6 && f.hero) || st >= 7 ? 1 : 0;
        f.open = THREE.MathUtils.lerp(f.open, shouldOpen, calm ? 0.3 : dt * 2.8);
        f.petals.forEach((p) => {
          p.mesh.rotation.x = THREE.MathUtils.lerp(0.2, p.maxOpen, f.open);
        });
        f.head.rotation.x = f.baseRotX + (calm ? 0 : Math.sin(t * 1.8 + f.phase) * 0.045);
        f.head.rotation.z = f.baseRotZ + (calm ? 0 : Math.cos(t * 1.4 + f.phase) * 0.04);
      });

      // Expressive face animation
      const isSpeakingNow = audio.isSpeaking && performance.now() < audio.speechEndTime;
      animState.blinkTimer -= dt;
      if (!calm && animState.blinkTimer <= 0 && !animState.blinking) {
        animState.blinking = true;
        animState.blinkProg = 0;
        animState.blinkTimer = 2.6 + Math.random() * 2.6;
      }
      let lidAngle = -Math.PI * 0.55;
      if (animState.blinking) {
        animState.blinkProg += dt * 7.5;
        if (animState.blinkProg >= Math.PI) animState.blinking = false;
        else lidAngle = THREE.MathUtils.lerp(-Math.PI * 0.55, 0.1, Math.sin(animState.blinkProg));
      }

      if (animState.squintTimer > 0) animState.squintTimer -= dt;
      const showSquint = animState.squintTimer > 0;

      let lookX = cursorNDC.x * 0.024;
      let lookY = cursorNDC.y * 0.02;
      if (animState.wateringTimer > 0.25) {
        lookX = 0.032;
        lookY = 0.035;
      } else if (butterflies.length > 0 && st >= 6 && !calm) {
        lookX = Math.sin(t * 1.4) * 0.03;
        lookY = 0.022 + Math.cos(t * 1.1) * 0.015;
      }

      eyes.forEach((e) => {
        e.pupilPivot.position.x = THREE.MathUtils.lerp(e.pupilPivot.position.x, lookX, dt * 8);
        e.pupilPivot.position.y = THREE.MathUtils.lerp(e.pupilPivot.position.y, lookY, dt * 8);
        e.lid.rotation.x = lidAngle;
        e.squint.visible = showSquint;
        e.pupilPivot.visible = !showSquint;
        e.lid.visible = !showSquint;
        e.brow.position.y = 0.135 + (animState.wateringTimer > 0 || showSquint ? 0.025 : 0);
      });

      animState.cheekGlow = Math.max(0.38, animState.cheekGlow - dt * 0.5);
      cheeks.forEach((c) => {
        c.material.opacity = animState.cheekGlow;
      });

      if (animState.gaspTimer > 0) animState.gaspTimer -= dt;
      let openScale = 0.01;
      if (animState.gaspTimer > 0) openScale = 0.95;
      else if (isSpeakingNow) openScale = 0.35 + Math.abs(Math.sin(t * 16)) * 0.6;
      tmpMouthScale.set(openScale, openScale, 1);
      openMouth.scale.lerp(tmpMouthScale, dt * 16);
      smileMesh.visible = openScale < 0.28;

      // Butterflies
      butterflies.forEach((b) => {
        if (!b.targetFlower) return;
        if (calm) {
          b.targetFlower.head.getWorldPosition(tmpFwPos);
          tmpFwPos.y += 0.2;
          b.g.position.copy(tmpFwPos);
          b.lw.rotation.z = 0.6;
          b.rw.rotation.z = -0.6;
          return;
        }
        b.timer -= dt;
        b.targetFlower.head.getWorldPosition(tmpFwPos);
        tmpFwPos.y += 0.2;

        if (b.state === "flying") {
          b.angle += dt * 1.25;
          tmpDest.set(
            Math.cos(b.angle) * 1.75,
            2.9 + Math.sin(b.angle * 2) * 0.48,
            Math.sin(b.angle) * 1.2 - 0.05
          );
          b.g.position.lerp(tmpDest, dt * 2.4);
          b.g.lookAt(
            tmpDest.x - Math.sin(b.angle),
            tmpDest.y + Math.cos(b.angle * 2) * 0.25,
            tmpDest.z + Math.cos(b.angle)
          );
          b.flap += dt * 22;
          const fl = Math.sin(b.flap) * 0.95;
          b.lw.rotation.z = fl;
          b.rw.rotation.z = -fl;
          if (b.timer <= 0) {
            b.state = "resting";
            b.timer = 2.8 + Math.random() * 1.5;
          }
        } else {
          b.g.position.lerp(tmpFwPos, dt * 2.8);
          b.flap += dt * 2.6;
          const fl = 0.28 + (Math.sin(b.flap) * 0.5 + 0.5) * 0.85;
          b.lw.rotation.z = fl;
          b.rw.rotation.z = -fl;
          if (b.timer <= 0) {
            b.state = "flying";
            b.timer = 2.6 + Math.random() * 1.5;
            b.targetFlower = flowerHeads[Math.floor(Math.random() * flowerHeads.length)];
          }
        }
      });

      renderer.render(scene, camera);
    };

    if (!propsRef.current.paused) {
      startLoop();
    }

    return () => {
      if (growTimer) clearTimeout(growTimer);
      stopLoop();
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onCanvasTap);
      controllerRef.current = null;
      audio.dispose();
      audioRef.current = null;

      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      // Keep shared procedural textures cached across mounts for instant load!
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Mount WebGL scene once; stage/prop changes flow through controllerRef & propsRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    controllerRef.current?.setPaused(Boolean(paused));
  }, [paused]);

  useEffect(() => {
    controllerRef.current?.setStage(safeStage);
  }, [safeStage]);

  useEffect(() => {
    if (celebrateTrigger && celebrateTrigger !== initialCelebrateTriggerRef.current) {
      controllerRef.current?.replayCelebration();
    }
  }, [celebrateTrigger]);

  if (webglFailed) {
    return (
      <div
        className={`relative w-full h-full bg-gradient-to-b from-[#D6F1FF] via-[#EEF8FF] to-[#E2F5DC] flex flex-col items-center justify-center p-6 text-center gap-3 ${className}`}
      >
        <div className="w-16 h-16 rounded-full bg-white border border-[#CFE2F4] flex items-center justify-center text-[#16A34A] shadow-sm">
          <Sprout className="w-8 h-8" />
        </div>
        <p className="font-black text-[1.1em] text-[#1E293B]">
          {PLANT_STAGE_NAMES[safeStage]}
        </p>
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#87CEFA] select-none ${className}`}>
      {/* Interactive 3D Canvas */}
      <div
        ref={containerRef}
        className="w-full h-full cursor-pointer"
        aria-label="Interactive 3D Plant Friend in Sunny Meadow"
      />

      {/* Top-Right Utility Controls (Sound + Replay Cheer) */}
      {showControls && (
        <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            title={soundOn ? "Mute Audio" : "Unmute Audio"}
            aria-label={soundOn ? "Mute Audio" : "Unmute Audio"}
            className={`w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-sm border-2 border-white shadow-md transition-transform hover:scale-105 active:scale-95 cursor-pointer ${
              soundOn ? "bg-white/90 text-[#1E293B]" : "bg-[#F1F5F9]/90 text-[#94A3B8]"
            }`}
          >
            {soundOn ? <Volume2 className="w-[18px] h-[18px]" /> : <VolumeX className="w-[18px] h-[18px]" />}
          </button>
          <button
            type="button"
            onClick={() => controllerRef.current?.replayLine()}
            title="Replay Cheer"
            aria-label="Replay Cheer"
            className="w-10 h-10 rounded-full flex items-center justify-center bg-white/90 backdrop-blur-sm border-2 border-white text-[#1E293B] shadow-md transition-transform hover:scale-105 active:scale-95 cursor-pointer"
          >
            <MessageCircle className="w-[18px] h-[18px]" />
          </button>
        </div>
      )}
    </div>
  );
}
