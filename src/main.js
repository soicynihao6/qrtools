import { buildData, drawQR, getSVG } from './qr.js';
import jsQR from 'jsqr';
import './style.css';

const els = {
  modes: document.querySelectorAll('.mode'),
  sections: { make: document.getElementById('make'), read: document.getElementById('read') },
  themeBtn: document.getElementById('theme'),
  tabs: document.querySelectorAll('.tab'),
  panels: document.querySelectorAll('.panel'),
  text: document.getElementById('text'),
  ssid: document.getElementById('ssid'),
  wpass: document.getElementById('wpass'),
  wtype: document.getElementById('wtype'),
  whidden: document.getElementById('whidden'),
  togglePass: document.getElementById('toggle-pass'),
  cFirst: document.getElementById('c-first'),
  cLast: document.getElementById('c-last'),
  cOrg: document.getElementById('c-org'),
  cTel: document.getElementById('c-tel'),
  cMail: document.getElementById('c-mail'),
  cUrl: document.getElementById('c-url'),
  cTitle: document.getElementById('c-title'), cAddress: document.getElementById('c-address'),
  cTelegram: document.getElementById('c-telegram'), cWhatsapp: document.getElementById('c-whatsapp'), cInstagram: document.getElementById('c-instagram'), cLinkedin: document.getElementById('c-linkedin'),
  paymentUrl: document.getElementById('payment-url'), phoneNumber: document.getElementById('phone-number'), emailAddress: document.getElementById('email-address'), emailSubject: document.getElementById('email-subject'), emailBody: document.getElementById('email-body'),
  smsNumber: document.getElementById('sms-number'), smsBody: document.getElementById('sms-body'), geoLat: document.getElementById('geo-lat'), geoLon: document.getElementById('geo-lon'),
  eventTitle: document.getElementById('event-title'), eventStart: document.getElementById('event-start'), eventEnd: document.getElementById('event-end'), eventLocation: document.getElementById('event-location'), eventDesc: document.getElementById('event-desc'),
  dotStyle: document.getElementById('dot-style'), gradient: document.getElementById('gradient'), gradientColor: document.getElementById('gradient-color'), logoFile: document.getElementById('logo-file'), logoEnabled: document.getElementById('logo-enabled'), logoSize: document.getElementById('logo-size'), caption: document.getElementById('qr-caption'), frame: document.getElementById('frame-style'), batchFile: document.getElementById('batch-file'), batchDownload: document.getElementById('batch-download'), batchStatus: document.getElementById('batch-status'), print: document.getElementById('print-qr'),
  size: document.getElementById('size'),
  ec: document.getElementById('ec'),
  fg: document.getElementById('fg'),
  bg: document.getElementById('bg'),
  canvas: document.getElementById('qr'),
  preview: document.getElementById('preview'),
  hint: document.getElementById('hint'),
  dlPng: document.getElementById('dl-png'),
  dlSvg: document.getElementById('dl-svg'),
  drop: document.getElementById('drop'),
  fileInput: document.getElementById('file'),
  shot: document.getElementById('shot'),
  status: document.getElementById('status'),
  out: document.getElementById('out'),
  outActions: document.getElementById('out-actions'),
  copyBtn: document.getElementById('copy'),
  openLink: document.getElementById('open'),
  btnCamera: document.getElementById('btn-camera'),
  cameraWrap: document.getElementById('camera-wrap'),
  video: document.getElementById('camera'),
  btnCameraStop: document.getElementById('btn-camera-stop'),
  resultCard: document.getElementById('result-card')
};

let currentMode = 'make';
let currentType = 'link';
let currentQrData = ''; 
let debounceTimer = null;
let videoStream = null;
let animationFrameId = null;
let logoImage = null;
let batchLines = [];


let modeTransitionToken = 0;

function switchMode(mode) {
  if (mode === currentMode) return;
  const token = ++modeTransitionToken;
  Object.entries(els.sections).forEach(([key, section]) => {
    if (key !== currentMode) {
      section.hidden = true;
      section.classList.remove('section-enter', 'section-leave');
    }
  });
  const outgoing = els.sections[currentMode];
  const incoming = els.sections[mode];

  currentMode = mode;
  document.documentElement.dataset.activeMode = mode;

  els.modes.forEach(btn => {
    const isOn = btn.dataset.mode === mode;
    btn.classList.toggle('is-on', isOn);
    btn.setAttribute('aria-selected', String(isOn));
  });

  outgoing.classList.remove('section-enter');
  outgoing.classList.add('section-leave');
  incoming.hidden = false;
  incoming.classList.remove('section-leave');
  incoming.classList.add('section-enter');

  window.setTimeout(() => {
    if (token !== modeTransitionToken) return;
    outgoing.hidden = true;
    outgoing.classList.remove('section-leave');
    incoming.classList.remove('section-enter');
  }, 260);
}

els.modes.forEach(btn => {
  btn.addEventListener('click', () => switchMode(btn.dataset.mode));
});

let panelTransitionToken = 0;

function switchType(type) {
  if (type === currentType) return;
  const token = ++panelTransitionToken;
  els.panels.forEach(panel => {
    if (panel.dataset.panel !== currentType) {
      panel.hidden = true;
      panel.classList.remove('panel-enter', 'panel-leave');
    }
  });
  const outgoing = document.querySelector(`[data-panel="${currentType}"]`);
  const incoming = document.querySelector(`[data-panel="${type}"]`);

  currentType = type;
  els.tabs.forEach(btn => {
    const isOn = btn.dataset.type === type;
    btn.classList.toggle('is-on', isOn);
    btn.setAttribute('aria-selected', String(isOn));
  });

  if (outgoing) {
    outgoing.classList.remove('panel-enter');
    outgoing.classList.add('panel-leave');
  }
  if (incoming) {
    incoming.hidden = false;
    incoming.classList.remove('panel-leave');
    incoming.classList.add('panel-enter');
  }

  window.setTimeout(() => {
    if (token !== panelTransitionToken) return;
    if (outgoing) {
      outgoing.hidden = true;
      outgoing.classList.remove('panel-leave');
    }
    if (incoming) incoming.classList.remove('panel-enter');
  }, 220);

  updatePreview();
}

els.tabs.forEach(btn => {
  btn.addEventListener('click', () => switchType(btn.dataset.type));
});

async function updatePreview() {
  const values = id => document.getElementById(id)?.value || '';
  let data = {};
  if (currentType === 'link') data = { text: els.text.value };
  else if (currentType === 'wifi') data = { ssid: els.ssid.value, pass: els.wpass.value, wtype: els.wtype.value, whidden: els.whidden.checked };
  else if (currentType === 'card') data = { first: values('c-first'), last: values('c-last'), org: values('c-org'), title: values('c-title'), address: values('c-address'), tel: els.cTel.value, mail: els.cMail.value, url: els.cUrl.value, telegram: values('c-telegram'), whatsapp: values('c-whatsapp'), instagram: values('c-instagram'), linkedin: values('c-linkedin') };
  else if (currentType === 'phone') data = { number: values('phone-number') };
  else if (currentType === 'payment') data = { url: values('payment-url') };
  else if (currentType === 'email') data = { address: values('email-address'), subject: values('email-subject'), body: values('email-body') };
  else if (currentType === 'sms') data = { number: values('sms-number'), body: values('sms-body') };
  else if (currentType === 'geo') data = { lat: values('geo-lat'), lon: values('geo-lon') };
  else if (currentType === 'event') data = { title: values('event-title'), start: values('event-start'), end: values('event-end'), location: values('event-location'), description: values('event-desc') };
  const text = buildData(currentType, data);
  currentQrData = text;
  if (!text) {
    els.canvas.hidden = true; els.hint.hidden = false;
    els.hint.textContent = 'Заполните данные слева, и QR-код появится здесь.';
    els.preview.classList.add('is-empty'); els.dlPng.disabled = true; els.dlSvg.disabled = true; els.print.disabled = true; return;
  }
  const options = { size: els.size.value, ec: els.logoEnabled.checked && logoImage ? 'H' : els.ec.value, fg: els.fg.value, bg: els.bg.value, dotStyle: els.dotStyle.value, gradient: els.gradient.checked, gradientColor: els.gradientColor.value, logo: els.logoEnabled.checked ? logoImage : null, logoSize: els.logoSize.value };
  try {
    await drawQR(els.canvas, text, options);
    els.canvas.hidden = false; els.hint.hidden = true; els.preview.classList.remove('is-empty');
    els.dlPng.disabled = false; els.dlSvg.disabled = false; els.print.disabled = false;
  } catch (err) {
    els.canvas.hidden = true; els.hint.hidden = false;
    els.hint.textContent = 'Не удалось создать код: сократите данные или выберите более высокий уровень коррекции.';
    els.preview.classList.add('is-empty'); els.dlPng.disabled = true; els.dlSvg.disabled = true; els.print.disabled = true;
  }
}

function triggerUpdate() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(updatePreview, 250);
}

els.text.addEventListener('input', triggerUpdate);
els.ssid.addEventListener('input', triggerUpdate);
els.wpass.addEventListener('input', triggerUpdate);
els.wtype.addEventListener('change', triggerUpdate);
els.whidden.addEventListener('change', triggerUpdate);
els.cFirst.addEventListener('input', triggerUpdate);
els.cLast.addEventListener('input', triggerUpdate);
els.cOrg.addEventListener('input', triggerUpdate);
els.cTel.addEventListener('input', triggerUpdate);
els.cMail.addEventListener('input', triggerUpdate);
els.cUrl.addEventListener('input', triggerUpdate);
['c-title','c-address','c-telegram','c-whatsapp','c-instagram','c-linkedin','payment-url','phone-number','email-address','email-subject','email-body','sms-number','sms-body','geo-lat','geo-lon','event-title','event-start','event-end','event-location','event-desc'].forEach(id => document.getElementById(id).addEventListener('input', triggerUpdate));
[els.dotStyle, els.gradient, els.gradientColor, els.logoEnabled, els.logoSize, els.caption, els.frame].forEach(el => { el.addEventListener('input', triggerUpdate); el.addEventListener('change', triggerUpdate); });
els.logoFile.addEventListener('change', () => { const file=els.logoFile.files[0]; if(!file) { logoImage=null; triggerUpdate(); return; } const img=new Image(); img.onload=()=>{logoImage=img; els.logoEnabled.checked=true; triggerUpdate();}; img.onerror=()=>alert('Не удалось загрузить логотип'); img.src=URL.createObjectURL(file); });

els.size.addEventListener('change', triggerUpdate);
els.ec.addEventListener('change', triggerUpdate);
els.fg.addEventListener('input', triggerUpdate);
els.bg.addEventListener('input', triggerUpdate);

els.togglePass.addEventListener('click', () => {
  const type = els.wpass.type === 'password' ? 'text' : 'password';
  els.wpass.type = type;
  els.togglePass.textContent = type === 'password' ? '👁' : '🙈';
});

function makeExportCanvas() {
  const caption = els.caption.value.trim();
  const frame = els.frame.value;
  const pad = frame === 'none' ? 0 : 28;
  const captionH = caption ? 64 : 0;
  const c = document.createElement('canvas'); c.width = els.canvas.width + pad*2; c.height = els.canvas.height + pad*2 + captionH;
  const x = c.getContext('2d'); x.fillStyle = els.bg.value; x.fillRect(0,0,c.width,c.height);
  if(frame==='card') { x.shadowColor='rgba(0,0,0,.16)'; x.shadowBlur=18; x.fillStyle='#fff'; x.beginPath(); x.roundRect(8,8,c.width-16,c.height-16,24); x.fill(); x.shadowBlur=0; }
  if(frame==='simple'||frame==='accent') { x.strokeStyle=frame==='accent'?'#f97316':'#a8a29e'; x.lineWidth=frame==='accent'?6:2; x.strokeRect(4,4,c.width-8,c.height-8); }
  x.drawImage(els.canvas,pad,pad);
  if(caption) { x.fillStyle=frame==='accent'?'#f97316':els.fg.value; x.font='600 24px Inter, Arial, sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText(caption,c.width/2,els.canvas.height+pad+captionH/2,c.width-32); }
  return c;
}

function downloadURI(uri, name) {
  const link = document.createElement('a');
  link.download = name;
  link.href = uri;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

els.dlPng.addEventListener('click', () => {
  if (!currentQrData) return;
  const exportCanvas = makeExportCanvas();
  downloadURI(exportCanvas.toDataURL('image/png'), `qrcode-${Date.now()}.png`);
});

els.print.addEventListener('click', () => {
  const url=makeExportCanvas().toDataURL('image/png'); const w=window.open('', '_blank');
  if(!w) { alert('Разрешите всплывающие окна для печати.'); return; }
  w.document.write(`<html><head><title>QRTOOLS — печать</title><style>body{margin:0;display:grid;place-items:center;min-height:100vh}img{max-width:90vw;max-height:90vh}</style></head><body><img src="${url}" onload="window.print()"></body></html>`); w.document.close();
});

els.dlSvg.addEventListener('click', () => {
  if (!currentQrData) return;
  const exportCanvas=makeExportCanvas();
  const dataUrl=exportCanvas.toDataURL('image/png');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${exportCanvas.width}" height="${exportCanvas.height}" viewBox="0 0 ${exportCanvas.width} ${exportCanvas.height}"><image width="100%" height="100%" href="${dataUrl}"/></svg>`;
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  downloadURI(url, `qrcode-${Date.now()}.svg`);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

function processImage(img) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const maxSize = 1200; 
  let width = img.width;
  let height = img.height;
  
  if (width > maxSize || height > maxSize) {
    if (width > height) {
      height = Math.round((height * maxSize) / width);
      width = maxSize;
    } else {
      width = Math.round((width * maxSize) / height);
      height = maxSize;
    }
  }
  
  canvas.width = width;
  canvas.height = height;
  ctx.drawImage(img, 0, 0, width, height);
  
  const imageData = ctx.getImageData(0, 0, width, height);
  const code = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'dontInvert',
  });
  
  els.resultCard.hidden = false;

  if (code) {
    els.status.textContent = 'Код успешно прочитан!';
    els.status.style.color = 'var(--accent)';
    els.out.textContent = code.data;
    els.out.hidden = false;
    els.outActions.hidden = false;
    
    if (/^https?:\/\//i.test(code.data)) {
      els.openLink.href = code.data;
      els.openLink.hidden = false;
    } else {
      els.openLink.hidden = true;
    }
  } else {
    els.status.textContent = 'QR-код не найден на изображении.';
    els.status.style.color = '#ef4444';
    els.out.hidden = true;
    els.outActions.hidden = true;
  }
}

function handleFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      els.shot.src = e.target.result;
      els.shot.hidden = false;
      els.status.textContent = 'Сканирование...';
      els.status.style.color = 'var(--text-muted)';
      els.out.hidden = true;
      els.outActions.hidden = true;
      els.resultCard.hidden = false;
      setTimeout(() => processImage(img), 50);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

els.fileInput.addEventListener('change', (e) => handleFile(e.target.files[0]));

els.drop.addEventListener('dragover', (e) => {
  e.preventDefault();
  els.drop.classList.add('is-over');
});
els.drop.addEventListener('dragleave', () => els.drop.classList.remove('is-over'));
els.drop.addEventListener('drop', (e) => {
  e.preventDefault();
  els.drop.classList.remove('is-over');
  if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
});

window.addEventListener('paste', (e) => {
  if (currentMode !== 'read') return;
  const items = e.clipboardData.items;
  for (let i = 0; i < items.length; i++) {
    if (items[i].type.indexOf('image') !== -1) {
      const file = items[i].getAsFile();
      handleFile(file);
      e.preventDefault();
      break;
    }
  }
});

els.copyBtn.addEventListener('click', () => {
  const text = els.out.textContent;
  navigator.clipboard.writeText(text).then(() => {
    const orig = els.copyBtn.textContent;
    els.copyBtn.textContent = 'Скопировано!';
    setTimeout(() => els.copyBtn.textContent = orig, 2000);
  });
});

els.btnCamera.addEventListener('click', async () => {
  try {
    videoStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    els.video.srcObject = videoStream;
    els.video.setAttribute('playsinline', true);
    els.video.play();
    els.btnCamera.hidden = true;
    els.cameraWrap.hidden = false;
    els.resultCard.hidden = false; 
    
    const scanFrame = () => {
      if (els.video.readyState === els.video.HAVE_ENOUGH_DATA) {
        const canvas = document.createElement('canvas');
        canvas.width = els.video.videoWidth;
        canvas.height = els.video.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(els.video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'dontInvert' });
        
        if (code) {
          stopCamera();
          els.status.textContent = 'Код успешно прочитан!';
          els.status.style.color = 'var(--accent)';
          els.out.textContent = code.data;
          els.out.hidden = false;
          els.outActions.hidden = false;
          if (/^https?:\/\//i.test(code.data)) {
            els.openLink.href = code.data;
            els.openLink.hidden = false;
          } else {
            els.openLink.hidden = true;
          }
          return;
        }
      }
      animationFrameId = requestAnimationFrame(scanFrame);
    };
    animationFrameId = requestAnimationFrame(scanFrame);
  } catch (err) {
    alert('Не удалось получить доступ к камере. Возможно, нет разрешения или вы не на HTTPS.');
  }
});

function stopCamera() {
  if (videoStream) {
    videoStream.getTracks().forEach(track => track.stop());
    videoStream = null;
  }
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
  els.btnCamera.hidden = false;
  els.cameraWrap.hidden = true;
}

els.btnCameraStop.addEventListener('click', stopCamera);

els.themeBtn.addEventListener('click', () => {
  const isDark = document.documentElement.dataset.theme === 'dark';
  const newTheme = isDark ? 'light' : 'dark';
  document.documentElement.dataset.theme = newTheme;
  localStorage.setItem('theme', newTheme);
});

function crc32(bytes) {
  let crc = -1;
  for (const byte of bytes) { crc ^= byte; for (let k=0;k<8;k++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1)); }
  return (crc ^ -1) >>> 0;
}
function zipFiles(files) {
  const enc = new TextEncoder(), locals=[], centrals=[]; let offset=0;
  for (const file of files) {
    const name=enc.encode(file.name), data=file.data, crc=crc32(data);
    const local=new Uint8Array(30+name.length+data.length), lv=new DataView(local.buffer);
    lv.setUint32(0,0x04034b50,true); lv.setUint16(4,20,true); lv.setUint16(6,0,true); lv.setUint16(8,0,true); lv.setUint32(14,crc,true); lv.setUint32(18,data.length,true); lv.setUint32(22,data.length,true); lv.setUint16(26,name.length,true); local.set(name,30); local.set(data,30+name.length); locals.push(local);
    const central=new Uint8Array(46+name.length), cv=new DataView(central.buffer);
    cv.setUint32(0,0x02014b50,true); cv.setUint16(4,20,true); cv.setUint16(6,20,true); cv.setUint16(8,0,true); cv.setUint16(10,0,true); cv.setUint32(16,crc,true); cv.setUint32(20,data.length,true); cv.setUint32(24,data.length,true); cv.setUint16(28,name.length,true); cv.setUint32(42,offset,true); central.set(name,46); centrals.push(central); offset+=local.length;
  }
  const centralSize=centrals.reduce((n,a)=>n+a.length,0), end=new Uint8Array(22), ev=new DataView(end.buffer);
  ev.setUint32(0,0x06054b50,true); ev.setUint16(8,files.length,true); ev.setUint16(10,files.length,true); ev.setUint32(12,centralSize,true); ev.setUint32(16,offset,true);
  return new Blob([...locals,...centrals,end],{type:'application/zip'});
}

els.batchFile.addEventListener('change', async () => {
  const file=els.batchFile.files[0]; batchLines=[]; els.batchStatus.textContent='';
  if(!file) { els.batchDownload.disabled=true; return; }
  const raw=await file.text();
  batchLines=raw.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>line.split(/[;,\t]/)[0].replace(/^\"|\"$/g,'' )).filter(Boolean);
  els.batchDownload.disabled=batchLines.length===0;
  els.batchStatus.textContent=`Найдено записей: ${batchLines.length}. Каждый QR-код будет скачан отдельным PNG-файлом.`;
});
els.batchDownload.addEventListener('click', async () => {
  if(!batchLines.length) return;
  els.batchDownload.disabled=true;
  const files=[];
  for(let i=0;i<batchLines.length;i++) {
    try { const c=document.createElement('canvas'); await drawQR(c,batchLines[i],{size:els.size.value,ec:els.logoEnabled.checked && logoImage?'H':els.ec.value,fg:els.fg.value,bg:els.bg.value,dotStyle:els.dotStyle.value,gradient:els.gradient.checked,gradientColor:els.gradientColor.value}); const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png')); files.push({name:`qrcode-${String(i+1).padStart(3,'0')}.png`,data:new Uint8Array(await blob.arrayBuffer())}); }
    catch(e) { console.warn('Skipped batch row',i,e); }
    els.batchStatus.textContent=`Подготовлено ${i+1} из ${batchLines.length}…`;
  }
  const zip=zipFiles(files), url=URL.createObjectURL(zip); downloadURI(url,'qrtools-batch.zip'); setTimeout(()=>URL.revokeObjectURL(url),3000);
  els.batchStatus.textContent=`Готово: ${files.length} QR-кодов собраны в ZIP-архив.`; els.batchDownload.disabled=false;
});

switchMode('make'); 
updatePreview();

const bgCanvas = document.getElementById('bg-canvas');
const ctx = bgCanvas.getContext('2d');
let particles = [];
let width, height;

function initParticles() {
  width = bgCanvas.width = window.innerWidth;
  height = bgCanvas.height = window.innerHeight;
  particles = [];
  const count = Math.floor((width * height) / 15000);
  
  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 2 + 1,
      speedX: (Math.random() - 0.5) * 0.5,
      speedY: (Math.random() - 0.5) * 0.5,
      alpha: Math.random() * 0.5 + 0.1
    });
  }
}

function drawParticles() {
  ctx.clearRect(0, 0, width, height);
  const isDark = document.documentElement.dataset.theme === 'dark';
  const color = isDark ? '255, 255, 255' : '249, 115, 22';
  
  particles.forEach(p => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${color}, ${p.alpha})`;
    ctx.fill();
    
    p.x += p.speedX;
    p.y += p.speedY;
    
    if (p.x < 0 || p.x > width) p.speedX *= -1;
    if (p.y < 0 || p.y > height) p.speedY *= -1;
  });
  
  requestAnimationFrame(drawParticles);
}

initParticles();
drawParticles();

window.addEventListener('resize', () => {
  initParticles();
});