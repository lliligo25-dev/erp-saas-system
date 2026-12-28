/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'node:crypto';
import type http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { resolveEffectiveSfuEngine, type LiveSfuEngine } from './liveSfuProviders.ts';
import { liveSubscriptionStore } from './liveSubscriptionStore.ts';

export type LiveRoomScenario =
  | 'live_commerce'
  | 'elder_care'
  | 'baby_watch'
  | 'personal_shop'
  | 'meeting'
  | 'event_theater';

export type LiveBroadcastMode = 'webrtc' | 'youtube_theater';

export interface LiveEventCheckIn {
  peerId: string;
  displayName: string;
  checkedInAt: string;
}

export type LiveParticipantRole = 'host' | 'cohost' | 'viewer';

export interface CloudflarePeerTrackBundle {
  sessionId: string;
  tracks: Array<{ trackName: string; kind: 'audio' | 'video' }>;
}

export interface LiveRoomParticipant {
  peerId: string;
  displayName: string;
  role: LiveParticipantRole;
  joinedAt: string;
  micMuted: boolean;
  camOff: boolean;
  cameraLabel?: string;
  featuredItemTitle?: string;
  featuredItemPrice?: number;
  featuredItemStock?: string;
  referralCode?: string;
  cardOrderCount?: number;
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
  broadcastMode: LiveBroadcastMode;
  youtubeVideoId: string | null;
  eventTypeLabel: string;
  disableCohost: boolean;
  checkedInUsers: LiveEventCheckIn[];
  sfuEngine: LiveSfuEngine;
  hostPeerId: string;
  hostName: string;
  autoApproveCohost: boolean;
  createdAt: string;
  participants: LiveRoomParticipant[];
  cohostRequests: LiveCohostRequest[];
  pinnedProduct: LivePinnedProduct | null;
  chat: LiveChatMessage[];
  likeCount: number;
  cloudflareTracks: Record<string, CloudflarePeerTrackBundle>;
}

interface ConnectedPeer {
  peerId: string;
  socket: WebSocket;
  displayName: string;
  role: LiveParticipantRole;
  isHqSupervisor?: boolean;
  joinedAt: string;
  micMuted: boolean;
  camOff: boolean;
  cameraLabel: string;
  featuredItemTitle: string;
  featuredItemPrice: number;
  featuredItemStock: string;
  referralCode: string;
  cardOrderCount: number;
  chatWindowStart: number;
  chatWindowCount: number;
  likeWindowStart: number;
  likeWindowCount: number;
}

interface InternalLiveRoom {
  roomId: string;
  title: string;
  scenario: LiveRoomScenario;
  broadcastMode: LiveBroadcastMode;
  youtubeVideoId: string | null;
  eventTypeLabel: string;
  disableCohost: boolean;
  checkedInUsers: Map<string, LiveEventCheckIn>;
  sfuEngine: LiveSfuEngine;
  isMallBooth: boolean;
  hostAccountKey?: string;
  hostPeerId: string;
  hostToken: string;
  hostName: string;
  autoApproveCohost: boolean;
  createdAt: string;
  peers: Map<string, ConnectedPeer>;
  cohostRequests: Map<string, LiveCohostRequest>;
  cloudflareTracks: Map<string, CloudflarePeerTrackBundle>;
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
  'event_theater',
]);

const MAX_ACTIVE_ROOMS = 100;
const MAX_PEERS_PER_ROOM = 12;
const MAX_THEATER_PEERS_PER_ROOM = 500;
const MAX_COHOSTS_PER_ROOM = 4;
const MAX_CHAT_HISTORY = 120;
const MAX_SIGNAL_PAYLOAD_BYTES = 65_536;

const rooms = new Map<string, InternalLiveRoom>();

const YT_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

export function extractYoutubeVideoId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (YT_ID_REGEX.test(trimmed)) return trimmed;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const u = new URL(withProto);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const seg = u.pathname.split('/').filter(Boolean)[0] || '';
      return YT_ID_REGEX.test(seg) ? seg : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v') || '';
      if (YT_ID_REGEX.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if (
        parts.length >= 2 &&
        (parts[0] === 'live' || parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'v')
      ) {
        return YT_ID_REGEX.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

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
  const participants: LiveRoomParticipant[] = Array.from(room.peers.values())
    .filter((p) => !p.isHqSupervisor)
    .map((p) => ({
      peerId: p.peerId,
      displayName: p.displayName,
      role: p.role,
      joinedAt: p.joinedAt,
      micMuted: p.micMuted,
      camOff: p.camOff,
      cameraLabel: p.cameraLabel,
      featuredItemTitle: p.featuredItemTitle,
      featuredItemPrice: p.featuredItemPrice,
      featuredItemStock: p.featuredItemStock,
      referralCode: p.referralCode,
      cardOrderCount: p.cardOrderCount,
    }));

  const cloudflareTracks: Record<string, CloudflarePeerTrackBundle> = {};
  for (const [pid, bundle] of room.cloudflareTracks.entries()) {
    if (room.peers.has(pid)) {
      cloudflareTracks[pid] = bundle;
    }
  }

  return {
    roomId: room.roomId,
    title: room.title,
    scenario: room.scenario,
    broadcastMode: room.broadcastMode,
    youtubeVideoId: room.youtubeVideoId,
    eventTypeLabel: room.eventTypeLabel,
    disableCohost: room.disableCohost,
    checkedInUsers: Array.from(room.checkedInUsers.values()),
    sfuEngine: room.sfuEngine,
    hostPeerId: room.hostPeerId,
    hostName: room.hostName,
    autoApproveCohost: room.autoApproveCohost,
    createdAt: room.createdAt,
    participants,
    cohostRequests: Array.from(room.cohostRequests.values()),
    pinnedProduct: room.pinnedProduct,
    chat: room.chat,
    likeCount: room.likeCount,
    cloudflareTracks,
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
  isMallBooth: boolean;
  hostName: string;
  participantCount: number;
  cohostCount: number;
  likeCount: number;
  pinnedProduct: LivePinnedProduct | null;
  createdAt: string;
}

export function listActiveLiveRooms(): ActiveLiveRoomItem[] {
  const result: ActiveLiveRoomItem[] = [];
  for (const room of rooms.values()) {
    const publicPeers = Array.from(room.peers.values()).filter((p) => !p.isHqSupervisor);
    if (publicPeers.length === 0) continue;
    result.push({
      roomId: room.roomId,
      title: room.title,
      scenario: room.scenario,
      isMallBooth: room.isMallBooth,
      hostName: room.hostName,
      participantCount: publicPeers.length,
      cohostCount: countActiveCohosts(room),
      likeCount: room.likeCount,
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
  sfuEngine?: LiveSfuEngine;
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
    sfuEngine: room.sfuEngine,
    hostName: room.hostName,
    participantCount: room.peers.size,
    createdAt: room.createdAt,
  };
}

/**
 * Server-authoritative membership and role check used by /api/live/sfu/* endpoints.
 */
export function getLiveRoomParticipantAuth(
  rawRoomId: string,
  rawPeerId: string
): {
  roomId: string;
  peerId: string;
  role: LiveParticipantRole;
  displayName: string;
  sfuEngine: LiveSfuEngine;
} | null {
  const roomId = sanitizeRoomId(rawRoomId);
  const peerId = typeof rawPeerId === 'string' ? rawPeerId.trim() : '';
  if (!roomId || !peerId) return null;
  const room = rooms.get(roomId);
  if (!room) return null;
  const peer = room.peers.get(peerId);
  if (!peer) return null;
  return {
    roomId: room.roomId,
    peerId: peer.peerId,
    role: peer.role,
    displayName: peer.displayName,
    sfuEngine: room.sfuEngine,
  };
}

export interface LiveRoomHubHooks {
  checkMallBoothLivePermission?: (roomId: string) => { allowed: boolean; reason?: string };
  resolveHqSession?: (req: http.IncomingMessage) => { displayName: string; userId: string } | null;
}

/**
 * HQ Supervision: Sends a real-time yellow-card compliance warning directly to the host (and cohosts).
 */
export function sendHqWarningToLiveRoom(
  rawRoomId: string,
  message: string,
  supervisorName: string
): { ok: true; deliveredToPeers: number } | { ok: false; error: string } {
  const roomId = sanitizeRoomId(rawRoomId);
  const room = rooms.get(roomId);
  if (!room) {
    return { ok: false, error: '該專櫃目前未在線上開播，警告已寫入合規稽核紀錄。' };
  }
  const cleanMsg = sanitizeText(message, 200) || '請遵守雲端星光百貨直播話術與商品揭露規範。';
  const cleanActor = sanitizeText(supervisorName, 40) || '總部督導';
  const issuedAt = new Date().toISOString();
  let deliveredToPeers = 0;

  for (const peer of room.peers.values()) {
    if (peer.role === 'host' || peer.role === 'cohost' || peer.isHqSupervisor) {
      sendJson(peer.socket, {
        type: 'hq:warning',
        message: cleanMsg,
        supervisorName: cleanActor,
        issuedAt,
      });
      deliveredToPeers += 1;
    }
  }
  return { ok: true, deliveredToPeers };
}

/**
 * HQ Supervision: Immediately terminates an active live room and notifies all connected participants.
 */
export function forceEndLiveRoomByHq(
  rawRoomId: string,
  reason: string,
  supervisorName: string
): { ok: true; wasLive: boolean } {
  const roomId = sanitizeRoomId(rawRoomId);
  const room = rooms.get(roomId);
  if (!room) {
    return { ok: true, wasLive: false };
  }
  const cleanReason =
    sanitizeText(reason, 200) || '此專櫃直播因違反雲端星光百貨規範，已由總部督導處強制結束。';
  const cleanActor = sanitizeText(supervisorName, 40) || '總部督導';

  broadcastRoom(room, {
    type: 'room:ended',
    forcedByHq: true,
    supervisorName: cleanActor,
    reason: `【總部督導處強制下播】${cleanReason}`,
  });

  if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
  rooms.delete(roomId);
  return { ok: true, wasLive: true };
}

export function attachLiveRoomWebSocketServer(
  server: http.Server,
  hooks: LiveRoomHubHooks = {}
): WebSocketServer {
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

  // Periodic 30-second metering for independent Pro-500 cloud SFU rooms (protects 100GB monthly cap)
  const meteringTimer = setInterval(() => {
    for (const room of rooms.values()) {
      if (room.isMallBooth || !room.hostAccountKey) continue;
      const publicPeers = Array.from(room.peers.values()).filter((p) => !p.isHqSupervisor);
      if (publicPeers.length === 0) continue;
      const viewers = Math.max(0, publicPeers.length - 1);
      const estimatedGb =
        room.sfuEngine === 'cloudflare' || room.sfuEngine === 'livekit'
          ? Math.max(1, viewers) * 0.0075
          : 0;
      const usage = liveSubscriptionStore.recordCloudSfuUsage(room.hostAccountKey, 0.5, estimatedGb);
      if (usage.quotaExhausted && (room.sfuEngine === 'cloudflare' || room.sfuEngine === 'livekit')) {
        const hostPeer = room.peers.get(room.hostPeerId);
        if (hostPeer) {
          sendJson(hostPeer.socket, {
            type: 'hq:warning',
            message:
              '本月 100 GB 雲端高速流量額度已達上限，下次開播將自動切回「內建 P2P 直連」不爆帳（可隨時加購 +100 GB 流量包）。',
            supervisorName: '系統流量防護',
            issuedAt: new Date().toISOString(),
          });
        }
      }
    }
  }, 30_000);

  wss.on('close', () => {
    clearInterval(heartbeat);
    clearInterval(meteringTimer);
  });

  wss.on('connection', (ws, request) => {
    const hqSession = hooks.resolveHqSession ? hooks.resolveHqSession(request) : null;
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
      room.cloudflareTracks.delete(leavingPeerId);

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
        const broadcastMode: LiveBroadcastMode =
          msg.broadcastMode === 'youtube_theater' || scenario === 'event_theater'
            ? 'youtube_theater'
            : 'webrtc';
        const youtubeVideoId =
          broadcastMode === 'youtube_theater'
            ? extractYoutubeVideoId(msg.youtubeVideoId || msg.youtubeUrl)
            : null;
        const eventTypeLabel =
          sanitizeText(msg.eventTypeLabel, 24) ||
          (broadcastMode === 'youtube_theater' ? '大型活動轉播' : '');
        const disableCohost =
          typeof msg.disableCohost === 'boolean'
            ? msg.disableCohost
            : broadcastMode === 'youtube_theater';
        const title =
          sanitizeText(msg.title, 48) ||
          (broadcastMode === 'youtube_theater'
            ? '大型活動・4K 劇院單向轉播廳'
            : '光匣即時直播與視訊對話間');
        const hostName = sanitizeText(msg.displayName, 24) || (broadcastMode === 'youtube_theater' ? '主辦單位' : '主播');
        const autoApproveCohost =
          disableCohost
            ? false
            : typeof msg.autoApproveCohost === 'boolean'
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
          micMuted: broadcastMode === 'youtube_theater',
          camOff: broadcastMode === 'youtube_theater',
          cameraLabel: sanitizeText(msg.cameraLabel, 24) || (broadcastMode === 'youtube_theater' ? '4K 劇院主銀幕' : '主講舞台'),
          featuredItemTitle: sanitizeText(msg.featuredItemTitle, 60),
          featuredItemPrice: Math.max(0, Math.min(1_000_000, Number(msg.featuredItemPrice) || 0)),
          featuredItemStock: sanitizeText(msg.featuredItemStock, 32) || '現貨搶購中',
          referralCode: sanitizeText(msg.referralCode, 24).toUpperCase(),
          cardOrderCount: 0,
          chatWindowStart: Date.now(),
          chatWindowCount: 0,
          likeWindowStart: Date.now(),
          likeWindowCount: 0,
        };

        const isMallBooth = Boolean(requestedId && requestedId.startsWith('MALL-'));
        let sfuEngine: LiveSfuEngine = 'mesh';
        let hostAccountKey: string | undefined;
        let policyNotice: string | undefined;

        if (broadcastMode === 'youtube_theater') {
          // One-way YouTube 4K theater uses zero WebRTC/SFU video bandwidth
          sfuEngine = 'mesh';
        } else if (isMallBooth) {
          // Cloud Starlight Department Store booth: enforce 3-gate contract + training + HQ approval
          if (hooks.checkMallBoothLivePermission) {
            const gate = hooks.checkMallBoothLivePermission(roomId);
            if (!gate.allowed) {
              sendJson(ws, {
                type: 'error',
                code: 'MALL_COMPLIANCE_REQUIRED',
                message:
                  gate.reason ||
                  '雲端星光百貨專櫃須先完成簽約、教育培訓與總部核准後方可開播。',
              });
              return;
            }
          }
          sfuEngine = resolveEffectiveSfuEngine(msg.sfuEngine);
        } else {
          // Independent LightBox room: enforce 30-day trial / NT$200 P2P / NT$500 Tri-Engine + 100GB cap
          const entitlement = liveSubscriptionStore.checkHostEntitlement(
            msg.accountKey,
            msg.sfuEngine,
            hostName
          );
          if (!entitlement.allowed) {
            sendJson(ws, {
              type: 'error',
              code: 'SUBSCRIPTION_REQUIRED',
              message:
                entitlement.reason ||
                '您的光匣直播方案已到期，請續約 NT$ 200 標準版或升級 NT$ 500 專業版後再開播。',
            });
            return;
          }
          hostAccountKey = entitlement.accountKey;
          sfuEngine = entitlement.resolvedEngine;
          policyNotice = entitlement.downgradedToMeshReason;
        }

        const room: InternalLiveRoom = {
          roomId,
          title,
          scenario,
          broadcastMode,
          youtubeVideoId,
          eventTypeLabel,
          disableCohost,
          checkedInUsers: new Map(),
          sfuEngine,
          isMallBooth,
          hostAccountKey,
          hostPeerId: peerId,
          hostToken,
          hostName,
          autoApproveCohost,
          createdAt: nowIso,
          peers: new Map([[peerId, hostPeer]]),
          cohostRequests: new Map(),
          cloudflareTracks: new Map(),
          pinnedProduct: null,
          likeCount: 0,
          chat: [
            {
              id: `sys_${Date.now()}`,
              senderId: 'system',
              senderName: '系統通知',
              role: 'system',
              text:
                broadcastMode === 'youtube_theater'
                  ? `【${eventTypeLabel || '劇院轉播'}】「${title}」已開啟 4K 單向劇院轉播廳！歡迎掃碼進場觀看高畫質轉播、一鍵簽到與文字互動。`
                  : isMallBooth
                  ? `雲端星光百貨專櫃「${title}」已開播！本專櫃受總部督導認證保障，歡迎安心互動喊單。`
                  : `直播間「${title}」已開啟！分享 QR Code 或連結即可讓家人、長輩或客人加入觀看與視訊連麥。`,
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
          policyNotice,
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
        const displayName = sanitizeText(msg.displayName, 24) || `訪客${Math.floor(100 + Math.random() * 900)}`;
        const providedHostToken = typeof msg.hostToken === 'string' ? msg.hostToken : '';
        const isReconnectingHost =
          Boolean(providedHostToken) &&
          providedHostToken.length === room.hostToken.length &&
          crypto.timingSafeEqual(Buffer.from(providedHostToken), Buffer.from(room.hostToken));

        const maxPeers =
          room.broadcastMode === 'youtube_theater'
            ? MAX_THEATER_PEERS_PER_ROOM
            : MAX_PEERS_PER_ROOM;
        if (!isReconnectingHost && room.peers.size >= maxPeers) {
          sendJson(ws, {
            type: 'error',
            code: 'ROOM_FULL_12',
            message:
              room.broadcastMode === 'youtube_theater'
                ? `此 4K 活動劇院人數已滿（上限 ${maxPeers} 人）`
                : `本系統限 1～${maxPeers} 人同步會議／家族聚會／高管視訊（目前已滿 ${room.peers.size}/${maxPeers} 人），超出 ${maxPeers} 人無法進入。`,
          });
          return;
        }
        if (room.cleanupTimer) {
          clearTimeout(room.cleanupTimer);
          room.cleanupTimer = undefined;
        }

        const wantsSilentSupervisor = Boolean(msg.supervisorMode) && Boolean(hqSession);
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
          displayName: wantsSilentSupervisor
            ? `總部督導（${hqSession?.displayName || '稽核員'}）`
            : displayName,
          role,
          isHqSupervisor: wantsSilentSupervisor,
          joinedAt: nowIso,
          micMuted: false,
          camOff: false,
          cameraLabel: role === 'host' ? '主講舞台' : '',
          featuredItemTitle: '',
          featuredItemPrice: 0,
          featuredItemStock: '',
          referralCode: sanitizeText(msg.referralCode, 24).toUpperCase(),
          cardOrderCount: 0,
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
          supervisorMode: wantsSilentSupervisor,
          room: serializeRoom(room),
        });

        if (wantsSilentSupervisor) {
          // Silent HQ supervision: ask host/cohosts to stream to supervisor without broadcasting join chat
          const hostPeer = room.peers.get(room.hostPeerId);
          if (hostPeer) {
            sendJson(hostPeer.socket, {
              type: 'peer:joined',
              silentSupervisor: true,
              participant: {
                peerId: peer.peerId,
                displayName: '系統訊號節點',
                role: 'viewer',
                joinedAt: peer.joinedAt,
                micMuted: true,
                camOff: true,
              },
            });
          }
          return;
        }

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
        if (room.disableCohost || room.broadcastMode === 'youtube_theater') {
          sendJson(sender.socket, {
            type: 'error',
            message: '本場次為「單向高畫質劇院轉播模式」，已關閉連麥申請。',
          });
          return;
        }
        const mediaKind = msg.mediaKind === 'audio' ? 'audio' : 'video';

        if (room.autoApproveCohost && countActiveCohosts(room) < MAX_COHOSTS_PER_ROOM) {
          sender.role = 'cohost';
          if (!sender.cameraLabel) sender.cameraLabel = '連麥分銷／特寫機位';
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
          room.cloudflareTracks.delete(sender.peerId);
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

      // 7b. Event Theater Attendee One-Click Check-In (會員大會／公司交接／活動簽到)
      if (type === 'event:checkin') {
        const displayNameClean = sanitizeText(msg.displayName, 24) || sender.displayName;
        if (!room.checkedInUsers.has(sender.peerId)) {
          room.checkedInUsers.set(sender.peerId, {
            peerId: sender.peerId,
            displayName: displayNameClean,
            checkedInAt: new Date().toISOString(),
          });
          pushSystemChat(
            room,
            `✅ 「${displayNameClean}」已完成線上簽到（累計簽到 ${room.checkedInUsers.size} 人）`
          );
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        }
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

      // 8B. Multi-Angle / Co-Host Showcase Card Metadata Update (host for any stage peer, or cohost for self)
      if (type === 'stage:card_update') {
        const isRoomHost = sender.role === 'host' && sender.peerId === room.hostPeerId;
        const requestedTargetId =
          typeof msg.targetPeerId === 'string' ? msg.targetPeerId.trim() : '';
        const target =
          requestedTargetId && isRoomHost ? room.peers.get(requestedTargetId) : sender;
        if (!target || (target.role !== 'host' && target.role !== 'cohost')) return;
        if (!isRoomHost && target.peerId !== sender.peerId) return;

        if (typeof msg.cameraLabel === 'string') {
          target.cameraLabel = sanitizeText(msg.cameraLabel, 24) || (target.role === 'host' ? '主講舞台' : '連麥機位');
        }
        if (typeof msg.featuredItemTitle === 'string') {
          target.featuredItemTitle = sanitizeText(msg.featuredItemTitle, 60);
        }
        if (msg.featuredItemPrice !== undefined) {
          const parsedPrice = Number(msg.featuredItemPrice);
          target.featuredItemPrice = Number.isFinite(parsedPrice)
            ? Math.max(0, Math.min(1_000_000, Math.round(parsedPrice)))
            : 0;
        }
        if (typeof msg.featuredItemStock === 'string') {
          target.featuredItemStock = sanitizeText(msg.featuredItemStock, 32);
        }
        if (typeof msg.referralCode === 'string') {
          target.referralCode = sanitizeText(msg.referralCode, 24).toUpperCase();
        }
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      // 8C. One-Click Quick Order Placed Directly from a Showcase Camera / Co-Host Card
      if (type === 'stage:card_order') {
        const now = Date.now();
        if (now - sender.chatWindowStart > 5_000) {
          sender.chatWindowStart = now;
          sender.chatWindowCount = 0;
        }
        sender.chatWindowCount += 1;
        if (sender.chatWindowCount > 12) {
          sendJson(ws, { type: 'error', message: '下單操作過於頻繁，請稍候再試' });
          return;
        }

        const targetPeerId =
          typeof msg.targetPeerId === 'string' ? msg.targetPeerId.trim() : room.hostPeerId;
        const target = room.peers.get(targetPeerId) || room.peers.get(room.hostPeerId);
        if (!target) return;

        const rawQty = Number(msg.quantity);
        const quantity = Number.isFinite(rawQty) ? Math.max(1, Math.min(99, Math.round(rawQty))) : 1;
        const specNote = sanitizeText(msg.specNote, 80);
        const buyerName = sanitizeText(msg.buyerName, 24) || sender.displayName;
        const itemTitle =
          target.featuredItemTitle ||
          room.pinnedProduct?.title ||
          `${target.displayName} 直播嚴選商品`;
        const unitPrice =
          target.featuredItemPrice > 0
            ? target.featuredItemPrice
            : room.pinnedProduct?.price || 0;

        target.cardOrderCount = Math.min(9999, (target.cardOrderCount || 0) + quantity);

        if (room.pinnedProduct && (target.peerId === room.hostPeerId || !target.featuredItemTitle)) {
          room.pinnedProduct = {
            ...room.pinnedProduct,
            orderCount: room.pinnedProduct.orderCount + quantity,
          };
          broadcastRoom(room, { type: 'product:pinned', product: room.pinnedProduct });
        }

        const attribution = target.referralCode
          ? `｜歸屬：${target.displayName} (${target.referralCode})`
          : target.role === 'cohost'
          ? `｜機位：${target.cameraLabel || target.displayName}`
          : '';
        const pricePart = unitPrice > 0 ? ` NT$ ${(unitPrice * quantity).toLocaleString()}` : '';
        const specPart = specNote ? `（備註：${specNote}）` : '';

        const chatMsg: LiveChatMessage = {
          id: `ord_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
          senderId: sender.peerId,
          senderName: buyerName,
          role: sender.role,
          text: `🔥 櫥窗點卡搶購 +${quantity}「${itemTitle}」${pricePart}${specPart}${attribution}`,
          isOrderPlusOne: true,
          productTitle: itemTitle,
          createdAt: new Date().toISOString(),
        };
        room.chat.push(chatMsg);
        if (room.chat.length > MAX_CHAT_HISTORY) {
          room.chat = room.chat.slice(-MAX_CHAT_HISTORY);
        }
        broadcastRoom(room, { type: 'chat:message', message: chatMsg });
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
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
        if (!target.cameraLabel) target.cameraLabel = '連麥分銷／特寫機位';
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

      // Cloudflare Realtime SFU publisher track announcement (host or approved cohost only)
      if (type === 'sfu:cf:announce') {
        if (sender.role !== 'host' && sender.role !== 'cohost') return;
        const sessionId = typeof msg.sessionId === 'string' ? msg.sessionId.trim() : '';
        if (!/^[a-zA-Z0-9_-]{8,128}$/.test(sessionId)) return;
        const rawTracks = Array.isArray(msg.tracks) ? msg.tracks : [];
        const cleanTracks: Array<{ trackName: string; kind: 'audio' | 'video' }> = [];
        for (const t of rawTracks.slice(0, 6)) {
          if (!t || typeof t !== 'object') continue;
          const rec = t as Record<string, unknown>;
          const trackName = typeof rec.trackName === 'string' ? rec.trackName.trim() : '';
          const kind = rec.kind === 'audio' || rec.kind === 'video' ? rec.kind : null;
          if (!kind || !/^[a-zA-Z0-9._:-]{1,96}$/.test(trackName)) continue;
          cleanTracks.push({ trackName, kind });
        }
        if (cleanTracks.length === 0) {
          room.cloudflareTracks.delete(sender.peerId);
        } else {
          room.cloudflareTracks.set(sender.peerId, { sessionId, tracks: cleanTracks });
        }
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'cohost:revoke') {
        const targetPeerId = typeof msg.targetPeerId === 'string' ? msg.targetPeerId.trim() : '';
        const target = room.peers.get(targetPeerId);
        if (!target || target.role !== 'cohost') return;
        target.role = 'viewer';
        room.cloudflareTracks.delete(target.peerId);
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
        if (typeof msg.disableCohost === 'boolean') {
          room.disableCohost = msg.disableCohost;
          if (room.disableCohost) {
            room.autoApproveCohost = false;
            room.cohostRequests.clear();
          }
        }
        if (typeof msg.title === 'string') {
          const cleanTitle = sanitizeText(msg.title, 48);
          if (cleanTitle) room.title = cleanTitle;
        }
        if (typeof msg.eventTypeLabel === 'string') {
          const cleanEvent = sanitizeText(msg.eventTypeLabel, 24);
          if (cleanEvent) room.eventTypeLabel = cleanEvent;
        }
        if (typeof msg.youtubeUrl === 'string' || typeof msg.youtubeVideoId === 'string') {
          const parsedYt = extractYoutubeVideoId(msg.youtubeVideoId ?? msg.youtubeUrl);
          if (parsedYt) {
            room.youtubeVideoId = parsedYt;
            room.broadcastMode = 'youtube_theater';
            pushSystemChat(room, `🎬 主辦單位已更新 4K 劇院轉播訊號源（YouTube ID: ${parsedYt}）`);
          }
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
