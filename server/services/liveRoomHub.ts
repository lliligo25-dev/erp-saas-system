/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'node:crypto';
import type http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';

export type LiveRoomScenario =
  | 'live_commerce'
  | 'elder_care'
  | 'baby_watch'
  | 'personal_shop'
  | 'meeting';

export type LiveParticipantRole = 'host' | 'cohost' | 'viewer';

export interface LiveRoomParticipant {
  peerId: string;
  displayName: string;
  role: LiveParticipantRole;
  joinedAt: string;
  micMuted: boolean;
  camOff: boolean;
}

export interface LiveChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  role: LiveParticipantRole | 'system';
  text: string;
  isOrderPlusOne?: boolean;
  productTitle?: string;
  createdAt: string;
}

export interface LivePinnedProduct {
  id: string;
  title: string;
  price: number;
  note: string;
  imageUrl?: string;
  orderCount: number;
  updatedAt: string;
}

export interface LiveCohostRequest {
  peerId: string;
  displayName: string;
  mediaKind: 'video' | 'audio';
  requestedAt: string;
}

export interface PublicLiveRoomSnapshot {
  roomId: string;
  title: string;
  scenario: LiveRoomScenario;
  hostPeerId: string;
  hostName: string;
  autoApproveCohost: boolean;
  createdAt: string;
  participants: LiveRoomParticipant[];
  cohostRequests: LiveCohostRequest[];
  pinnedProduct: LivePinnedProduct | null;
  chat: LiveChatMessage[];
  likeCount: number;
}

interface ConnectedPeer {
  peerId: string;
  socket: WebSocket;
  displayName: string;
  role: LiveParticipantRole;
  joinedAt: string;
  micMuted: boolean;
  camOff: boolean;
  chatWindowStart: number;
  chatWindowCount: number;
  likeWindowStart: number;
  likeWindowCount: number;
}

interface InternalLiveRoom {
  roomId: string;
  title: string;
  scenario: LiveRoomScenario;
  hostPeerId: string;
  hostToken: string;
  hostName: string;
  autoApproveCohost: boolean;
  createdAt: string;
  peers: Map<string, ConnectedPeer>;
  cohostRequests: Map<string, LiveCohostRequest>;
  pinnedProduct: LivePinnedProduct | null;
  chat: LiveChatMessage[];
  likeCount: number;
  cleanupTimer?: ReturnType<typeof setTimeout>;
}

const ALLOWED_SCENARIOS = new Set<LiveRoomScenario>([
  'live_commerce',
  'elder_care',
  'baby_watch',
  'personal_shop',
  'meeting',
]);

const MAX_ACTIVE_ROOMS = 100;
const MAX_PEERS_PER_ROOM = 40;
const MAX_COHOSTS_PER_ROOM = 4;
const MAX_CHAT_HISTORY = 120;
const MAX_SIGNAL_PAYLOAD_BYTES = 65_536;

const rooms = new Map<string, InternalLiveRoom>();

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

function sanitizeRoomId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (cleaned.length < 4 || cleaned.length > 24) return '';
  return cleaned;
}

function sanitizeImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 300_000) return undefined;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed.replace(/\s+/g, '');
  }
  if (trimmed.length <= 2048) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return trimmed;
      }
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function generateRoomId(): string {
  for (let i = 0; i < 8; i++) {
    const code = `LIVE-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    if (!rooms.has(code)) return code;
  }
  return `LIVE-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function generatePeerId(): string {
  return `peer_${crypto.randomBytes(6).toString('hex')}`;
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function serializeRoom(room: InternalLiveRoom): PublicLiveRoomSnapshot {
  const participants: LiveRoomParticipant[] = Array.from(room.peers.values()).map((p) => ({
    peerId: p.peerId,
    displayName: p.displayName,
    role: p.role,
    joinedAt: p.joinedAt,
    micMuted: p.micMuted,
    camOff: p.camOff,
  }));

  return {
    roomId: room.roomId,
    title: room.title,
    scenario: room.scenario,
    hostPeerId: room.hostPeerId,
    hostName: room.hostName,
    autoApproveCohost: room.autoApproveCohost,
    createdAt: room.createdAt,
    participants,
    cohostRequests: Array.from(room.cohostRequests.values()),
    pinnedProduct: room.pinnedProduct,
    chat: room.chat,
    likeCount: room.likeCount,
  };
}

function broadcastRoom(
  room: InternalLiveRoom,
  payload: Record<string, unknown>,
  excludePeerId?: string
): void {
  const encoded = JSON.stringify(payload);
  for (const peer of room.peers.values()) {
    if (excludePeerId && peer.peerId === excludePeerId) continue;
    if (peer.socket.readyState === WebSocket.OPEN) {
      peer.socket.send(encoded);
    }
  }
}

function pushSystemChat(room: InternalLiveRoom, text: string): LiveChatMessage {
  const msg: LiveChatMessage = {
    id: `sys_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    senderId: 'system',
    senderName: '系統通知',
    role: 'system',
    text,
    createdAt: new Date().toISOString(),
  };
  room.chat.push(msg);
  if (room.chat.length > MAX_CHAT_HISTORY) {
    room.chat = room.chat.slice(-MAX_CHAT_HISTORY);
  }
  broadcastRoom(room, { type: 'chat:message', message: msg });
  return msg;
}

function countActiveCohosts(room: InternalLiveRoom): number {
  let count = 0;
  for (const p of room.peers.values()) {
    if (p.role === 'cohost') count += 1;
  }
  return count;
}

export interface ActiveLiveRoomItem {
  roomId: string;
  title: string;
  scenario: LiveRoomScenario;
  hostName: string;
  participantCount: number;
  cohostCount: number;
  pinnedProduct: LivePinnedProduct | null;
  createdAt: string;
}

export function listActiveLiveRooms(): ActiveLiveRoomItem[] {
  const result: ActiveLiveRoomItem[] = [];
  for (const room of rooms.values()) {
    if (room.peers.size === 0) continue;
    result.push({
      roomId: room.roomId,
      title: room.title,
      scenario: room.scenario,
      hostName: room.hostName,
      participantCount: room.peers.size,
      cohostCount: countActiveCohosts(room),
      pinnedProduct: room.pinnedProduct,
      createdAt: room.createdAt,
    });
  }
  return result;
}

export function getPublicLiveRoomSummary(rawRoomId: string): {
  exists: boolean;
  roomId: string;
  title?: string;
  scenario?: LiveRoomScenario;
  hostName?: string;
  participantCount?: number;
  createdAt?: string;
} {
  const roomId = sanitizeRoomId(rawRoomId);
  if (!roomId) return { exists: false, roomId: '' };
  const room = rooms.get(roomId);
  if (!room) return { exists: false, roomId };
  return {
    exists: true,
    roomId: room.roomId,
    title: room.title,
    scenario: room.scenario,
    hostName: room.hostName,
    participantCount: room.peers.size,
    createdAt: room.createdAt,
  };
}

export function attachLiveRoomWebSocketServer(server: http.Server): WebSocketServer {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 384 * 1024, // 384KB max WS frame (covers thumbnail + SDP safely)
  });

  server.on('upgrade', (request, socket, head) => {
    try {
      const host = request.headers.host || 'localhost';
      const parsed = new URL(request.url || '/', `http://${host}`);
      if (parsed.pathname !== '/ws/live') {
        return; // Let other handlers (if any) ignore or close
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  // Periodic keep-alive ping so mobile 4G/Wi-Fi connections stay open
  const heartbeat = setInterval(() => {
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.ping();
      }
    });
  }, 25_000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  wss.on('connection', (ws) => {
    let activeRoomId: string | null = null;
    let activePeerId: string | null = null;

    const detachFromRoom = () => {
      if (!activeRoomId || !activePeerId) return;
      const room = rooms.get(activeRoomId);
      const leavingPeerId = activePeerId;
      activeRoomId = null;
      activePeerId = null;
      if (!room) return;

      const peer = room.peers.get(leavingPeerId);
      if (!peer) return;
      room.peers.delete(leavingPeerId);
      room.cohostRequests.delete(leavingPeerId);

      broadcastRoom(room, {
        type: 'peer:left',
        peerId: leavingPeerId,
        role: peer.role,
        displayName: peer.displayName,
      });

      if (peer.role === 'host') {
        pushSystemChat(room, `主播「${peer.displayName}」已暫時離開或結束直播`);
        broadcastRoom(room, { type: 'room:host_left', hostPeerId: leavingPeerId });
      } else if (peer.role === 'cohost') {
        pushSystemChat(room, `來賓「${peer.displayName}」已下麥離開視訊對話`);
      }

      broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });

      if (room.peers.size === 0) {
        if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
        room.cleanupTimer = setTimeout(() => {
          const latest = rooms.get(room.roomId);
          if (latest && latest.peers.size === 0) {
            rooms.delete(room.roomId);
          }
        }, 120_000);
      }
    };

    ws.on('close', detachFromRoom);
    ws.on('error', detachFromRoom);

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        const text = typeof rawBuf === 'string' ? rawBuf : rawBuf.toString('utf8');
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
        msg = parsed as Record<string, unknown>;
      } catch {
        return;
      }

      const type = typeof msg.type === 'string' ? msg.type : '';

      // 1. Create a new Live Broadcast / Video Call room as Host
      if (type === 'room:create') {
        detachFromRoom();
        if (rooms.size >= MAX_ACTIVE_ROOMS) {
          // Prune any empty rooms first
          for (const [rid, r] of rooms.entries()) {
            if (r.peers.size === 0) rooms.delete(rid);
          }
          if (rooms.size >= MAX_ACTIVE_ROOMS) {
            sendJson(ws, { type: 'error', message: '目前線上直播間已達上限，請稍後再試' });
            return;
          }
        }

        const requestedId = sanitizeRoomId(msg.roomId);
        let roomId = generateRoomId();
        if (requestedId) {
          const existingRoom = rooms.get(requestedId);
          if (!existingRoom) {
            roomId = requestedId;
          } else if (existingRoom.peers.size === 0) {
            if (existingRoom.cleanupTimer) clearTimeout(existingRoom.cleanupTimer);
            rooms.delete(requestedId);
            roomId = requestedId;
          }
        }
        const rawScenario = typeof msg.scenario === 'string' ? (msg.scenario as LiveRoomScenario) : 'live_commerce';
        const scenario: LiveRoomScenario = ALLOWED_SCENARIOS.has(rawScenario)
          ? rawScenario
          : 'live_commerce';
        const title = sanitizeText(msg.title, 48) || '光匣即時直播與視訊對話間';
        const hostName = sanitizeText(msg.displayName, 24) || '主播';
        const autoApproveCohost =
          typeof msg.autoApproveCohost === 'boolean'
            ? msg.autoApproveCohost
            : scenario === 'elder_care' || scenario === 'baby_watch' || scenario === 'personal_shop' || scenario === 'meeting';

        const peerId = generatePeerId();
        const hostToken = crypto.randomBytes(16).toString('hex');
        const nowIso = new Date().toISOString();

        const hostPeer: ConnectedPeer = {
          peerId,
          socket: ws,
          displayName: hostName,
          role: 'host',
          joinedAt: nowIso,
          micMuted: false,
          camOff: false,
          chatWindowStart: Date.now(),
          chatWindowCount: 0,
          likeWindowStart: Date.now(),
          likeWindowCount: 0,
        };

        const room: InternalLiveRoom = {
          roomId,
          title,
          scenario,
          hostPeerId: peerId,
          hostToken,
          hostName,
          autoApproveCohost,
          createdAt: nowIso,
          peers: new Map([[peerId, hostPeer]]),
          cohostRequests: new Map(),
          pinnedProduct: null,
          likeCount: 0,
          chat: [
            {
              id: `sys_${Date.now()}`,
              senderId: 'system',
              senderName: '系統通知',
              role: 'system',
              text: `直播間「${title}」已開啟！分享 QR Code 或連結即可讓家人、長輩或客人加入觀看與視訊連麥。`,
              createdAt: nowIso,
            },
          ],
        };

        rooms.set(roomId, room);
        activeRoomId = roomId;
        activePeerId = peerId;

        sendJson(ws, {
          type: 'room:created',
          peerId,
          hostToken,
          room: serializeRoom(room),
        });
        return;
      }

      // 2. Join an existing Live Room as Viewer (or Host reconnect with hostToken)
      if (type === 'room:join') {
        detachFromRoom();
        const roomId = sanitizeRoomId(msg.roomId);
        if (!roomId) {
          sendJson(ws, { type: 'error', message: '房號格式不正確，請確認 QR Code 或直播間代碼' });
          return;
        }
        const room = rooms.get(roomId);
        if (!room) {
          sendJson(ws, { type: 'error', message: `找不到直播間 ${roomId}，可能尚未開播或已結束` });
          return;
        }
        if (room.peers.size >= MAX_PEERS_PER_ROOM) {
          sendJson(ws, { type: 'error', message: '此直播間目前人數已滿（上限 40 人）' });
          return;
        }
        if (room.cleanupTimer) {
          clearTimeout(room.cleanupTimer);
          room.cleanupTimer = undefined;
        }

        const displayName = sanitizeText(msg.displayName, 24) || `訪客${Math.floor(100 + Math.random() * 900)}`;
        const providedHostToken = typeof msg.hostToken === 'string' ? msg.hostToken : '';
        const isReconnectingHost =
          Boolean(providedHostToken) &&
          providedHostToken.length === room.hostToken.length &&
          crypto.timingSafeEqual(Buffer.from(providedHostToken), Buffer.from(room.hostToken));

        const peerId = generatePeerId();
        const role: LiveParticipantRole = isReconnectingHost ? 'host' : 'viewer';
        const nowIso = new Date().toISOString();

        if (isReconnectingHost) {
          room.hostPeerId = peerId;
          room.hostName = displayName;
        }

        const peer: ConnectedPeer = {
          peerId,
          socket: ws,
          displayName,
          role,
          joinedAt: nowIso,
          micMuted: false,
          camOff: false,
          chatWindowStart: Date.now(),
          chatWindowCount: 0,
          likeWindowStart: Date.now(),
          likeWindowCount: 0,
        };
        room.peers.set(peerId, peer);
        activeRoomId = roomId;
        activePeerId = peerId;

        sendJson(ws, {
          type: 'room:joined',
          peerId,
          role,
          room: serializeRoom(room),
        });

        broadcastRoom(
          room,
          {
            type: 'peer:joined',
            participant: {
              peerId: peer.peerId,
              displayName: peer.displayName,
              role: peer.role,
              joinedAt: peer.joinedAt,
              micMuted: peer.micMuted,
              camOff: peer.camOff,
            },
          },
          peerId
        );

        pushSystemChat(room, `${displayName} 加入了直播對話間`);
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      // All remaining actions require active membership in a room
      if (!activeRoomId || !activePeerId) return;
      const room = rooms.get(activeRoomId);
      if (!room) return;
      const sender = room.peers.get(activePeerId);
      if (!sender) return;

      // 3. Targeted WebRTC Signaling Relay (SDP Offer / Answer / ICE Candidate)
      if (type === 'webrtc:signal') {
        const targetPeerId = typeof msg.targetPeerId === 'string' ? msg.targetPeerId.trim() : '';
        const signal = msg.signal;
        if (!targetPeerId || !signal || typeof signal !== 'object') return;
        const target = room.peers.get(targetPeerId);
        if (!target) return;

        const serialized = JSON.stringify(signal);
        if (serialized.length > MAX_SIGNAL_PAYLOAD_BYTES) return;

        sendJson(target.socket, {
          type: 'webrtc:signal',
          fromPeerId: sender.peerId,
          fromName: sender.displayName,
          fromRole: sender.role,
          signal,
        });
        return;
      }

      // 4. Real-Time Chat & "+1" Quick Shopping Order
      if (type === 'chat:send') {
        const now = Date.now();
        if (now - sender.chatWindowStart > 5_000) {
          sender.chatWindowStart = now;
          sender.chatWindowCount = 0;
        }
        sender.chatWindowCount += 1;
        if (sender.chatWindowCount > 12) {
          sendJson(ws, { type: 'error', message: '發送訊息太快了，請稍候一下再試' });
          return;
        }

        const isOrderPlusOne = Boolean(msg.isOrderPlusOne);
        const text = sanitizeText(msg.text, 240);
        if (!text && !isOrderPlusOne) return;

        let finalText = text;
        let productTitle: string | undefined;
        if (isOrderPlusOne && room.pinnedProduct) {
          room.pinnedProduct = {
            ...room.pinnedProduct,
            orderCount: room.pinnedProduct.orderCount + 1,
          };
          productTitle = room.pinnedProduct.title;
          if (!finalText) {
            finalText = `+1 我要「${room.pinnedProduct.title}」（NT$ ${room.pinnedProduct.price}）`;
          }
          broadcastRoom(room, { type: 'product:pinned', product: room.pinnedProduct });
        }

        const chatMsg: LiveChatMessage = {
          id: `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
          senderId: sender.peerId,
          senderName: sender.displayName,
          role: sender.role,
          text: finalText,
          isOrderPlusOne,
          productTitle,
          createdAt: new Date().toISOString(),
        };
        room.chat.push(chatMsg);
        if (room.chat.length > MAX_CHAT_HISTORY) {
          room.chat = room.chat.slice(-MAX_CHAT_HISTORY);
        }
        broadcastRoom(room, { type: 'chat:message', message: chatMsg });
        return;
      }

      // 5. Viewer Requests Two-Way Video/Audio Co-Host (申請連麥視訊對話)
      if (type === 'cohost:request') {
        if (sender.role !== 'viewer') return;
        const mediaKind = msg.mediaKind === 'audio' ? 'audio' : 'video';

        if (room.autoApproveCohost && countActiveCohosts(room) < MAX_COHOSTS_PER_ROOM) {
          sender.role = 'cohost';
          room.cohostRequests.delete(sender.peerId);
          sendJson(sender.socket, { type: 'cohost:approved', mediaKind });
          pushSystemChat(
            room,
            `「${sender.displayName}」已開啟${mediaKind === 'video' ? '視訊' : '語音'}連麥對話`
          );
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
          return;
        }

        const req: LiveCohostRequest = {
          peerId: sender.peerId,
          displayName: sender.displayName,
          mediaKind,
          requestedAt: new Date().toISOString(),
        };
        room.cohostRequests.set(sender.peerId, req);
        pushSystemChat(
          room,
          `「${sender.displayName}」申請${mediaKind === 'video' ? '視訊' : '語音'}連麥對話，等待主播同意`
        );
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      // 6. Co-host Leaves Stage Voluntarily (來賓主動下麥)
      if (type === 'cohost:leave') {
        if (sender.role === 'cohost') {
          sender.role = 'viewer';
          sender.micMuted = false;
          sender.camOff = false;
          pushSystemChat(room, `「${sender.displayName}」已結束連麥，回到觀看席`);
          broadcastRoom(room, { type: 'cohost:ended', peerId: sender.peerId });
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        } else {
          room.cohostRequests.delete(sender.peerId);
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        }
        return;
      }

      // 7. Participant Mic/Camera Status Sync
      if (type === 'media:state') {
        if (typeof msg.micMuted === 'boolean') sender.micMuted = msg.micMuted;
        if (typeof msg.camOff === 'boolean') sender.camOff = msg.camOff;
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      // 8. Real-Time Floating Heart / Like Burst (rate-limited per peer)
      if (type === 'like:burst') {
        const now = Date.now();
        if (now - sender.likeWindowStart > 3_000) {
          sender.likeWindowStart = now;
          sender.likeWindowCount = 0;
        }
        if (sender.likeWindowCount >= 18) return;
        const rawCount = Number(msg.count);
        const count = Number.isFinite(rawCount) ? Math.max(1, Math.min(5, Math.round(rawCount))) : 1;
        sender.likeWindowCount += count;
        room.likeCount += count;
        broadcastRoom(room, {
          type: 'like:burst',
          peerId: sender.peerId,
          senderName: sender.displayName,
          count,
          totalLikes: room.likeCount,
        });
        return;
      }

      // === Host-Only Authoritative Controls ===
      const isHost = sender.role === 'host' && sender.peerId === room.hostPeerId;
      if (!isHost) return;

      if (type === 'cohost:approve') {
        const targetPeerId = typeof msg.targetPeerId === 'string' ? msg.targetPeerId.trim() : '';
        const target = room.peers.get(targetPeerId);
        if (!target || target.role !== 'viewer') return;
        if (countActiveCohosts(room) >= MAX_COHOSTS_PER_ROOM) {
          sendJson(ws, {
            type: 'error',
            message: `最多同時支援 ${MAX_COHOSTS_PER_ROOM} 位來賓開鏡頭連麥，請先請一位下麥`,
          });
          return;
        }
        const pending = room.cohostRequests.get(targetPeerId);
        const mediaKind = pending?.mediaKind === 'audio' ? 'audio' : 'video';
        room.cohostRequests.delete(targetPeerId);
        target.role = 'cohost';
        sendJson(target.socket, { type: 'cohost:approved', mediaKind });
        pushSystemChat(room, `主播已同意「${target.displayName}」上麥視訊對話！`);
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'cohost:reject') {
        const targetPeerId = typeof msg.targetPeerId === 'string' ? msg.targetPeerId.trim() : '';
        const target = room.peers.get(targetPeerId);
        room.cohostRequests.delete(targetPeerId);
        if (target) {
          sendJson(target.socket, { type: 'cohost:rejected' });
        }
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'cohost:revoke') {
        const targetPeerId = typeof msg.targetPeerId === 'string' ? msg.targetPeerId.trim() : '';
        const target = room.peers.get(targetPeerId);
        if (!target || target.role !== 'cohost') return;
        target.role = 'viewer';
        sendJson(target.socket, { type: 'cohost:revoked' });
        broadcastRoom(room, { type: 'cohost:ended', peerId: target.peerId });
        pushSystemChat(room, `主播已結束「${target.displayName}」的連麥通話`);
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'product:pin') {
        if (msg.product === null) {
          room.pinnedProduct = null;
          broadcastRoom(room, { type: 'product:pinned', product: null });
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
          return;
        }
        const rawProd = (msg.product || {}) as Record<string, unknown>;
        const title = sanitizeText(rawProd.title, 60);
        if (!title) return;
        const price = Math.max(0, Math.min(1_000_000, Number(rawProd.price) || 0));
        const note = sanitizeText(rawProd.note, 120);
        const imageUrl = sanitizeImageUrl(rawProd.imageUrl);
        room.pinnedProduct = {
          id: `prod_${Date.now()}`,
          title,
          price,
          note,
          imageUrl,
          orderCount: 0,
          updatedAt: new Date().toISOString(),
        };
        pushSystemChat(room, `主播上架精選推薦：「${title}」NT$ ${price}，點「我要 +1」即可喊單！`);
        broadcastRoom(room, { type: 'product:pinned', product: room.pinnedProduct });
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'room:settings') {
        if (typeof msg.autoApproveCohost === 'boolean') {
          room.autoApproveCohost = msg.autoApproveCohost;
        }
        if (typeof msg.title === 'string') {
          const cleanTitle = sanitizeText(msg.title, 48);
          if (cleanTitle) room.title = cleanTitle;
        }
        if (typeof msg.scenario === 'string' && ALLOWED_SCENARIOS.has(msg.scenario as LiveRoomScenario)) {
          room.scenario = msg.scenario as LiveRoomScenario;
        }
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'room:end') {
        broadcastRoom(room, { type: 'room:ended', reason: '主播已結束本次直播與視訊對話' });
        rooms.delete(room.roomId);
        activeRoomId = null;
        activePeerId = null;
      }
    });
  });

  return wss;
}
