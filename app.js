import { pipeline, RawImage } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

// ---- Config ----
const MODEL_ID = 'onnx-community/SMOGY-Ai-images-detector-ONNX';
const AI_LABEL = 'artificial'; // label that means "AI generated" for this model
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
const MAX_VIDEO_SEC = 180;
const FRAME_PCTS = [0.25, 0.5, 0.75];
const IMG_MAX_SIDE = 1024;

// ---- DOM ----
const $ = (id) => document.getElementById(id);
const dropzone = $('dropzone'), fileInput = $('fileInput');
const preview = $('preview'), mediaHolder = $('mediaHolder');
const analyzeBtn = $('analyzeBtn'), resetBtn = $('resetBtn');
const loadstate = $('loadstate'), loadbar = $('loadbar'), loadtext = $('loadtext');
const result = $('result'), chip = $('chip'), scorebig = $('scorebig'), scorefill = $('scorefill');
const framesummary = $('framesummary'), framesDiv = $('frames'), modelnote = $('modelnote');
const errBox = $('err');

let currentFile = null;
let currentKind = null; // 'image' | 'video'
let classifierPromise = null;

// ---- Model loading (once, cached in browser after first visit) ----
function progressCb(p) {
  if (p.status === 'progress' && p.total) {
    const pct = Math.round((p.loaded / p.total) * 100);
    loadbar.style.width = pct + '%';
    const mb = (p.total / 1024 / 1024).toFixed(0);
    loadtext.textContent = `Kan telechargi l model… ${pct}% (${mb} MB, ghir mrra llowla)`;
  } else if (p.status === 'done') {
    loadtext.textContent = 'Model t7ell. Kan t7ell l analyse…';
  }
}

async function getClassifier() {
  if (!classifierPromise) {
    classifierPromise = (async () => {
      // Probe WebGPU availability first: attempting it in an environment
      // without a GPU adapter can poison the backend init, so we only try when real.
      let device = 'wasm';
      try {
        if (navigator.gpu && await navigator.gpu.requestAdapter()) device = 'webgpu';
      } catch (e) { device = 'wasm'; }
      return await pipeline('image-classification', MODEL_ID, { dtype: 'q4', device, progress_callback: progressCb });
    })();
    classifierPromise.catch(() => { classifierPromise = null; });
  }
  return classifierPromise;
}

// ---- Helpers ----
function showError(msg) {
  errBox.textContent = msg;
  errBox.classList.remove('hidden');
}
function clearError() { errBox.classList.add('hidden'); }

function verdictFor(score) {
  if (score >= 0.9) return { label: 'Ghaliban AI 🤖', cls: 'ai' };
  if (score >= 0.6) return { label: 'Momken AI', cls: 'leanai' };
  if (score > 0.4) return { label: 'Machi more2d ⚖️', cls: 'unsure' };
  if (score > 0.1) return { label: 'Momken 7a9i9i', cls: 'leanreal' };
  return { label: 'Ghaliban 7a9i9i ✅', cls: 'real' };
}

const CHIP_COLORS = { ai: '#e5484d', leanai: '#f0703f', unsure: '#f5a524', leanreal: '#7bc47f', real: '#30a46c' };

function imageToCanvas(img) {
  const scale = Math.min(1, IMG_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * scale);
  c.height = Math.round(img.naturalHeight * scale);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}

async function canvasToRawImage(canvas) {
  if (typeof RawImage.fromCanvas === 'function') {
    try { return RawImage.fromCanvas(canvas); } catch (e) { /* fallback below */ }
  }
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
  return RawImage.read(blob);
}

async function aiScoreOf(canvas) {
  const clf = await getClassifier();
  const image = await canvasToRawImage(canvas);
  const out = await clf(image);
  const aiRow = out.find((o) => o.label.toLowerCase() === AI_LABEL);
  return aiRow ? aiRow.score : 1 - out[0].score;
}

function waitEvent(el, name) {
  return new Promise((res, rej) => {
    el.addEventListener(name, res, { once: true });
    el.addEventListener('error', () => rej(new Error('media error')), { once: true });
  });
}

// ---- File intake ----
function acceptFile(file) {
  clearError();
  result.classList.add('hidden');
  framesDiv.innerHTML = '';
  framesummary.textContent = '';
  if (!file) return;
  const isImage = /^image\/(jpeg|png|webp)$/.test(file.type);
  const isVideo = /^video\//.test(file.type);
  if (!isImage && !isVideo) {
    showError('Had format ma modelouch. Sift JPG, PNG, WEBP wla MP4/WEBM.');
    return;
  }
  if (isImage && file.size > MAX_IMAGE_BYTES) { showError('Soura kbira bzaf (ktar men 20MB).'); return; }
  if (isVideo && file.size > MAX_VIDEO_BYTES) { showError('Video kbir bzaf (ktar men 200MB).'); return; }
  currentFile = file;
  currentKind = isImage ? 'image' : 'video';
  mediaHolder.innerHTML = '';
  const url = URL.createObjectURL(file);
  if (isImage) {
    const img = new Image();
    img.src = url;
    mediaHolder.appendChild(img);
  } else {
    const v = document.createElement('video');
    v.src = url; v.controls = true; v.muted = true; v.playsInline = true;
    mediaHolder.appendChild(v);
  }
  preview.classList.remove('hidden');
}

dropzone.addEventListener('click', () => fileInput.click());
dropzone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') fileInput.click(); });
fileInput.addEventListener('change', () => acceptFile(fileInput.files[0]));
['dragover', 'dragenter'].forEach((ev) => dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add('drag'); }));
['dragleave', 'drop'].forEach((ev) => dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.remove('drag'); }));
dropzone.addEventListener('drop', (e) => acceptFile(e.dataTransfer.files[0]));

resetBtn.addEventListener('click', () => {
  currentFile = null; currentKind = null;
  fileInput.value = '';
  preview.classList.add('hidden');
  result.classList.add('hidden');
  clearError();
});

// ---- Analysis ----
function renderVerdict(score) {
  const v = verdictFor(score);
  chip.textContent = v.label;
  chip.className = 'chip ' + v.cls;
  scorebig.textContent = `AI score: ${Math.round(score * 100)}%`;
  scorefill.style.width = Math.round(score * 100) + '%';
  scorefill.style.background = CHIP_COLORS[v.cls];
  modelnote.textContent = `Model: ${MODEL_ID} (transformers.js, 100% local) · resultat = estimation probabiliste.`;
  result.classList.remove('hidden');
  result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function analyzeImage() {
  const img = mediaHolder.querySelector('img');
  await img.decode();
  const score = await aiScoreOf(imageToCanvas(img));
  renderVerdict(score);
}

async function analyzeVideo() {
  const video = mediaHolder.querySelector('video');
  if (video.readyState < 1) await waitEvent(video, 'loadedmetadata');
  const dur = video.duration;
  if (!isFinite(dur) || dur <= 0) throw new Error('Ma 9dertch n9ra had video.');
  if (dur > MAX_VIDEO_SEC) { showError(`Video twil bzaf (${Math.round(dur)}s, max 180s).`); return; }

  const canvas = document.createElement('canvas');
  const w = video.videoWidth, h = video.videoHeight;
  const scale = Math.min(1, IMG_MAX_SIDE / Math.max(w, h));
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');

  const frameScores = [];
  framesDiv.innerHTML = '';
  for (let i = 0; i < FRAME_PCTS.length; i++) {
    const t = Math.min(dur - 0.05, dur * FRAME_PCTS[i]);
    loadtext.textContent = `Frame ${i + 1}/3 (${Math.round(FRAME_PCTS[i] * 100)}%)…`;
    video.currentTime = t;
    await waitEvent(video, 'seeked');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const score = await aiScoreOf(canvas);
    frameScores.push(score);

    const card = document.createElement('div');
    card.className = 'frame-card';
    const thumb = new Image();
    thumb.src = canvas.toDataURL('image/jpeg', 0.7);
    const tag = document.createElement('span');
    const v = verdictFor(score);
    tag.textContent = `${Math.round(FRAME_PCTS[i] * 100)}% → ${Math.round(score * 100)}% AI`;
    tag.style.background = CHIP_COLORS[v.cls];
    if (v.cls === 'ai' || v.cls === 'leanai' || v.cls === 'real') tag.style.color = '#fff';
    card.appendChild(thumb);
    card.appendChild(tag);
    framesDiv.appendChild(card);
  }
  const mean = frameScores.reduce((a, b) => a + b, 0) / frameScores.length;
  framesummary.textContent = `3 frames mt7ellin (${FRAME_PCTS.map((p) => Math.round(p * 100) + '%').join(', ')}) — moyenne: ${Math.round(mean * 100)}% AI`;
  renderVerdict(mean);
}

analyzeBtn.addEventListener('click', async () => {
  if (!currentFile) return;
  clearError();
  analyzeBtn.disabled = true;
  loadstate.classList.remove('hidden');
  loadtext.textContent = 'Kan t7ell l model…';
  try {
    if (currentKind === 'image') await analyzeImage();
    else await analyzeVideo();
  } catch (e) {
    console.error(e);
    showError('Wa9e3 mochkil: ' + (e && e.message ? e.message : e) + ' — jreb tani wla b fichier akhor.');
  } finally {
    analyzeBtn.disabled = false;
    loadstate.classList.add('hidden');
    loadbar.style.width = '0%';
  }
});
