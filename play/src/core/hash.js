// xxHash64 (BigInt) + canonical JSON, used for stateHash, packet checksum and save files.
const M = 0xFFFFFFFFFFFFFFFFn;
const P1 = 11400714785074694791n, P2 = 14029467366897019727n, P3 = 1609587929392839161n, P4 = 9650029242287828579n, P5 = 2870177450012600261n;
function rotl(x        , r        )         { return ((x << r) | (x >> (64n - r))) & M; }
function u64(b            , i        )         { let v = 0n; for (let k = 7; k >= 0; k--) v = (v << 8n) | BigInt(b[i + k]); return v; }
function u32(b            , i        )         { return BigInt(b[i] | (b[i + 1] << 8) | (b[i + 2] << 16)) + (BigInt(b[i + 3]) << 24n); }
function round(acc        , input        )         { acc = (acc + input * P2) & M; acc = rotl(acc, 31n); return (acc * P1) & M; }
function merge(acc        , val        )         { acc ^= round(0n, val); return (acc * P1 + P4) & M; }
export function xxh64(bytes            , seed         = 0n)         {
  const len = bytes.length; let i = 0; let h        ;
  if (len >= 32) {
    let v1 = (seed + P1 + P2) & M, v2 = (seed + P2) & M, v3 = seed & M, v4 = (seed - P1) & M;
    while (i <= len - 32) { v1 = round(v1, u64(bytes, i)); v2 = round(v2, u64(bytes, i + 8)); v3 = round(v3, u64(bytes, i + 16)); v4 = round(v4, u64(bytes, i + 24)); i += 32; }
    h = (rotl(v1, 1n) + rotl(v2, 7n) + rotl(v3, 12n) + rotl(v4, 18n)) & M;
    h = merge(h, v1); h = merge(h, v2); h = merge(h, v3); h = merge(h, v4);
  } else h = (seed + P5) & M;
  h = (h + BigInt(len)) & M;
  while (i <= len - 8) { h ^= round(0n, u64(bytes, i)); h = (rotl(h, 27n) * P1 + P4) & M; i += 8; }
  if (i <= len - 4) { h ^= (u32(bytes, i) * P1) & M; h = (rotl(h, 23n) * P2 + P3) & M; i += 4; }
  while (i < len) { h ^= (BigInt(bytes[i]) * P5) & M; h = (rotl(h, 11n) * P1) & M; i++; }
  h ^= h >> 33n; h = (h * P2) & M; h ^= h >> 29n; h = (h * P3) & M; h ^= h >> 32n;
  return h;
}
export function canonicalJson(v         )         {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canonicalJson).join(',') + ']';
  const o = v                           ;
  return '{' + Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canonicalJson(o[k])).join(',') + '}';
}
export function hashHex(v         )         { return xxh64(new TextEncoder().encode(canonicalJson(v))).toString(16).padStart(16, '0'); }
