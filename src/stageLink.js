// Compact "watch with me" token for an Open Auditorium invite.
// The video link itself is public, so this is obfuscation, not security: it keeps
// the share URL short and stops the raw video URL showing up in chats and previews.
// Payload:  y:<11-char YouTube id>   or   v:<encoded direct video URL>
// Token:    base64url( xor( "<payload>.<checksum>" ) )

const SALT = 'chennai-verse-stage-invite-2026';
const YT_RE = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i;
const VIDEO_RE = /\.(mp4|webm|m4v)$/i;
// Never create an invite that points at our own origin: that would stream the
// file on Chennai Verse's bandwidth.
const SELF_HOSTS = ['chennaiverse.in', 'www.chennaiverse.in', 'sam-ds.github.io'];

function isSelfHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (!host) return false;
  if (SELF_HOSTS.includes(host)) return true;
  return host.endsWith('.chennaiverse.in');
}

function checksum(text) {
  let sum = 17;
  for (let i = 0; i < text.length; i += 1) {
    sum = (sum * 31 + text.charCodeAt(i)) % 46656;
  }
  return sum.toString(36);
}

// XOR is its own inverse, so the same routine encodes and decodes.
function scramble(text) {
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i) ^ SALT.charCodeAt(i % SALT.length);
    out += String.fromCharCode(code & 0xff);
  }
  return out;
}

function toBase64Url(binary) {
  const b64 = btoa(binary);
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(token) {
  const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (b64.length % 4)) % 4;
  return atob(b64 + '='.repeat(pad));
}

// Returns '' when the link is not a YouTube video or a direct video file.
export function encodeStageToken(sourceUrl) {
  const text = String(sourceUrl || '').trim();
  if (!text) return '';
  let payload = '';
  const yt = text.match(YT_RE);
  if (yt) {
    payload = `y:${yt[1]}`;
  } else {
    let url;
    try {
      url = new URL(text);
    } catch (e) {
      return '';
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    if (!VIDEO_RE.test(url.pathname)) return '';
    if (isSelfHost(url.hostname)) return '';
    payload = `v:${encodeURIComponent(url.href)}`;
  }
  const body = `${payload}.${checksum(payload)}`;
  try {
    return toBase64Url(scramble(body));
  } catch (e) {
    return '';
  }
}

// Returns a playable URL, or '' when the token is broken or tampered with.
export function decodeStageToken(token) {
  const raw = String(token || '').trim();
  if (!raw || raw.length > 900) return '';
  if (!/^[A-Za-z0-9\-_]+$/.test(raw)) return '';
  let body;
  try {
    body = scramble(fromBase64Url(raw));
  } catch (e) {
    return '';
  }
  const dot = body.lastIndexOf('.');
  if (dot <= 0) return '';
  const payload = body.slice(0, dot);
  if (checksum(payload) !== body.slice(dot + 1)) return '';
  if (payload.startsWith('y:')) {
    const id = payload.slice(2);
    return /^[\w-]{11}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : '';
  }
  if (payload.startsWith('v:')) {
    let url;
    try {
      url = new URL(decodeURIComponent(payload.slice(2)));
    } catch (e) {
      return '';
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    if (!VIDEO_RE.test(url.pathname)) return '';
    if (isSelfHost(url.hostname)) return '';
    return url.href;
  }
  return '';
}
