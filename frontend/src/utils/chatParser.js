// Parses WhatsApp exported .txt chat files into structured message arrays

const WHATSAPP_REGEX = /^(\d{1,2}\/\d{1,2}\/\d{2,4}),\s(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?)\s-\s(.+?):\s([\s\S]*?)(?=\n\d{1,2}\/\d{1,2}\/\d{2,4},|$)/gm;
const WHATSAPP_REGEX_ALT = /^\[(\d{1,2}\/\d{1,2}\/\d{2,4}),\s(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?)\]\s(.+?):\s([\s\S]*?)(?=\n\[|$)/gm;
const MEDIA_ATTACHED = /^<.+attached.+>$|\.jpg|\.jpeg|\.png|\.mp4|\.gif|\.pdf|\.doc|\.opus|\.aac|\.webp/i;

export function parseWhatsAppTxt(rawText) {
  // WhatsApp exports often use U+202F (narrow no-break space) and U+00A0 before AM/PM, and sometimes U+200E (LRM marks).
  const text = rawText.replace(/[\u202F\u00A0\u200E]/g, ' ');
  const messages = [];
  let match;
  const regex = text.includes('[') ? WHATSAPP_REGEX_ALT : WHATSAPP_REGEX;
  regex.lastIndex = 0;

  while ((match = regex.exec(text)) !== null) {
    const [, date, time, sender, body] = match;
    const trimmedBody = body.trim();
    const isMedia = MEDIA_ATTACHED.test(trimmedBody);
    const mediaName = isMedia ? extractMediaName(trimmedBody) : null;

    messages.push({
      id: `msg_${messages.length}`,
      date,
      time,
      sender: sender.trim(),
      body: isMedia ? '' : trimmedBody,
      isMedia,
      mediaName,
      mediaType: mediaName ? getMediaType(mediaName) : null,
      timestamp: parseTimestamp(date, time),
    });
  }
  return messages;
}

function extractMediaName(body) {
  // Typical: "IMG-20240610-WA0001.jpg (file attached)" or "<attached: IMG-20240610-WA0001.jpg>"
  const match = body.match(/([A-Za-z0-9_\-\.]+\.(jpg|jpeg|png|mp4|gif|pdf|doc|docx|opus|aac|webp|mp3|mov))/i);
  return match ? match[1] : null;
}

export function getMediaType(filename) {
  if (!filename) return 'other';
  const ext = filename.split('.').pop()?.toLowerCase();
  if (['jpg','jpeg','png','gif','webp'].includes(ext)) return 'image';
  if (['mp4','mov','avi','mkv'].includes(ext)) return 'video';
  if (['mp3','opus','aac','m4a','ogg'].includes(ext)) return 'audio';
  if (['pdf','doc','docx','xls','xlsx','txt','ppt','pptx'].includes(ext)) return 'document';
  return 'other';
}

function parseTimestamp(date, time) {
  try {
    const [month, day, year] = date.split('/');
    const fullYear = year.length === 2 ? `20${year}` : year;
    return new Date(`${fullYear}-${month.padStart(2,'0')}-${day.padStart(2,'0')}T${convertTo24h(time)}`).getTime();
  } catch {
    return Date.now();
  }
}

function convertTo24h(time) {
  const isPM = /PM/i.test(time);
  const isAM = /AM/i.test(time);
  const clean = time.replace(/\s?[AP]M/i, '').trim();
  let [h, m, s] = clean.split(':').map(Number);
  s = s || 0;
  if (isPM && h !== 12) h += 12;
  if (isAM && h === 12) h = 0;
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}

export function getChatDateRange(messages) {
  if (!messages.length) return { start: null, end: null };
  const sorted = [...messages].sort((a, b) => a.timestamp - b.timestamp);
  return { start: new Date(sorted[0].timestamp), end: new Date(sorted[sorted.length - 1].timestamp) };
}

export function getSenders(messages) {
  return [...new Set(messages.map(m => m.sender))];
}

// Try to guess which sender is "me" (the admin) by case-insensitive match
// against the admin's name, "You", or the assigned user's name (the other person).
export function guessMeSender(senders, adminName, userName) {
  const norm = s => (s || '').trim().toLowerCase();
  const adminN = norm(adminName);
  const userN = norm(userName);

  // Direct match to admin name or literal "you"
  let me = senders.find(s => norm(s) === adminN || norm(s) === 'you');
  if (me) return me;

  // If exactly 2 senders and one matches the assigned user, the other is "me"
  if (senders.length === 2) {
    const matchUser = senders.find(s => norm(s) === userN);
    if (matchUser) return senders.find(s => s !== matchUser);
  }
  return null;
}

export function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

// Guess MIME type from a filename extension
export function mimeFromFilename(filename) {
  if (!filename) return 'application/octet-stream';
  const ext = filename.split('.').pop()?.toLowerCase();
  const map = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
    webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp',
    mp4: 'video/mp4', mov: 'video/quicktime', avi: 'video/x-msvideo',
    webm: 'video/webm', mkv: 'video/x-matroska',
    mp3: 'audio/mpeg', m4a: 'audio/x-m4a', aac: 'audio/aac',
    ogg: 'audio/ogg', opus: 'audio/opus', wav: 'audio/wav', flac: 'audio/flac',
    pdf: 'application/pdf',
    txt: 'text/plain', md: 'text/markdown', csv: 'text/csv',
    json: 'application/json', html: 'text/html', css: 'text/css', js: 'text/javascript',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    zip: 'application/zip', rar: 'application/x-rar-compressed',
    gz: 'application/gzip', tar: 'application/x-tar', '7z': 'application/x-7z-compressed',
  };
  return map[ext] || 'application/octet-stream';
}
