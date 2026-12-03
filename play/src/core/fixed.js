// Fixed-point helpers. This is the ONLY file in src/core allowed to use '/'.
export const MULT = 100;
export function div(a        , b        )         { return Math.floor(a / b); }
export function mulDiv(a        , b        , d        )         { return Math.floor((a * b) / d); }
export function roundDiv(n        , d        )         { return Math.floor((2 * n + d) / (2 * d)); }
