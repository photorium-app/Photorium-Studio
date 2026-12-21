/**
 * Photorium Real-Time CRDT Collaborative Synchronization Server
 * Manages live multi-device edit rooms, conflict-free state merging,
 * Server-Sent Events (SSE) event streams, and SQLite persistence.
 */

import express from 'express';
import { db } from './db.js';
import {
  CrdtEditState,
  CrdtRegister,
  mergeCrdtEditStates,
  crdtToPlainEdits,
  plainEditsToCrdt,
} from '../src/platform/crdtSync.js';

interface ClientConnection {
  clientId: string;
  res: express.Response;
  photoId: string;
}

// In-memory cache of active photo CRDT states: photoId -> CrdtEditState
const activePhotoStates = new Map<string, CrdtEditState>();

// Active connections grouped by photoId: photoId -> Set<ClientConnection>
const activeRooms = new Map<string, Set<ClientConnection>>();

// Ensure SQLite table for CRDT document persistence
try {
  db.exec(`
    CREATE TABLE IF NOT EXISTS crdt_documents (
      photo_id TEXT PRIMARY KEY,
      state_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
} catch (e) {
  console.warn('[crdtServer] SQLite table init notice:', e);
}

function loadPhotoCrdtState(photoId: string): CrdtEditState {
  if (activePhotoStates.has(photoId)) {
    return activePhotoStates.get(photoId)!;
  }

  try {
    const row = db.prepare('SELECT state_json FROM crdt_documents WHERE photo_id = ?').get(photoId) as
      | { state_json: string }
      | undefined;
    if (row && row.state_json) {
      const state = JSON.parse(row.state_json) as CrdtEditState;
      activePhotoStates.set(photoId, state);
      return state;
    }
  } catch (err) {
    console.error(`[crdtServer] Failed reading CRDT state for ${photoId}:`, err);
  }

  // Fallback: check legacy photo edit in photos table
  const numId = Number(photoId);
  if (!isNaN(numId)) {
    try {
      const photoRow = db.prepare('SELECT edit, rating, flag FROM photos WHERE id = ?').get(numId) as
        | { edit: string; rating: number; flag: string }
        | undefined;
      if (photoRow) {
        let edits: Record<string, any> = {};
        if (photoRow.edit) {
          try {
            edits = JSON.parse(photoRow.edit);
          } catch {}
        }
        if (photoRow.rating !== undefined) edits.rating = photoRow.rating;
        if (photoRow.flag !== undefined) edits.flag = photoRow.flag;

        const crdt = plainEditsToCrdt(edits, 'server-init', Date.now());
        activePhotoStates.set(photoId, crdt);
        return crdt;
      }
    } catch {}
  }

  const empty: CrdtEditState = {};
  activePhotoStates.set(photoId, empty);
  return empty;
}

function savePhotoCrdtState(photoId: string, state: CrdtEditState): void {
  activePhotoStates.set(photoId, state);
  try {
    const json = JSON.stringify(state);
    db.prepare(`
      INSERT INTO crdt_documents (photo_id, state_json, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(photo_id) DO UPDATE SET
        state_json = excluded.state_json,
        updated_at = excluded.updated_at
    `).run(photoId, json, Date.now());

    // Also sync plain edits back to legacy photos table if numeric ID
    const numId = Number(photoId);
    if (!isNaN(numId)) {
      const plain = crdtToPlainEdits(state);
      const rating = typeof plain.rating === 'number' ? plain.rating : 0;
      const flag = typeof plain.flag === 'string' ? plain.flag : 'none';
      delete plain.rating;
      delete plain.flag;
      db.prepare('UPDATE photos SET edit = ?, rating = ?, flag = ? WHERE id = ?').run(
        JSON.stringify(plain),
        rating,
        flag,
        numId
      );
    }
  } catch (err) {
    console.error(`[crdtServer] Failed saving CRDT state for ${photoId}:`, err);
  }
}

export function registerCrdtRoutes(app: express.Express): void {
  /**
   * GET /api/sync/stream
   * Server-Sent Events (SSE) connection for real-time collaborative photo editing.
   */
  app.get('/api/sync/stream', (req, res) => {
    const photoId = String(req.query.photoId || 'default');
    const clientId = String(req.query.clientId || `client-${Date.now()}`);

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    });

    const conn: ClientConnection = { clientId, res, photoId };
    if (!activeRooms.has(photoId)) {
      activeRooms.set(photoId, new Set());
    }
    const room = activeRooms.get(photoId)!;
    room.add(conn);

    // Send initial snapshot
    const currentState = loadPhotoCrdtState(photoId);
    res.write(
      `event: init\ndata: ${JSON.stringify({
        photoId,
        state: currentState,
        clientCount: room.size,
      })}\n\n`
    );

    // Broadcast room member count update
    broadcastRoomStats(photoId);

    // Keepalive heartbeat every 15s
    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
      }
    }, 15000);

    req.on('close', () => {
      clearInterval(heartbeat);
      room.delete(conn);
      if (room.size === 0) {
        activeRooms.delete(photoId);
      } else {
        broadcastRoomStats(photoId);
      }
    });
  });

  /**
   * POST /api/sync/delta
   * Submits slider or metadata edit deltas to the authoritative state.
   */
  app.post('/api/sync/delta', (req, res) => {
    const { photoId, delta, clientId } = req.body as {
      photoId: string;
      delta: Record<string, CrdtRegister>;
      clientId: string;
    };

    if (!photoId || !delta) {
      res.status(400).json({ error: 'Missing photoId or delta payload' });
      return;
    }

    const current = loadPhotoCrdtState(photoId);
    const updated = mergeCrdtEditStates(current, delta);
    savePhotoCrdtState(photoId, updated);

    // Broadcast delta to other connected clients in room
    const room = activeRooms.get(photoId);
    if (room && room.size > 0) {
      const msg = `event: delta\ndata: ${JSON.stringify({
        photoId,
        delta,
        senderId: clientId,
      })}\n\n`;

      for (const client of room) {
        if (client.clientId !== clientId) {
          try {
            client.res.write(msg);
          } catch {}
        }
      }
    }

    res.json({
      success: true,
      activeClients: room ? room.size : 0,
      state: updated,
    });
  });

  /**
   * GET /api/sync/state/:photoId
   * Retrieves full CRDT state and peer count.
   */
  app.get('/api/sync/state/:photoId', (req, res) => {
    const photoId = req.params.photoId;
    const state = loadPhotoCrdtState(photoId);
    const room = activeRooms.get(photoId);
    res.json({
      photoId,
      state,
      plain: crdtToPlainEdits(state),
      connectedDevices: room ? room.size : 0,
    });
  });
}

function broadcastRoomStats(photoId: string): void {
  const room = activeRooms.get(photoId);
  if (!room) return;
  const msg = `event: peers\ndata: ${JSON.stringify({
    photoId,
    clientCount: room.size,
  })}\n\n`;
  for (const client of room) {
    try {
      client.res.write(msg);
    } catch {}
  }
}
