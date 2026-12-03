// Section 7.6 save file: "HEXF" | u16 version | u32 payloadLen | u64 xxhash64(payload) | payload.
// Deviation D5: payload is canonical UTF-8 JSON instead of MessagePack (zero dependencies). No floats are stored.
import { xxh64, canonicalJson } from '../core/hash.js';
                                                  

                                                                                                                                                                                                                                                              
const MAGIC = [0x48, 0x45, 0x58, 0x46];

export function encodeSave(save          )             {
  const payload = new TextEncoder().encode(canonicalJson(save));
  const out = new Uint8Array(18 + payload.length); const dv = new DataView(out.buffer);
  out.set(MAGIC, 0); dv.setUint16(4, 1, true); dv.setUint32(6, payload.length, true);
  dv.setBigUint64(10, xxh64(payload), true); out.set(payload, 18);
  return out;
}
export function decodeSave(bytes            )           {
  if (bytes.length < 18 || MAGIC.some((b, i) => bytes[i] !== b)) throw new Error('E_SAVE_MAGIC');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint16(4, true) !== 1) throw new Error('E_SAVE_VERSION');
  const len = dv.getUint32(6, true);
  if (bytes.length !== 18 + len) throw new Error('E_SAVE_LENGTH');
  const payload = bytes.subarray(18);
  if (dv.getBigUint64(10, true) !== xxh64(payload)) throw new Error('E_SAVE_CHECKSUM');
  const save = JSON.parse(new TextDecoder().decode(payload))            ;
  if (save.schemaVersion !== 1) throw new Error('E_SAVE_SCHEMA');
  return save;
}
