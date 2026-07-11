// fileViewer.js — determines how to preview any decrypted file in the browser

export const FILE_TYPES = {
  // Images
  'image/jpeg':    { category: 'image', ext: 'jpg' },
  'image/jpg':     { category: 'image', ext: 'jpg' },
  'image/png':     { category: 'image', ext: 'png' },
  'image/gif':     { category: 'image', ext: 'gif' },
  'image/webp':    { category: 'image', ext: 'webp' },
  'image/svg+xml': { category: 'image', ext: 'svg' },
  'image/bmp':     { category: 'image', ext: 'bmp' },
  'image/tiff':    { category: 'image', ext: 'tiff' },
  // Videos
  'video/mp4':        { category: 'video', ext: 'mp4' },
  'video/webm':       { category: 'video', ext: 'webm' },
  'video/ogg':        { category: 'video', ext: 'ogv' },
  'video/quicktime':  { category: 'video', ext: 'mov' },
  'video/x-msvideo':  { category: 'video', ext: 'avi' },
  'video/x-matroska': { category: 'video', ext: 'mkv' },
  // Audio
  'audio/mpeg':       { category: 'audio', ext: 'mp3' },
  'audio/mp4':        { category: 'audio', ext: 'm4a' },
  'audio/m4a':        { category: 'audio', ext: 'm4a' },
  'audio/x-m4a':      { category: 'audio', ext: 'm4a' },
  'audio/ogg':        { category: 'audio', ext: 'ogg' },
  'audio/opus':       { category: 'audio', ext: 'opus' },
  'audio/wav':        { category: 'audio', ext: 'wav' },
  'audio/aac':        { category: 'audio', ext: 'aac' },
  'audio/flac':       { category: 'audio', ext: 'flac' },
  'audio/webm':       { category: 'audio', ext: 'weba' },
  // Documents
  'application/pdf':  { category: 'pdf', ext: 'pdf' },
  'text/plain':       { category: 'text', ext: 'txt' },
  'text/html':        { category: 'text', ext: 'html' },
  'text/css':         { category: 'text', ext: 'css' },
  'text/javascript':  { category: 'text', ext: 'js' },
  'application/json': { category: 'text', ext: 'json' },
  'text/csv':         { category: 'text', ext: 'csv' },
  'text/markdown':    { category: 'text', ext: 'md' },
  // Office — download only (no browser-native preview)
  'application/msword':                                                          { category: 'office', ext: 'doc' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':    { category: 'office', ext: 'docx' },
  'application/vnd.ms-excel':                                                    { category: 'office', ext: 'xls' },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':          { category: 'office', ext: 'xlsx' },
  'application/vnd.ms-powerpoint':                                               { category: 'office', ext: 'ppt' },
  'application/vnd.openxmlformats-officedocument.presentationml.presentation':  { category: 'office', ext: 'pptx' },
  // Archives
  'application/zip':              { category: 'archive', ext: 'zip' },
  'application/x-zip-compressed': { category: 'archive', ext: 'zip' },
  'application/x-rar-compressed': { category: 'archive', ext: 'rar' },
  'application/x-7z-compressed':  { category: 'archive', ext: '7z' },
  'application/gzip':             { category: 'archive', ext: 'gz' },
  'application/x-tar':            { category: 'archive', ext: 'tar' },
};

export function getFileCategory(mimeType) {
  return FILE_TYPES[mimeType]?.category || 'other';
}

export function getFileExt(mimeType) {
  return FILE_TYPES[mimeType]?.ext || 'bin';
}

// Guess MIME from filename extension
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

// Returns the fileType enum value stored in MongoDB
export function fileTypeEnum(mimeType) {
  const cat = getFileCategory(mimeType);
  if (cat === 'image') return 'image';
  if (cat === 'video') return 'video';
  if (cat === 'audio') return 'audio';
  if (['pdf', 'text', 'office'].includes(cat)) return 'document';
  return 'other';
}

// Decode ArrayBuffer to a UTF-8 string (for text files)
export function arrayBufferToText(buffer) {
  return new TextDecoder('utf-8').decode(buffer);
}

// Create a blob URL from decrypted ArrayBuffer
export function createBlobUrl(buffer, mimeType) {
  const blob = new Blob([buffer], { type: mimeType });
  return URL.createObjectURL(blob);
}
