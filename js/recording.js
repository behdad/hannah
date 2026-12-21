// A recording from the piano (its name, and its notes: { m: midi, t:
// start, d: length, in seconds }), written into a link and read back, so
// it can be sent: the whole of it is in the address (after the #, which a
// browser never sends to the server), nothing is uploaded.
//
// Bytes: the name (its length, then UTF-8), the number of notes, then each
// note: its key, the time since the note before it started, and its
// length, both in hundredths of a second (as varints: a short note in a
// byte).  Squeezed (deflate) where the browser can, then base64url, after
// a letter saying which: 'a' as it is, 'b' squeezed.

const MAX_NOTES = 3000, MAX_NAME = 40;

function varint(out, n) {
  n = Math.max(0, Math.round(n));
  while (n > 127) { out.push((n & 127) | 128); n = Math.floor(n / 128); }
  out.push(n);
}

async function squeeze(bytes, how) {
  const s = new Blob([bytes]).stream().pipeThrough(how === 'in' ? new CompressionStream('deflate-raw') : new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

const b64 = bytes => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

export async function encodeTake({ name, notes }) {
  const out = [];
  const nm = new TextEncoder().encode((name || '').slice(0, MAX_NAME));
  varint(out, nm.length);
  out.push(...nm);
  const ns = [...notes].sort((a, b) => a.t - b.t).slice(0, MAX_NOTES);
  varint(out, ns.length);
  let last = 0;
  for (const n of ns) {
    const t = Math.round(n.t * 100);
    out.push(Math.max(0, Math.min(127, n.m)));
    varint(out, t - last);
    varint(out, n.d * 100);
    last = t;
  }
  const raw = new Uint8Array(out);
  if (typeof CompressionStream === 'function') {
    try {
      const small = await squeeze(raw, 'in');
      if (small.length < raw.length) return 'b' + b64(small);
    } catch {}
  }
  return 'a' + b64(raw);
}

// The recording a link holds, or null if it isn't one (cut short, or
// from a browser that squeezed what this one can't open: 'old').
export async function decodeTake(text) {
  try {
    let bytes = unb64(text.slice(1));
    if (text[0] === 'b') {
      if (typeof DecompressionStream !== 'function') return 'old';
      bytes = await squeeze(bytes, 'out');
    } else if (text[0] !== 'a') return null;
    let i = 0;
    const read = () => {
      let n = 0, k = 1, b;
      do { if (i >= bytes.length) throw new Error('short'); b = bytes[i++]; n += (b & 127) * k; k *= 128; } while (b & 128);
      return n;
    };
    const len = read();
    if (len > 4 * MAX_NAME || i + len > bytes.length) return null;
    const name = new TextDecoder().decode(bytes.subarray(i, i + len)).slice(0, MAX_NAME);
    i += len;
    const count = read();
    if (!count || count > MAX_NOTES) return null;
    const notes = [];
    let t = 0;
    for (let k = 0; k < count; k++) {
      if (i >= bytes.length) return null;
      const m = bytes[i++];
      t += read();
      const d = read();
      if (m < 21 || m > 108) return null;
      notes.push({ m, t: t / 100, d: Math.max(0.05, d / 100) });
    }
    return { name: name.trim() || 'A song', notes };
  } catch { return null; }
}
