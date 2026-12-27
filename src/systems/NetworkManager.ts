import Peer, { DataConnection } from 'peerjs';
import { NetMessage } from '../types/game';

export type NetMode = 'solo' | 'host' | 'client';

export interface NetworkCallbacks {
  onMessage: (msg: NetMessage, fromId: string) => void;
  onPeerConnected: (peerId: string) => void;
  onPeerDisconnected: (peerId: string) => void;
  onStatusChange: (status: string) => void;
}

/**
 * Abstraction layer for multiplayer networking.
 * MVP uses PeerJS (WebRTC P2P host-authoritative).
 * Can be swapped later with WebSocket / Colyseus / Cloud Run backend.
 */
export class NetworkManager {
  mode: NetMode = 'solo';
  roomCode = '';
  localId = 'local-player';
  private peer: Peer | null = null;
  private connections = new Map<string, DataConnection>();
  private hostConn: DataConnection | null = null;
  private callbacks: NetworkCallbacks;

  constructor(callbacks: NetworkCallbacks) {
    this.callbacks = callbacks;
  }

  getConnectedCount(): number {
    if (this.mode === 'host') return this.connections.size + 1;
    if (this.mode === 'client') return this.hostConn?.open ? 2 : 1;
    return 1;
  }

  startSolo(): void {
    this.disconnect();
    this.mode = 'solo';
    this.roomCode = '';
    this.localId = 'local-player';
    this.callbacks.onStatusChange('單人模式');
  }

  async hostRoom(): Promise<string> {
    this.disconnect();
    const code = this.generateRoomCode();
    const peerId = `zcity-room-${code}`;
    this.mode = 'host';
    this.roomCode = code;
    this.callbacks.onStatusChange('建立房間中...');

    return new Promise((resolve, reject) => {
      const peer = new Peer(peerId);
      this.peer = peer;

      peer.on('open', (id) => {
        this.localId = id;
        this.callbacks.onStatusChange(`房號：${code}`);
        resolve(code);
      });

      peer.on('connection', (conn) => {
        if (this.connections.size >= 3) {
          conn.close();
          return;
        }
        conn.on('open', () => {
          this.connections.set(conn.peer, conn);
          this.callbacks.onPeerConnected(conn.peer);
        });
        conn.on('data', (data) => {
          const msg = data as NetMessage;
          this.callbacks.onMessage(msg, conn.peer);
          // Relay player updates / picks / structures to other clients
          if (msg.type === 'player_update' || msg.type === 'loot_pick' || msg.type === 'structure_place' || msg.type === 'broadcast_trigger' || msg.type === 'revive_player') {
            this.broadcastExcept(msg, conn.peer);
          }
        });
        conn.on('close', () => {
          this.connections.delete(conn.peer);
          this.callbacks.onPeerDisconnected(conn.peer);
        });
      });

      peer.on('error', (err) => {
        this.callbacks.onStatusChange(`連線錯誤：${err.type}`);
        reject(err);
      });
    });
  }

  async joinRoom(rawCode: string): Promise<void> {
    this.disconnect();
    const code = rawCode.trim().toUpperCase();
    const hostPeerId = `zcity-room-${code}`;
    this.mode = 'client';
    this.roomCode = code;
    this.callbacks.onStatusChange(`連線至 ${code}...`);

    return new Promise((resolve, reject) => {
      const peer = new Peer();
      this.peer = peer;

      peer.on('open', (id) => {
        this.localId = id;
        const conn = peer.connect(hostPeerId, { reliable: true });
        this.hostConn = conn;

        conn.on('open', () => {
          this.callbacks.onStatusChange(`已加入房號：${code}`);
          this.callbacks.onPeerConnected(hostPeerId);
          resolve();
        });
        conn.on('data', (data) => {
          this.callbacks.onMessage(data as NetMessage, hostPeerId);
        });
        conn.on('close', () => {
          this.callbacks.onStatusChange('與房主斷線');
          this.callbacks.onPeerDisconnected(hostPeerId);
        });
        conn.on('error', (err) => {
          reject(err);
        });
      });

      peer.on('error', (err) => {
        this.callbacks.onStatusChange(`加入失敗：${err.type}`);
        reject(err);
      });
    });
  }

  send(msg: NetMessage): void {
    if (this.mode === 'host') {
      this.broadcastExcept(msg);
    } else if (this.mode === 'client' && this.hostConn?.open) {
      this.hostConn.send(msg);
    }
  }

  sendTo(peerId: string, msg: NetMessage): void {
    const conn = this.connections.get(peerId);
    if (conn?.open) conn.send(msg);
  }

  private broadcastExcept(msg: NetMessage, exceptId?: string): void {
    for (const [id, conn] of this.connections.entries()) {
      if (id === exceptId) continue;
      if (conn.open) conn.send(msg);
    }
  }

  disconnect(): void {
    for (const conn of this.connections.values()) {
      conn.close();
    }
    this.connections.clear();
    if (this.hostConn) {
      this.hostConn.close();
      this.hostConn = null;
    }
    if (this.peer) {
      this.peer.destroy();
      this.peer = null;
    }
  }

  private generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 5; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }
}
