import QRCode from 'qrcode';

// Хелпер для экранирования спецсимволов в Wi-Fi (;, :, \, ,)
function escapeWifi(str) {
  if (!str) return '';
  return str.replace(/([\\;,":])/g, '\\$1');
}

// Хелпер для экранирования в визитках (vCard)
function escapeVCard(str) {
  if (!str) return '';
  return str.replace(/([\\;,"\n])/g, '\\$1');
}

/**
 * Собирает строку для QR-кода в зависимости от типа
 */
export function buildData(type, data) {
  if (type === 'link') {
    let text = data.text.trim();
    // Если это похоже на ссылку без протокола, добавляем https://
    if (text && !/^https?:\/\//i.test(text) && /^[a-z0-9-]+\.[a-z]{2,}/i.test(text)) {
      text = 'https://' + text;
    }
    return text;
  }

  if (type === 'wifi') {
    const { ssid, pass, wtype, whidden } = data;
    if (!ssid) return '';
    const escSsid = escapeWifi(ssid);
    const escPass = wtype === 'nopass' ? '' : escapeWifi(pass);
    const hiddenStr = whidden ? 'H:true;' : '';
    return `WIFI:T:${wtype};S:${escSsid};P:${escPass};${hiddenStr};`;
  }

  if (type === 'phone') return data.number ? `tel:${data.number.trim()}` : '';
  if (type === 'payment') { const value=(data.url || '').trim(); return /^https?:\/\//i.test(value) ? value : ''; }
  if (type === 'email') {
    if (!data.address) return '';
    return `mailto:${data.address.trim()}?subject=${encodeURIComponent(data.subject || '')}&body=${encodeURIComponent(data.body || '')}`;
  }
  if (type === 'sms') return data.number ? `SMSTO:${data.number.trim()}:${data.body || ''}` : '';
  if (type === 'geo') {
    if (data.lat === '' || data.lon === '' || !Number.isFinite(Number(data.lat)) || !Number.isFinite(Number(data.lon))) return '';
    return `geo:${Number(data.lat)},${Number(data.lon)}`;
  }
  if (type === 'event') {
    if (!data.title) return '';
    const stamp = value => value ? new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z') : '';
    return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//QRTOOLS//Event QR//RU','BEGIN:VEVENT', `SUMMARY:${escapeVCard(data.title)}`, data.start ? `DTSTART:${stamp(data.start)}` : '', data.end ? `DTEND:${stamp(data.end)}` : '', data.location ? `LOCATION:${escapeVCard(data.location)}` : '', data.description ? `DESCRIPTION:${escapeVCard(data.description)}` : '', 'END:VEVENT','END:VCALENDAR'].filter(Boolean).join('\r\n');
  }

  if (type === 'card') {
    const { first, last, org, title, address, tel, mail, url, telegram, whatsapp, instagram, linkedin } = data;
    if (![first,last,org,title,address,tel,mail,url,telegram,whatsapp,instagram,linkedin].some(Boolean)) return '';
    
    const n = `${escapeVCard(last)};${escapeVCard(first)};;;`;
    let vcard = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `N:${n}`,
      `FN:${escapeVCard(first + ' ' + last).trim()}`
    ];
    
    if (org) vcard.push(`ORG:${escapeVCard(org)}`);
    if (title) vcard.push(`TITLE:${escapeVCard(title)}`);
    if (address) vcard.push(`ADR;TYPE=work:;;${escapeVCard(address)};;;;`);
    if (telegram) vcard.push(`X-SOCIALPROFILE;TYPE=telegram:${escapeVCard(telegram)}`);
    if (whatsapp) vcard.push(`X-SOCIALPROFILE;TYPE=whatsapp:${escapeVCard(whatsapp)}`);
    if (instagram) vcard.push(`X-SOCIALPROFILE;TYPE=instagram:${escapeVCard(instagram)}`);
    if (linkedin) vcard.push(`X-SOCIALPROFILE;TYPE=linkedin:${escapeVCard(linkedin)}`);
    if (tel) vcard.push(`TEL;TYPE=voice,work,pref:${escapeVCard(tel)}`);
    if (mail) vcard.push(`EMAIL;TYPE=work,pref:${escapeVCard(mail)}`);
    if (url) vcard.push(`URL:${escapeVCard(url)}`);
    vcard.push('END:VCARD');
    
    return vcard.join('\r\n'); // В vCard стандарт CRLF
  }
  return '';
}

/**
 * Генерирует QR-код на переданный canvas
 */
export async function drawQR(canvas, text, options) {
  if (!text) return false;
  const { size, ec, fg, bg, dotStyle = 'square', gradient = false, gradientColor = '#f97316', logo = null, logoSize = 20 } = options;
  const width = parseInt(size, 10);
  const qr = QRCode.create(text, { errorCorrectionLevel: ec });
  const count = qr.modules.size;
  const margin = 4;
  const total = count + margin * 2;
  const cell = width / total;
  const ctx = canvas.getContext('2d');
  canvas.width = width; canvas.height = width;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, width, width);
  let fill = fg;
  if (gradient) { fill = ctx.createLinearGradient(0, 0, width, width); fill.addColorStop(0, fg); fill.addColorStop(1, gradientColor); }
  ctx.fillStyle = fill;
  const inFinder = (x,y) => (x < 8 && y < 8) || (x >= count-8 && y < 8) || (x < 8 && y >= count-8);
  for (let y=0; y<count; y++) for (let x=0; x<count; x++) {
    if (!qr.modules.get(y,x) || inFinder(x,y)) continue;
    const px=(x+margin)*cell, py=(y+margin)*cell, pad=dotStyle==='square'?0:cell*0.09;
    if (dotStyle==='dots') { ctx.beginPath(); ctx.arc(px+cell/2,py+cell/2,cell*0.43,0,Math.PI*2); ctx.fill(); }
    else if (dotStyle==='rounded') { const r=cell*0.28, xx=px+pad, yy=py+pad, w=cell-pad*2; ctx.beginPath(); ctx.roundRect(xx,yy,w,w,r); ctx.fill(); }
    else ctx.fillRect(px,py,cell+0.15,cell+0.15);
  }
  // Finder patterns stay crisp and square for reliable scanning.
  const finder=(x,y)=>{ const px=(x+margin)*cell, py=(y+margin)*cell; ctx.fillStyle=fg; ctx.fillRect(px,py,7*cell,7*cell); ctx.fillStyle=bg; ctx.fillRect(px+cell,py+cell,5*cell,5*cell); ctx.fillStyle=fg; ctx.fillRect(px+2*cell,py+2*cell,3*cell,3*cell); };
  finder(0,0); finder(count-7,0); finder(0,count-7);
  if (logo) {
    const side=width*Math.min(0.28,Math.max(0.12,Number(logoSize)/100));
    const x=(width-side)/2, y=(width-side)/2, radius=side*0.12;
    ctx.fillStyle=bg; ctx.beginPath(); ctx.roundRect(x-side*.09,y-side*.09,side*1.18,side*1.18,radius); ctx.fill();
    ctx.drawImage(logo,x,y,side,side);
  }
  return true;
}

/**
 * Возвращает строку SVG для скачивания
 */
export async function getSVG(text, options) {
  const { ec, fg, bg } = options;
  return await QRCode.toString(text, {
    type: 'svg',
    margin: 2,
    errorCorrectionLevel: ec,
    color: {
      dark: fg,
      light: bg
    }
  });
}