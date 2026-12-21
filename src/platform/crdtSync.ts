/**
 * Photorium CRDT Slider-Level Delta Synchronization Engine (P2)
 * Provides conflict-free replicated data types for concurrent multi-device photo edits.
 * Merges slider adjustments, flags, ratings, and color grades without last-write-wins data loss.
 */

export interface CrdtRegister<T = any> {
  value: T;
  timestamp: number;
  clientId: string;
}

export type CrdtEditState = Record<string, CrdtRegister>;

export interface CrdtPhotoDocument {
  photoId: string;
  fields: CrdtEditState;
  vectorClock: Record<string, number>;
  updatedAt: number;
}

/**
 * Creates a CRDT register with timestamp and client identifier.
 */
export function createRegister<T>(value: T, clientId: string, timestamp = Date.now()): CrdtRegister<T> {
  return {
    value,
    timestamp,
    clientId,
  };
}

/**
 * Resolves conflict between two registers using Last-Write-Wins (LWW) with deterministic tie-breaking.
 */
export function resolveRegisterConflict<T>(a: CrdtRegister<T>, b: CrdtRegister<T>): CrdtRegister<T> {
  if (a.timestamp > b.timestamp) return a;
  if (b.timestamp > a.timestamp) return b;
  // Deterministic tie-break using lexical comparison of clientId
  return a.clientId >= b.clientId ? a : b;
}

/**
 * Merges two CRDT edit states key-by-key.
 * Guarantees commutativity: merge(A, B) === merge(B, A).
 * Guarantees associativity: merge(A, merge(B, C)) === merge(merge(A, B), C).
 * Guarantees idempotency: merge(A, A) === A.
 */
export function mergeCrdtEditStates(local: CrdtEditState, remote: CrdtEditState): CrdtEditState {
  const merged: CrdtEditState = {};
  const allKeys = new Set([...Object.keys(local), ...Object.keys(remote)]);

  for (const key of allKeys) {
    const regLocal = local[key];
    const regRemote = remote[key];

    if (regLocal && regRemote) {
      merged[key] = resolveRegisterConflict(regLocal, regRemote);
    } else if (regLocal) {
      merged[key] = regLocal;
    } else if (regRemote) {
      merged[key] = regRemote;
    }
  }

  return merged;
}

/**
 * Converts a plain photo edits dictionary into a CRDT state.
 */
export function plainEditsToCrdt(
  edits: Record<string, any>,
  clientId: string,
  baseTimestamp = Date.now()
): CrdtEditState {
  const crdt: CrdtEditState = {};
  for (const [k, v] of Object.entries(edits)) {
    crdt[k] = createRegister(v, clientId, baseTimestamp);
  }
  return crdt;
}

/**
 * Extracts a flat values dictionary from a CRDT state for rendering.
 */
export function crdtToPlainEdits(crdt: CrdtEditState): Record<string, any> {
  const plain: Record<string, any> = {};
  for (const [k, reg] of Object.entries(crdt)) {
    plain[k] = reg.value;
  }
  return plain;
}

/**
 * Computes delta diff containing only changed registers since a known timestamp.
 */
export function computeCrdtDelta(current: CrdtEditState, sinceTimestamp = 0): CrdtEditState {
  const delta: CrdtEditState = {};
  for (const [k, reg] of Object.entries(current)) {
    if (reg.timestamp > sinceTimestamp) {
      delta[k] = reg;
    }
  }
  return delta;
}
