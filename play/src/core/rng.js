// SplitMix64 on BigInt: identical output on every JS engine.
const M = 0xFFFFFFFFFFFFFFFFn;
export function splitmix64(x        )         {
  let z = (x + 0x9E3779B97F4A7C15n) & M;
  z = ((z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n) & M;
  z = ((z ^ (z >> 27n)) * 0x94D049BB133111EBn) & M;
  return (z ^ (z >> 31n)) & M;
}
export class Rng {
  state        ;
  constructor(seed                          ) { this.state = toSeed(seed); }
  nextU64()         { this.state = (this.state + 0x9E3779B97F4A7C15n) & M; return splitmix64(this.state); }
  /** Uniform integer in [0, n). */
  next(n        )         { return Number(this.nextU64() % BigInt(n)); }
  pick   (arr              )    { return arr[this.next(arr.length)]; }
  shuffle   (arr     )      { for (let i = arr.length - 1; i > 0; i--) { const j = this.next(i + 1); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
}
/** Numeric strings map to their value; any other string is FNV-1a hashed (deterministic). */
export function toSeed(seed                          )         {
  if (typeof seed === 'string' && !/^[0-9]+$/.test(seed)) {
    let h = 0xCBF29CE484222325n;
    for (let i = 0; i < seed.length; i++) { h ^= BigInt(seed.charCodeAt(i)); h = (h * 0x100000001B3n) & M; }
    return h;
  }
  return BigInt(seed) & M;
}
export function deriveSeed(seed                          , salt        )         { return splitmix64((toSeed(seed) ^ BigInt(salt) * 0x9E3779B97F4A7C15n) & M); }
