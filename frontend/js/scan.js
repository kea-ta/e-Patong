// ── e-Patong Scan Logic ────────────────────────────────────────

// E-waste categories with metadata
const EWASTE_DATA = {
  'Mobile Phone':    { key:'mobile_phone',  icon:'📱', scrapMin:50,  scrapMax:200, points:50,  hazardous:['Lead','Mercury','Cadmium'],      disposal:'Remove battery before drop-off. Wipe personal data first.', usabilityNote:'Check screen, battery health, and charging port.' },
  'Laptop':          { key:'laptop',        icon:'💻', scrapMin:200, scrapMax:800, points:150, hazardous:['Lead','Cadmium','Chromium'],      disposal:'Backup and wipe HDD. Drop at authorized e-waste facility.', usabilityNote:'Check screen, keyboard, battery, and boot capability.' },
  'Tablet':          { key:'tablet',        icon:'📱', scrapMin:100, scrapMax:400, points:80,  hazardous:['Lithium','Lead'],                 disposal:'Remove SIM and memory card. Factory reset before drop-off.', usabilityNote:'Check screen, battery life, and charging port.' },
  'Battery':         { key:'battery',       icon:'🔋', scrapMin:15,  scrapMax:50,  points:30,  hazardous:['Lithium','Lead','Acid'],           disposal:'Never puncture or throw in trash. Drop at battery collection point.', usabilityNote:'Check for swelling, leakage, or corrosion.' },
  'Charger/Adapter': { key:'charger',       icon:'🔌', scrapMin:10,  scrapMax:40,  points:20,  hazardous:['Lead','PVC'],                     disposal:'Bundle cables neatly. Drop at any e-waste bin or electronics store.', usabilityNote:'Inspect for frayed cables, bent pins, or burn marks.' },
  'Circuit Board':   { key:'pcb',           icon:'🖥️', scrapMin:100, scrapMax:400, points:100, hazardous:['Lead','Arsenic','Beryllium'],     disposal:'Place in anti-static bag. Handle with gloves to avoid skin contact.', usabilityNote:'Check for burned components, corrosion, or physical damage.' },
  'Monitor/Display': { key:'monitor',       icon:'🖥️', scrapMin:150, scrapMax:500, points:120, hazardous:['Lead','Mercury','Cadmium'],      disposal:'Do not crack or break. CRTs contain toxic lead — handle carefully.', usabilityNote:'Check screen for dead pixels, burn-in, or cracks.' },
  'Keyboard':        { key:'keyboard',      icon:'⌨️', scrapMin:20,  scrapMax:80,  points:25,  hazardous:['PVC','BFRs'],                     disposal:'Can be disassembled for plastic and metal recovery.', usabilityNote:'Check keys for sticking, missing caps, or connectivity issues.' },
  'Mouse':           { key:'mouse',         icon:'🖱️', scrapMin:10,  scrapMax:40,  points:15,  hazardous:['PVC','BFRs'],                     disposal:'Remove batteries if any. Drop at e-waste collection points.', usabilityNote:'Check buttons, scroll wheel, and connectivity.' },
  'Television':      { key:'television',    icon:'📺', scrapMin:200, scrapMax:600, points:130, hazardous:['Lead','Mercury','Cadmium'],       disposal:'TVs are bulky — contact your LGU for scheduled e-waste collection days.', usabilityNote:'Check screen, remote, and AV ports for functionality.' },
};

// ─────────────────────────────────────────────────────────────
let tmModel      = null;  // Teachable Machine model
let stream       = null;  // Camera stream
let cameraMode   = false;
let currentImage = null;  // Current image element for inference
let modelLoaded  = false;
let demoMode     = false;

// ── Load Teachable Machine Model ──────────────────────────────
async function loadModel() {
  const statusEl = document.getElementById('model-status');
  const MODEL_URL = '../assets/model/model.json';

  try {
    // Check if model files exist
    const testRes = await fetch(MODEL_URL, { method: 'HEAD' });
    if (!testRes.ok) throw new Error('Model not found');

    if (statusEl) statusEl.textContent = 'Loading AI model...';
    tmModel = await tmImage.load(MODEL_URL, '../assets/model/metadata.json');
    modelLoaded = true;
    demoMode = false;
    if (statusEl) { statusEl.textContent = '✅ AI Model loaded'; statusEl.style.color = 'var(--accent)'; }
    console.log('✅ Teachable Machine model loaded');

  } catch (e) {
    // Fall back to demo mode
    demoMode = true;
    modelLoaded = true;
    if (statusEl) { statusEl.textContent = '⚡ Demo Mode (no model found)'; statusEl.style.color = 'var(--orange)'; }
    console.warn('⚠ Model not found — running in demo mode. Train a model at teachablemachine.withgoogle.com');
    showDemoBanner();
  }
}

function showDemoBanner() {
  const banner = document.getElementById('demo-banner');
  if (banner) banner.classList.remove('hidden');
}

// ── Analyze image brightness (condition proxy) ─────────────────
function analyzeImageBrightness(imgEl) {
  const canvas = document.createElement('canvas');
  const ctx    = canvas.getContext('2d');
  canvas.width = 50; canvas.height = 50;
  ctx.drawImage(imgEl, 0, 0, 50, 50);
  const data = ctx.getImageData(0, 0, 50, 50).data;
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    sum += (data[i] * 0.299 + data[i+1] * 0.587 + data[i+2] * 0.114);
  }
  return sum / (data.length / 4) / 255;  // 0–1
}

// ── Assess condition from confidence + brightness ──────────────
function assessCondition(confidence, brightness) {
  if (confidence >= 0.80 && brightness >= 0.35) {
    return { status: 'usable',       label: 'Still Usable',           icon: '✅', colorClass: 'usable',
      description: 'This item appears to be in good condition and may still be functional. Consider donating or reselling before disposal.' };
  } else if (confidence >= 0.55 || brightness >= 0.25) {
    return { status: 'for_parts',    label: 'For Parts Only',          icon: '⚠️', colorClass: 'for_parts',
      description: 'This item shows signs of wear or damage. It may still have recoverable components or materials useful for repair.' };
  } else {
    return { status: 'for_disposal', label: 'Recommended for Disposal', icon: '♻️', colorClass: 'for_disposal',
      description: 'This item appears heavily damaged or degraded. Please dispose of it at a proper e-waste collection facility.' };
  }
}

// ── Run model inference ────────────────────────────────────────
async function classify(imgEl) {
  const categories = Object.keys(EWASTE_DATA);

  if (demoMode) {
    // Demo: simulate a plausible result based on image brightness
    const brightness = analyzeImageBrightness(imgEl);
    const picked = categories[Math.floor(Math.random() * categories.length)];
    const confidence = 0.55 + Math.random() * 0.40;
    return { name: picked, confidence, brightness };
  }

  // Real Teachable Machine inference
  const predictions = await tmModel.predict(imgEl);
  predictions.sort((a, b) => b.probability - a.probability);
  const top = predictions[0];
  const brightness = analyzeImageBrightness(imgEl);
  return { name: top.className, confidence: top.probability, brightness };
}

// ── Render result panel ────────────────────────────────────────
function renderResult(name, confidence, brightness, savedData) {
  const data      = EWASTE_DATA[name] || EWASTE_DATA['Mobile Phone'];
  const condition = assessCondition(confidence, brightness);
  const pct       = Math.round(confidence * 100);

  const panel = document.getElementById('result-panel');
  panel.classList.remove('hidden');
  panel.innerHTML = `
    <div class="result-item-name">${data.icon} ${name}</div>
    <div class="result-confidence">Confidence: <strong>${pct}%</strong>
      <div class="progress-bar mt-1" style="width:200px">
        <div class="progress-fill" style="width:${pct}%"></div>
      </div>
    </div>

    <div class="condition-banner ${condition.colorClass}">
      <div class="condition-banner-icon">${condition.icon}</div>
      <div>
        <div class="condition-title">${condition.label}</div>
        <div class="condition-desc">${condition.description}</div>
        <div class="condition-desc mt-1"><strong>Tip:</strong> ${data.usabilityNote}</div>
      </div>
    </div>

    <div class="result-row">
      <span class="result-label">💰 Estimated Scrap Value</span>
      <span class="result-value accent">₱${data.scrapMin} – ₱${data.scrapMax}</span>
    </div>
    <div class="result-row">
      <span class="result-label">⭐ Points Earned</span>
      <span class="result-value accent" id="pts-earned">
        ${savedData ? `+${savedData.pointsEarned} pts ${savedData.isGuest ? '<small style="color:var(--gray)">(log in to earn)</small>' : ''}` : `+${data.points} pts (log in to earn)`}
      </span>
    </div>
    <div class="result-row">
      <div style="width:100%">
        <div class="result-label mb-1">⚠️ Hazardous Materials</div>
        <div>${data.hazardous.map(h => `<span class="hazard-tag">${h}</span>`).join(' ')}</div>
      </div>
    </div>
    <div class="result-row" style="display:block">
      <div class="result-label mb-1">🗑️ Proper Disposal</div>
      <p style="font-size:0.88rem;color:var(--gray)">${data.disposal}</p>
      <div class="tsd-links mt-1">
        <a href="https://www.denr.gov.ph" target="_blank">🔗 DENR Website</a>
        <a href="https://emb.gov.ph/hazardouswaste/" target="_blank">🔗 EMB Hazardous Waste</a>
      </div>
    </div>

    <div class="mt-3" id="save-area">
      ${!savedData
        ? `<button class="btn btn-primary btn-full" id="save-btn" onclick="saveScan('${name}','${data.key}','${condition.status}','${condition.label}',${confidence.toFixed(3)})">
             💾 Save Scan & Earn Points
           </button>`
        : `<div class="alert alert-success">✅ Scan saved! You earned <strong>${savedData.pointsEarned} points</strong>.</div>`
      }
    </div>
  `;
}

// ── Save scan to backend ───────────────────────────────────────
async function saveScan(itemName, itemType, conditionStatus, conditionLabel, confidence) {
  const btn = document.getElementById('save-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }

  try {
    const result = await api.saveScan({ item_type: itemType, item_name: itemName, condition_status: conditionStatus, condition_label: conditionLabel, confidence });

    if (result.error) { showToast(result.error, 'error'); if (btn) { btn.disabled = false; btn.textContent = '💾 Save Scan & Earn Points'; } return; }

    const saveArea = document.getElementById('save-area');
    if (saveArea) {
      saveArea.innerHTML = `<div class="alert alert-success">✅ Scan saved! You earned <strong>${result.pointsEarned} points</strong>. ${result.isGuest ? '<a href="/api/auth/google">Log in</a> to track your points.' : ''}</div>`;
    }
    // Refresh points display if logged in
    if (result.pointsEarned > 0) {
      const ptsEl = document.getElementById('pts-earned');
      if (ptsEl) ptsEl.innerHTML = `<span style="color:var(--accent)">+${result.pointsEarned} pts ✅</span>`;
      showToast(`+${result.pointsEarned} points earned!`, 'success');
    } else {
      showToast('Scan saved! Log in to earn points.', 'info');
    }
  } catch (e) {
    showToast('Could not save scan. Is the server running?', 'error');
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Scan & Earn Points'; }
  }
}

// ── Camera handling ────────────────────────────────────────────
async function startCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const video = document.getElementById('camera-video');
    video.srcObject = stream;
    video.classList.remove('hidden');
    document.getElementById('preview-img').classList.add('hidden');
    document.getElementById('scan-placeholder').classList.add('hidden');
    document.getElementById('camera-scan-btn').classList.remove('hidden');
    document.getElementById('stop-camera-btn').classList.remove('hidden');
    document.getElementById('start-camera-btn').classList.add('hidden');
    cameraMode = true;
  } catch (e) {
    showToast('Camera access denied or unavailable. Use image upload instead.', 'error');
  }
}

function stopCamera() {
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  document.getElementById('camera-video').classList.add('hidden');
  document.getElementById('scan-placeholder').classList.remove('hidden');
  document.getElementById('camera-scan-btn').classList.add('hidden');
  document.getElementById('stop-camera-btn').classList.add('hidden');
  document.getElementById('start-camera-btn').classList.remove('hidden');
  cameraMode = false;
}

function captureFromCamera() {
  const video  = document.getElementById('camera-video');
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth; canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);
  const img = new Image();
  img.onload = async () => {
    currentImage = img;
    document.getElementById('preview-img').src = canvas.toDataURL();
    document.getElementById('preview-img').classList.remove('hidden');
    stopCamera();
    await runScan();
  };
  img.src = canvas.toDataURL();
}

// ── File upload handling ───────────────────────────────────────
function handleFileUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      currentImage = img;
      document.getElementById('preview-img').src = ev.target.result;
      document.getElementById('preview-img').classList.remove('hidden');
      document.getElementById('scan-placeholder').classList.add('hidden');
      document.getElementById('scan-box').classList.add('has-image');
      document.getElementById('result-panel').classList.add('hidden');
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

// ── Run full scan pipeline ─────────────────────────────────────
async function runScan() {
  if (!currentImage) { showToast('Please upload or capture an image first.', 'info'); return; }
  if (!modelLoaded)  { showToast('Model is still loading...', 'info'); return; }

  const scanBtn = document.getElementById('scan-btn');
  const origText = scanBtn?.textContent;
  if (scanBtn) { scanBtn.disabled = true; scanBtn.textContent = '🔍 Scanning...'; }

  try {
    const { name, confidence, brightness } = await classify(currentImage);
    renderResult(name, confidence, brightness, null);
  } catch (e) {
    showToast('Classification failed. Please try again.', 'error');
    console.error(e);
  } finally {
    if (scanBtn) { scanBtn.disabled = false; scanBtn.textContent = origText; }
  }
}

// ── Init page ──────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  await initAuth();
  await loadModel();

  document.getElementById('file-input')?.addEventListener('change', handleFileUpload);
  document.getElementById('scan-btn')?.addEventListener('click', runScan);
  document.getElementById('start-camera-btn')?.addEventListener('click', startCamera);
  document.getElementById('stop-camera-btn')?.addEventListener('click', stopCamera);
  document.getElementById('camera-scan-btn')?.addEventListener('click', captureFromCamera);
});
