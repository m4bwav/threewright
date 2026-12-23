// Tiny argv parser: positionals, --flag, --key value, --key=value, repeated keys become arrays.
export function parseArgs(argv, { booleans = [] } = {}) {
  const out = { _: [] };
  const bools = new Set(booleans);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { out._.push(...argv.slice(i + 1)); break; }
    if (a.startsWith('--')) {
      let key = a.slice(2), val;
      const eq = key.indexOf('=');
      if (eq >= 0) { val = key.slice(eq + 1); key = key.slice(0, eq); }
      else if (bools.has(key) || i + 1 >= argv.length || argv[i + 1].startsWith('--')) val = true;
      else val = argv[++i];
      key = key.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      if (key in out) out[key] = [].concat(out[key], val);
      else out[key] = val;
    } else out._.push(a);
  }
  return out;
}

/** The known name closest to a mistyped one, or null when nothing is close (a third of the letters may be wrong). */
export function nearest(name, names) {
  const distance = (a, b) => {
    let row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    return row[b.length];
  };
  const best = names.map((n) => [distance(name, n), n]).sort((x, y) => x[0] - y[0])[0];
  return best && best[0] <= Math.max(1, Math.floor(name.length / 3)) ? best[1] : null;
}

export function list(v) {
  if (v === undefined || v === true) return [];
  return [].concat(v).flatMap((s) => String(s).split(',')).map((s) => s.trim()).filter(Boolean);
}

// "expr=a,b,c" -> { lhs: 'expr', values: ['a', 'b', 'c'] }; the last lone = splits (== and != are kept).
export function parseSweep(src) {
  const m = src.match(/^(.*[^=!<>])=(?!=)(.+)$/);
  if (!m || !m[1].trim()) throw new Error(`--sweep needs "<expression>=<v1>,<v2>,...", e.g. "find('knot').material.roughness=0,0.5,1"`);
  return { lhs: m[1].trim(), values: m[2].split(',').map((v) => v.trim()).filter(Boolean) };
}
