// End-to-end encryption for hidden messages.
// The AES key is derived in the browser from the code with PBKDF2; the code is
// never sent to the server and no key is stored. The database only sees salt,
// IV and ciphertext. A wrong code fails the AES-GCM authentication tag.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
export const KDF_ITERATIONS = 210000;

function toBase64(bytes) {
  let binary = '';
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const chunk = 0x8000;
  for (let i = 0; i < view.length; i += chunk) {
    binary += String.fromCharCode.apply(null, view.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function fromBase64(text) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function deriveKey(code, salt, iterations) {
  const material = await crypto.subtle.importKey(
    'raw',
    encoder.encode(String(code || '').trim().toLowerCase()),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptHuntMessage(message, code) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(code, salt, KDF_ITERATIONS);
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(String(message || '')),
  );
  return {
    ciphertext: toBase64(cipher),
    iv: toBase64(iv),
    salt: toBase64(salt),
    kdf: 'PBKDF2-SHA256',
    iterations: KDF_ITERATIONS,
  };
}

export async function decryptHuntMessage(drop, code) {
  if (!drop || !drop.ciphertext || !drop.iv || !drop.salt) {
    throw new Error('missing ciphertext');
  }
  const salt = fromBase64(drop.salt);
  const iv = fromBase64(drop.iv);
  const key = await deriveKey(code, salt, drop.iterations || KDF_ITERATIONS);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    fromBase64(drop.ciphertext),
  );
  return decoder.decode(plain);
}
