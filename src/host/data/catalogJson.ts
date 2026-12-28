/**
 * How artifacts are turned into JSON on disk, and read back.
 *
 * `JSON.stringify` writes a typed array as an object keyed by position
 * (`{"0":5,"1":2}`), which has no `length` and is no longer a list to anyone
 * who reads it. Both built-in directly-follows miners return typed arrays, so
 * their graphs worked until the workspace was reopened and then showed
 * "No result yet".
 */
import type { Artifact } from '../artifact/types';

const plainArrays = (_key: string, value: unknown) =>
  ArrayBuffer.isView(value) && !(value instanceof DataView) ? Array.from(value as Uint32Array) : value;

export function toJson(value: unknown, indent?: number): string {
  return JSON.stringify(value, plainArrays, indent);
}

const DFG_ARRAYS = ['edges', 'starts', 'ends', 'counts'];

/**
 * Restores the arrays of a directly-follows graph saved before `toJson`.
 *
 * Limited to the DFG's own fields: in another payload an object with numeric
 * keys may be exactly what its author meant. Repairs in place.
 */
export function repairArtifact<T extends Artifact>(artifact: T): T {
  if (artifact?.type !== 'DFG' || artifact.storage?.kind !== 'inline') return artifact;
  let payload: any = artifact.storage.value;
  // Older sessions could store the action executor's `{ result }` envelope.
  for (let depth = 0; depth < 4 && payload?.result; depth++) payload = payload.result;
  if (!payload || typeof payload !== 'object') return artifact;
  for (const field of DFG_ARRAYS) {
    const saved = payload[field];
    if (!saved || typeof saved !== 'object' || Array.isArray(saved) || ArrayBuffer.isView(saved)) continue;
    payload[field] = Array.from({ length: Object.keys(saved).length }, (_, i) => saved[i]);
  }
  return artifact;
}
