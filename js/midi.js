// A MIDI keyboard, or a digital piano with a USB port: its keys, pressed
// and let go, and how hard, as they come (the Web MIDI API: Chrome, Edge,
// Firefox; not Safari, so not an iPad).  Only listened to: nothing's sent
// to it, and nothing it plays leaves the device.

export const midiHere = () => !!navigator.requestMIDIAccess;
// Allowed before, so it can be used without asking (or without a prompt out of nowhere).
export async function midiAllowed() {
  try { return midiHere() && (await navigator.permissions.query({ name: 'midi' })).state === 'granted'; } catch { return false; }
}

// Its own name, without its ports' numbers: "Keystation 61 MK3 MIDI 1" and
// "MIDIIN2 (Keystation 61 MK3)" are both the Keystation 61 MK3.
export const midiName = port => {
  let n = (port.name || 'MIDI keyboard').replace(/^MIDIIN\d+ \((.*)\)$/, '$1').replace(/\s+\d+:\d+$/, '');
  const [a, b] = n.split(':');   // ("Name:Name MIDI 1 20:0", on Linux)
  if (b) n = b.trim().startsWith(a.trim()) ? b : a;
  return n.trim().replace(/\s+(MIDI|Port)(\s+(In|Out))?\s*-?\d*$/i, '').trim() || 'MIDI keyboard';
};

// on(midi, velocity 0..1), off(midi), changed(names) as keyboards come and go.
export async function openMidi({ on, off, changed }) {
  const access = await navigator.requestMIDIAccess();
  const down = new Map(), kept = new Map();   // port → its keys held; and those let go with its pedal down
  const set = (map, id) => map.get(id) || map.set(id, new Set()).get(id);
  const pedal = new Set();
  const lift = id => {
    pedal.delete(id);
    for (const m of [...set(kept, id)]) { set(kept, id).delete(m); off(m); }
  };
  const message = id => ({ data }) => {
    const [status, a, b] = data, kind = status & 0xf0;
    if (kind === 0x90 && b > 0) {
      // (Struck again, still ringing by the pedal: a new note.)
      if (set(kept, id).delete(a) || set(down, id).has(a)) off(a);
      set(down, id).add(a);
      on(a, b / 127);
    } else if (kind === 0x80 || kind === 0x90) {
      if (!set(down, id).delete(a)) return;
      if (pedal.has(id)) set(kept, id).add(a); else off(a);
    } else if (kind === 0xb0 && a === 64) {   // the sustain pedal
      if (b >= 64) pedal.add(id); else lift(id);
    }
  };
  const refresh = () => {
    // A keyboard's first port only: its others are for its buttons, which
    // some send as notes.  (Linux's own "Midi Through" isn't a keyboard.)
    const first = new Map();
    for (const port of access.inputs.values()) {
      const name = midiName(port);
      if (port.state === 'connected' && !/^midi through/i.test(name) && !first.has(name)) first.set(name, port);
    }
    const ids = new Set([...first.values()].map(p => p.id));
    for (const port of access.inputs.values()) port.onmidimessage = ids.has(port.id) ? message(port.id) : null;
    // (Unplugged with keys held: let go.)
    for (const id of new Set([...down.keys(), ...kept.keys()])) {
      if (ids.has(id)) continue;
      for (const m of set(down, id)) off(m);
      set(down, id).clear();
      lift(id);
    }
    changed([...first.keys()]);
  };
  access.onstatechange = refresh;
  refresh();
}
