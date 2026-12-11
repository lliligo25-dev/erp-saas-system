/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import http from 'node:http';
import crypto from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import {
  resolveEffectiveSfuEngine,
  type LiveSfuEngine,
  type LiveSfuEnginePreference,
} from './liveSfuProviders.ts';
import {
  executiveBoardroomStore,
  HARD_MAX_BOARDROOM_PARTICIPANTS,
} from './executiveBoardroomStore.ts';

export type BoardroomRole = 'host' | 'cohost' | 'executive';

export interface BoardroomParticipantPublic {
  peerId: string;
  displayName: string;
  title: string;
  department: string;
  role: BoardroomRole;
  joinedAt: string;
  micMuted: boolean;
  camOff: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  handRaisedAt: string | null;
  breakoutRoomId: string | null;
  agendaTopic: string;
  assignedTaskCount: number;
}

export interface BoardroomWaitingEntry {
  peerId: string;
  displayName: string;
  title: string;
  department: string;
  requestedAt: string;
}

export interface BoardroomBreakoutRoom {
  id: string;
  name: string;
  topic: string;
}

export interface BoardroomTranscriptEntry {
  id: string;
  speakerPeerId: string;
  speakerName: string;
  speakerTitle: string;
  roomId: string | null; // null = Main Boardroom
  roomName: string;
  text: string;
  createdAt: string;
}

export interface PublicBoardroomSnapshot {
  roomId: string;
  companyKey: string;
  title: string;
  agenda: string[];
  hostPeerId: string;
  hostName: string;
  createdAt: string;
  sfuEngine: LiveSfuEngine;
  maxParticipants: number;
  roomLocked: boolean;
  waitingRoomEnabled: boolean;
  watermarkEnabled: boolean;
  spotlightPeerId: string | null;
  participants: BoardroomParticipantPublic[];
  waitingList: BoardroomWaitingEntry[];
  breakoutActive: boolean;
  breakoutEndsAt: string | null;
  breakoutRooms: BoardroomBreakoutRoom[];
  lastBroadcastBanner: { text: string; sentBy: string; sentAt: string } | null;
  transcript: BoardroomTranscriptEntry[];
  cloudflareTracks: Record<
    string,
    { sessionId: string; tracks: Array<{ trackName: string; mid?: string; kind?: string }> }
  >;
}

interface InternalBoardroomPeer {
  peerId: string;
  socket: WebSocket;
  displayName: string;
  title: string;
  department: string;
  role: BoardroomRole;
  joinedAt: string;
  micMuted: boolean;
  camOff: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  handRaisedAt: string | null;
  breakoutRoomId: string | null;
  agendaTopic: string;
  assignedTaskCount: number;
  inWaitingRoom: boolean;
}

interface InternalBoardroom {
  roomId: string;
  companyKey: string;
  title: string;
  agenda: string[];
  hostPeerId: string;
  hostName: string;
  hostToken: string;
  createdAt: string;
  sfuEngine: LiveSfuEngine;
  maxParticipants: number;
  roomLocked: boolean;
  waitingRoomEnabled: boolean;
  watermarkEnabled: boolean;
  spotlightPeerId: string | null;
  peers: Map<string, InternalBoardroomPeer>;
  breakoutActive: boolean;
  breakoutEndsAt: string | null;
  breakoutTimer: NodeJS.Timeout | null;
  breakoutRooms: BoardroomBreakoutRoom[];
  lastBroadcastBanner: { text: string; sentBy: string; sentAt: string } | null;
  transcript: BoardroomTranscriptEntry[];
  cloudflareTracks: Map<
    string,
    { sessionId: string; tracks: Array<{ trackName: string; mid?: string; kind?: string }> }
  >;
  cleanupTimer: NodeJS.Timeout | null;
}

const boardrooms = new Map<string, InternalBoardroom>();

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function generateBoardroomId(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return `EXEC-${code}`;
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // ignore closed socket
    }
  }
}

function getBreakoutRoomName(room: InternalBoardroom, breakoutId: string | null): string {
  if (!breakoutId) return '主會議室';
  const found = room.breakoutRooms.find((b) => b.id === breakoutId);
  return found ? found.name : '分組討論室';
}

function serializeBoardroom(room: InternalBoardroom): PublicBoardroomSnapshot {
  const participants: BoardroomParticipantPublic[] = [];
  const waitingList: BoardroomWaitingEntry[] = [];

  for (const p of room.peers.values()) {
    if (p.inWaitingRoom) {
      waitingList.push({
        peerId: p.peerId,
        displayName: p.displayName,
        title: p.title,
        department: p.department,
        requestedAt: p.joinedAt,
      });
    } else {
      participants.push({
        peerId: p.peerId,
        displayName: p.displayName,
        title: p.title,
        department: p.department,
        role: p.role,
        joinedAt: p.joinedAt,
        micMuted: p.micMuted,
        camOff: p.camOff,
        screenSharing: p.screenSharing,
        handRaised: p.handRaised,
        handRaisedAt: p.handRaisedAt,
        breakoutRoomId: p.breakoutRoomId,
        agendaTopic: p.agendaTopic,
        assignedTaskCount: p.assignedTaskCount,
      });
    }
  }

  const cfTracksObj: PublicBoardroomSnapshot['cloudflareTracks'] = {};
  room.cloudflareTracks.forEach((v, k) => {
    cfTracksObj[k] = v;
  });

  return {
    roomId: room.roomId,
    companyKey: room.companyKey,
    title: room.title,
    agenda: room.agenda,
    hostPeerId: room.hostPeerId,
    hostName: room.hostName,
    createdAt: room.createdAt,
    sfuEngine: room.sfuEngine,
    maxParticipants: room.maxParticipants,
    roomLocked: room.roomLocked,
    waitingRoomEnabled: room.waitingRoomEnabled,
    watermarkEnabled: room.watermarkEnabled,
    spotlightPeerId: room.spotlightPeerId,
    participants,
    waitingList,
    breakoutActive: room.breakoutActive,
    breakoutEndsAt: room.breakoutEndsAt,
    breakoutRooms: room.breakoutRooms,
    lastBroadcastBanner: room.lastBroadcastBanner,
    transcript: room.transcript.slice(-200),
    cloudflareTracks: cfTracksObj,
  };
}

function broadcastActive(room: InternalBoardroom, payload: Record<string, unknown>, excludePeerId?: string) {
  for (const peer of room.peers.values()) {
    if (peer.inWaitingRoom) continue;
    if (excludePeerId && peer.peerId === excludePeerId) continue;
    sendJson(peer.socket, payload);
  }
}

function broadcastState(room: InternalBoardroom) {
  const snapshot = serializeBoardroom(room);
  for (const peer of room.peers.values()) {
    if (peer.inWaitingRoom) continue;
    sendJson(peer.socket, { type: 'boardroom:state', room: snapshot });
  }
}

function recallAllBreakouts(room: InternalBoardroom, reasonText: string) {
  if (room.breakoutTimer) {
    clearTimeout(room.breakoutTimer);
    room.breakoutTimer = null;
  }
  room.breakoutActive = false;
  room.breakoutEndsAt = null;
  for (const peer of room.peers.values()) {
    peer.breakoutRoomId = null;
  }
  room.lastBroadcastBanner = {
    text: reasonText,
    sentBy: '主持人系統通知',
    sentAt: new Date().toISOString(),
  };
  broadcastState(room);
  broadcastActive(room, {
    type: 'breakout:recalled',
    message: reasonText,
  });
}

function normalizeBoardroomRoomId(raw: unknown): string {
  const cleaned = sanitizeText(raw, 180)
    .replace(/[－—–‐]/g, '-')
    .trim();
  if (!cleaned) return '';
  const urlMatch = cleaned.match(/[?&]room=(EXEC-[A-Za-z0-9]{4,16})/i);
  if (urlMatch?.[1]) return urlMatch[1].toUpperCase();
  const execMatch = cleaned.match(/\b(EXEC-[A-Za-z0-9]{4,16})\b/i);
  if (execMatch?.[1]) return execMatch[1].toUpperCase();
  const compact = cleaned.toUpperCase().replace(/\s+/g, '');
  if (/^[A-Z0-9]{4,12}$/.test(compact) && boardrooms.has(`EXEC-${compact}`)) {
    return `EXEC-${compact}`;
  }
  if (/^EXEC[A-Z0-9]{4,12}$/.test(compact)) {
    return `EXEC-${compact.slice(4)}`;
  }
  return compact.slice(0, 24);
}

export function getPublicBoardroomSummary(rawRoomId: string) {
  const roomId = normalizeBoardroomRoomId(rawRoomId);
  const room = boardrooms.get(roomId);
  if (!room) return { exists: false, roomId };
  const activeCount = Array.from(room.peers.values()).filter((p) => !p.inWaitingRoom).length;
  return {
    exists: true,
    roomId: room.roomId,
    title: room.title,
    hostName: room.hostName,
    participantCount: activeCount,
    maxParticipants: room.maxParticipants,
    sfuEngine: room.sfuEngine,
    roomLocked: room.roomLocked,
    waitingRoomEnabled: room.waitingRoomEnabled,
    watermarkEnabled: room.watermarkEnabled,
    breakoutActive: room.breakoutActive,
    createdAt: room.createdAt,
  };
}

export function listActiveBoardrooms() {
  const list = [];
  for (const room of boardrooms.values()) {
    const activeCount = Array.from(room.peers.values()).filter((p) => !p.inWaitingRoom).length;
    list.push({
      roomId: room.roomId,
      companyKey: room.companyKey,
      title: room.title,
      hostName: room.hostName,
      participantCount: activeCount,
      maxParticipants: room.maxParticipants,
      sfuEngine: room.sfuEngine,
      breakoutActive: room.breakoutActive,
      transcriptCount: room.transcript.length,
      createdAt: room.createdAt,
    });
  }
  return list;
}

export function getBoardroomParticipantAuth(
  rawRoomId: string,
  rawPeerId: string
): {
  roomId: string;
  peerId: string;
  role: 'host' | 'cohost';
  displayName: string;
  sfuEngine: LiveSfuEngine;
  namespacePrefix: 'boardroom';
} | null {
  const roomId = normalizeBoardroomRoomId(rawRoomId);
  const peerId = sanitizeText(rawPeerId, 48);
  const room = boardrooms.get(roomId);
  if (!room) return null;
  const peer = room.peers.get(peerId);
  if (!peer || peer.inWaitingRoom) return null;
  return {
    roomId: room.roomId,
    peerId: peer.peerId,
    // Every admitted executive in a boardroom can publish mic/cam/screen
    role: peer.role === 'host' ? 'host' : 'cohost',
    displayName: peer.displayName,
    sfuEngine: room.sfuEngine,
    namespacePrefix: 'boardroom',
  };
}

export function attachExecutiveBoardroomWebSocketServer(server: http.Server): WebSocketServer {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 384 * 1024,
  });

  server.on('upgrade', (request, socket, head) => {
    try {
      const host = request.headers.host || 'localhost';
      const parsed = new URL(request.url || '/', `http://${host}`);
      if (parsed.pathname !== '/ws/boardroom') {
        return;
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  const heartbeat = setInterval(() => {
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.ping();
        } catch {
          // ignore
        }
      }
    });
  }, 20_000);

  // 30-second enterprise cloud SFU metering (protects 150GB / 400GB monthly cap)
  const meteringTimer = setInterval(() => {
    for (const room of boardrooms.values()) {
      const activePeers = Array.from(room.peers.values()).filter((p) => !p.inWaitingRoom);
      if (activePeers.length === 0) continue;
      // Simulcast optimization: 360p gallery tiles + 1080p active presentation ~= 0.0055 GB / active peer / 30s
      const estimatedGb =
        room.sfuEngine === 'livekit' || room.sfuEngine === 'cloudflare'
          ? Math.max(1, activePeers.length) * 0.0055
          : 0;
      const res = executiveBoardroomStore.recordMeetingCloudUsage(room.companyKey, 0.5, estimatedGb);
      if (res.quotaExhausted && (room.sfuEngine === 'livekit' || room.sfuEngine === 'cloudflare')) {
        const hostPeer = room.peers.get(room.hostPeerId);
        if (hostPeer) {
          sendJson(hostPeer.socket, {
            type: 'boardroom:notice',
            message:
              '本月企業雲端會議流量額度已達上限，下次會議將自動降級回零成本 P2P 直連（可至帳務面板加購 +200 GB 流量包）。',
          });
        }
      }
    }
  }, 30_000);

  wss.on('close', () => {
    clearInterval(heartbeat);
    clearInterval(meteringTimer);
  });

  wss.on('connection', (ws) => {
    let attachedRoomId: string | null = null;
    let attachedPeerId: string | null = null;

    const cleanupPeer = () => {
      if (!attachedRoomId || !attachedPeerId) return;
      const room = boardrooms.get(attachedRoomId);
      const leavingPeerId = attachedPeerId;
      attachedRoomId = null;
      attachedPeerId = null;
      if (!room) return;

      const peer = room.peers.get(leavingPeerId);
      if (!peer) return;
      const wasActive = !peer.inWaitingRoom;
      room.peers.delete(leavingPeerId);
      room.cloudflareTracks.delete(leavingPeerId);

      if (wasActive) {
        broadcastActive(room, { type: 'peer:left', peerId: leavingPeerId });
      }

      if (room.peers.size === 0) {
        if (room.breakoutTimer) clearTimeout(room.breakoutTimer);
        if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
        // Keep empty room alive for 5 minutes so a mobile host/guest switching to LINE never loses the room
        room.cleanupTimer = setTimeout(() => {
          const check = boardrooms.get(room.roomId);
          if (check && check.peers.size === 0) {
            boardrooms.delete(room.roomId);
          }
        }, 300_000);
        return;
      }

      if (room.spotlightPeerId === leavingPeerId) {
        room.spotlightPeerId = null;
      }

      // If host disconnected temporarily, keep room alive 30s or transfer to cohost
      if (room.hostPeerId === leavingPeerId) {
        const nextCohost = Array.from(room.peers.values()).find(
          (p) => !p.inWaitingRoom && p.role === 'cohost'
        );
        if (nextCohost) {
          nextCohost.role = 'host';
          room.hostPeerId = nextCohost.peerId;
          room.hostName = nextCohost.displayName;
        }
      }
      broadcastState(room);
    };

    ws.on('close', cleanupPeer);
    ws.on('error', cleanupPeer);

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(rawBuf || '{}')) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'ping') {
        sendJson(ws, { type: 'pong', ts: Date.now() });
        return;
      }

      if (type === 'boardroom:create') {
        cleanupPeer();
        const companyKey = sanitizeText(msg.companyKey, 48) || 'CORP-DEMO-01';
        const rawPref = msg.sfuEngine ?? msg.sfuEnginePreference;
        const requestedPref: LiveSfuEnginePreference =
          rawPref === 'cloudflare' || rawPref === 'livekit' || rawPref === 'mesh'
            ? rawPref
            : 'auto';

        const entitlement = executiveBoardroomStore.checkMeetingHostEntitlement(
          companyKey,
          requestedPref
        );
        if (!entitlement.allowed) {
          sendJson(ws, {
            type: 'error',
            message: entitlement.reason || '企業高管會議室授權未開通或已到期',
          });
          return;
        }

        // For executive multi-speaker rooms, prefer LiveKit (if configured) -> Cloudflare -> Mesh
        let resolvedEngine: LiveSfuEngine = resolveEffectiveSfuEngine(
          entitlement.effectiveEnginePreference === 'auto'
            ? 'livekit'
            : entitlement.effectiveEnginePreference
        );
        if (entitlement.effectiveEnginePreference === 'auto' && resolvedEngine === 'mesh') {
          resolvedEngine = resolveEffectiveSfuEngine('auto');
        }

        const roomId = generateBoardroomId();
        const peerId = `exec-${crypto.randomBytes(4).toString('hex')}`;
        const hostToken = crypto.randomBytes(12).toString('hex');
        const hostName = sanitizeText(msg.hostName ?? msg.displayName, 28) || '會議主席';
        const hostTitle =
          sanitizeText(msg.hostTitle ?? (msg.meetingTitle ? msg.title : undefined), 28) ||
          '執行長 / 主持人';
        const hostDept = sanitizeText(msg.hostDepartment ?? msg.department, 28) || '總經理室';
        const meetingTitle =
          sanitizeText(msg.meetingTitle ?? msg.title, 64) || '高管策略週會暨營運檢討';
        const hostAgendaTopic = sanitizeText(msg.agendaTopic, 60);
        const rawAgenda = Array.isArray(msg.agenda) ? msg.agenda : [];
        const agenda = rawAgenda
          .map((item) => sanitizeText(item, 80))
          .filter(Boolean)
          .slice(0, 8);

        const peer: InternalBoardroomPeer = {
          peerId,
          socket: ws,
          displayName: hostName,
          title: hostTitle,
          department: hostDept,
          role: 'host',
          joinedAt: new Date().toISOString(),
          micMuted: Boolean(msg.micMuted),
          camOff: Boolean(msg.camOff),
          screenSharing: false,
          handRaised: false,
          handRaisedAt: null,
          breakoutRoomId: null,
          agendaTopic: hostAgendaTopic || agenda[0] || '主持議程與重點決議統整',
          assignedTaskCount: 0,
          inWaitingRoom: false,
        };

        const room: InternalBoardroom = {
          roomId,
          companyKey: entitlement.snapshot.companyKey,
          title: meetingTitle,
          agenda:
            agenda.length > 0
              ? agenda
              : ['本週營運與財務業績檢討', '各部門關鍵指標與瓶頸討論', '下週優先決議與待辦指派'],
          hostPeerId: peerId,
          hostName,
          hostToken,
          createdAt: new Date().toISOString(),
          sfuEngine: resolvedEngine,
          maxParticipants: Math.min(
            HARD_MAX_BOARDROOM_PARTICIPANTS,
            entitlement.maxParticipants || HARD_MAX_BOARDROOM_PARTICIPANTS
          ),
          roomLocked: Boolean(msg.roomLocked),
          waitingRoomEnabled: Boolean(msg.waitingRoomEnabled),
          watermarkEnabled: msg.watermarkEnabled !== false,
          spotlightPeerId: null,
          peers: new Map([[peerId, peer]]),
          breakoutActive: false,
          breakoutEndsAt: null,
          breakoutTimer: null,
          breakoutRooms: [
            { id: 'grp-a', name: 'A 組｜財務與毛利優化組', topic: '成本結構、現金流與預算配比' },
            { id: 'grp-b', name: 'B 組｜業務衝刺與市場組', topic: '月度業績目標、大客戶推進與通路策略' },
            { id: 'grp-c', name: 'C 組｜供應鏈與營運執行組', topic: '交期控管、庫存週轉與跨部門協作' },
          ],
          lastBroadcastBanner: null,
          transcript: [],
          cloudflareTracks: new Map(),
          cleanupTimer: null,
        };

        boardrooms.set(roomId, room);
        attachedRoomId = roomId;
        attachedPeerId = peerId;

        sendJson(ws, {
          type: 'boardroom:created',
          peerId,
          hostToken,
          policyNotice: entitlement.policyNotice || null,
          room: serializeBoardroom(room),
        });
        return;
      }

      if (type === 'boardroom:join') {
        cleanupPeer();
        const roomId = normalizeBoardroomRoomId(msg.roomId);
        const room = boardrooms.get(roomId);
        if (!room) {
          sendJson(ws, {
            type: 'error',
            message: `查無高管會議室「${roomId || '未填寫'}」或會議已結束（請確認主席已開房且雙方使用同一個公開站網址）`,
          });
          return;
        }
        if (room.cleanupTimer) {
          clearTimeout(room.cleanupTimer);
          room.cleanupTimer = null;
        }

        const isHostReconnect =
          typeof msg.hostToken === 'string' && msg.hostToken.length > 0 && msg.hostToken === room.hostToken;
        const activeCount = Array.from(room.peers.values()).filter((p) => !p.inWaitingRoom).length;

        if (!isHostReconnect && room.roomLocked) {
          sendJson(ws, { type: 'error', message: '本場高管機密會議已由主席鎖門，禁止新人員加入' });
          return;
        }
        const effectiveCap = Math.min(HARD_MAX_BOARDROOM_PARTICIPANTS, room.maxParticipants);
        if (!isHostReconnect && activeCount >= effectiveCap) {
          sendJson(ws, {
            type: 'error',
            code: 'ROOM_FULL_12',
            message: `本系統限 1～${effectiveCap} 人同步會議／家族聚會／高管 AI 會議（目前已滿 ${activeCount}/${effectiveCap} 人），超出 ${effectiveCap} 人無法進入。`,
          });
          return;
        }

        const peerId = `exec-${crypto.randomBytes(4).toString('hex')}`;
        const displayName = sanitizeText(msg.displayName, 28) || '與會主管';
        const title = sanitizeText(msg.title, 28) || '部門主管';
        const department = sanitizeText(msg.department, 28) || '營運部';
        const agendaTopic = sanitizeText(msg.agendaTopic, 60);
        const shouldWait = !isHostReconnect && room.waitingRoomEnabled;

        const peer: InternalBoardroomPeer = {
          peerId,
          socket: ws,
          displayName,
          title,
          department,
          role: isHostReconnect ? 'host' : 'executive',
          joinedAt: new Date().toISOString(),
          micMuted: Boolean(msg.micMuted),
          camOff: Boolean(msg.camOff),
          screenSharing: false,
          handRaised: false,
          handRaisedAt: null,
          breakoutRoomId: null,
          agendaTopic,
          assignedTaskCount: 0,
          inWaitingRoom: shouldWait,
        };

        room.peers.set(peerId, peer);
        if (isHostReconnect) {
          room.hostPeerId = peerId;
          room.hostName = displayName;
        }
        attachedRoomId = roomId;
        attachedPeerId = peerId;

        if (shouldWait) {
          sendJson(ws, {
            type: 'boardroom:waiting',
            peerId,
            roomId: room.roomId,
            title: room.title,
            hostName: room.hostName,
          });
          broadcastState(room);
          return;
        }

        sendJson(ws, {
          type: 'boardroom:joined',
          peerId,
          role: peer.role,
          room: serializeBoardroom(room),
        });
        broadcastActive(
          room,
          {
            type: 'peer:joined',
            participant: {
              peerId: peer.peerId,
              displayName: peer.displayName,
              title: peer.title,
              department: peer.department,
              role: peer.role,
              joinedAt: peer.joinedAt,
              micMuted: peer.micMuted,
              camOff: peer.camOff,
              screenSharing: peer.screenSharing,
              handRaised: peer.handRaised,
              handRaisedAt: peer.handRaisedAt,
              breakoutRoomId: peer.breakoutRoomId,
              agendaTopic: peer.agendaTopic,
              assignedTaskCount: peer.assignedTaskCount,
            },
          },
          peerId
        );
        broadcastState(room);
        return;
      }

      // All subsequent messages require an active room & peer
      if (!attachedRoomId || !attachedPeerId) return;
      const room = boardrooms.get(attachedRoomId);
      if (!room) return;
      const peer = room.peers.get(attachedPeerId);
      if (!peer || peer.inWaitingRoom) return;

      const isModerator = peer.role === 'host' || peer.role === 'cohost';

      if (type === 'media:state') {
        if (typeof msg.micMuted === 'boolean') peer.micMuted = msg.micMuted;
        if (typeof msg.camOff === 'boolean') peer.camOff = msg.camOff;
        if (typeof msg.screenSharing === 'boolean') peer.screenSharing = msg.screenSharing;
        broadcastState(room);
        return;
      }

      if (type === 'hand:toggle') {
        const next = typeof msg.raised === 'boolean' ? msg.raised : !peer.handRaised;
        peer.handRaised = next;
        peer.handRaisedAt = next ? new Date().toISOString() : null;
        broadcastState(room);
        return;
      }

      if (type === 'participant:topic') {
        const requestedTargetId = sanitizeText(msg.targetPeerId, 48);
        const target =
          requestedTargetId && isModerator
            ? room.peers.get(requestedTargetId)
            : peer;
        if (!target || target.inWaitingRoom) return;
        target.agendaTopic = sanitizeText(msg.agendaTopic, 60);
        broadcastState(room);
        return;
      }

      if (type === 'participant:task_logged') {
        const targetId = sanitizeText(msg.targetPeerId, 48);
        const target = room.peers.get(targetId);
        if (!target || target.inWaitingRoom) return;
        target.assignedTaskCount = Math.min(999, (target.assignedTaskCount || 0) + 1);
        broadcastState(room);
        return;
      }

      if (type === 'transcript:append') {
        const text = sanitizeText(msg.text, 500);
        if (!text) return;
        const entryId =
          sanitizeText(msg.id, 40) || `tr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
        if (room.transcript.some((t) => t.id === entryId)) return; // idempotent

        const entry: BoardroomTranscriptEntry = {
          id: entryId,
          speakerPeerId: peer.peerId,
          speakerName: sanitizeText(msg.speakerName, 28) || peer.displayName,
          speakerTitle: sanitizeText(msg.speakerTitle, 28) || peer.title,
          roomId: peer.breakoutRoomId,
          roomName: getBreakoutRoomName(room, peer.breakoutRoomId),
          text,
          createdAt: new Date().toISOString(),
        };
        room.transcript.push(entry);
        if (room.transcript.length > 350) {
          room.transcript = room.transcript.slice(-350);
        }
        broadcastActive(room, { type: 'transcript:entry', entry });
        return;
      }

      if (type === 'sfu:cf_tracks') {
        const sessionId = sanitizeText(msg.sessionId, 160);
        const rawTracks = Array.isArray(msg.tracks) ? msg.tracks : [];
        if (sessionId) {
          const cleanTracks = rawTracks
            .slice(0, 6)
            .map((t: any) => ({
              trackName: sanitizeText(t?.trackName, 160),
              mid: typeof t?.mid === 'string' ? sanitizeText(t.mid, 32) : undefined,
              kind: typeof t?.kind === 'string' ? sanitizeText(t.kind, 16) : undefined,
            }))
            .filter((t) => t.trackName);
          room.cloudflareTracks.set(peer.peerId, { sessionId, tracks: cleanTracks });
          broadcastState(room);
        }
        return;
      }

      if (type === 'webrtc:signal') {
        const targetPeerId = sanitizeText(msg.targetPeerId, 48);
        const target = room.peers.get(targetPeerId);
        if (target && !target.inWaitingRoom && msg.signal) {
          sendJson(target.socket, {
            type: 'webrtc:signal',
            fromPeerId: peer.peerId,
            signal: msg.signal,
          });
        }
        return;
      }

      // Breakout room self-join (when breakout is active)
      if (type === 'breakout:switch') {
        const targetGroupId = msg.breakoutRoomId ? sanitizeText(msg.breakoutRoomId, 32) : null;
        if (targetGroupId && !room.breakoutRooms.some((b) => b.id === targetGroupId)) return;
        if (targetGroupId && !room.breakoutActive && !isModerator) return;
        peer.breakoutRoomId = targetGroupId;
        broadcastState(room);
        return;
      }

      // Moderator-only controls below
      if (!isModerator) return;

      if (type === 'room:security') {
        if (typeof msg.roomLocked === 'boolean') room.roomLocked = msg.roomLocked;
        if (typeof msg.waitingRoomEnabled === 'boolean') {
          room.waitingRoomEnabled = msg.waitingRoomEnabled;
        }
        if (typeof msg.watermarkEnabled === 'boolean') room.watermarkEnabled = msg.watermarkEnabled;
        broadcastState(room);
        return;
      }

      if (type === 'waiting:decide') {
        const targetId = sanitizeText(msg.targetPeerId, 48);
        const approve = Boolean(msg.approve ?? msg.allow);
        const waitingPeer = room.peers.get(targetId);
        if (!waitingPeer || !waitingPeer.inWaitingRoom) return;

        if (!approve) {
          sendJson(waitingPeer.socket, {
            type: 'boardroom:denied',
            reason: '會議主席未核准您進入本次機密高管會議',
          });
          room.peers.delete(targetId);
          broadcastState(room);
          return;
        }

        const currentActiveCount = Array.from(room.peers.values()).filter((p) => !p.inWaitingRoom).length;
        const effectiveCap = Math.min(HARD_MAX_BOARDROOM_PARTICIPANTS, room.maxParticipants);
        if (currentActiveCount >= effectiveCap) {
          sendJson(ws, {
            type: 'error',
            code: 'ROOM_FULL_12',
            message: `會議室已達 ${effectiveCap} 人上限（${currentActiveCount}/${effectiveCap} 人），超出 ${effectiveCap} 人無法再放行進入。`,
          });
          sendJson(waitingPeer.socket, {
            type: 'boardroom:denied',
            reason: `本系統限 1～${effectiveCap} 人同步會議／家族聚會／高管 AI 會議，目前人數已滿，超出 ${effectiveCap} 人無法進入。`,
          });
          room.peers.delete(targetId);
          broadcastState(room);
          return;
        }

        waitingPeer.inWaitingRoom = false;
        sendJson(waitingPeer.socket, {
          type: 'boardroom:joined',
          peerId: waitingPeer.peerId,
          role: waitingPeer.role,
          room: serializeBoardroom(room),
        });
        broadcastActive(
          room,
          {
            type: 'peer:joined',
            participant: {
              peerId: waitingPeer.peerId,
              displayName: waitingPeer.displayName,
              title: waitingPeer.title,
              department: waitingPeer.department,
              role: waitingPeer.role,
              joinedAt: waitingPeer.joinedAt,
              micMuted: waitingPeer.micMuted,
              camOff: waitingPeer.camOff,
              screenSharing: waitingPeer.screenSharing,
              handRaised: waitingPeer.handRaised,
              handRaisedAt: waitingPeer.handRaisedAt,
              breakoutRoomId: waitingPeer.breakoutRoomId,
              agendaTopic: waitingPeer.agendaTopic,
              assignedTaskCount: waitingPeer.assignedTaskCount,
            },
          },
          waitingPeer.peerId
        );
        broadcastState(room);
        return;
      }

      if (type === 'media:mute_peer') {
        const targetId = sanitizeText(msg.targetPeerId, 48);
        const target = room.peers.get(targetId);
        if (!target || target.inWaitingRoom || target.peerId === peer.peerId) return;
        target.micMuted = true;
        sendJson(target.socket, {
          type: 'host:force_mute',
          by: peer.displayName,
          single: true,
        });
        broadcastState(room);
        return;
      }

      if (type === 'room:spotlight') {
        const targetId = msg.targetPeerId ? sanitizeText(msg.targetPeerId, 48) : null;
        if (targetId) {
          const target = room.peers.get(targetId);
          if (!target || target.inWaitingRoom) return;
          room.spotlightPeerId = targetId;
        } else {
          room.spotlightPeerId = null;
        }
        broadcastState(room);
        return;
      }

      if (type === 'hand:lower_peer') {
        const targetId = sanitizeText(msg.targetPeerId, 48);
        const target = room.peers.get(targetId);
        if (!target || target.inWaitingRoom) return;
        target.handRaised = false;
        target.handRaisedAt = null;
        broadcastState(room);
        return;
      }

      if (type === 'host:mute_all') {
        for (const p of room.peers.values()) {
          if (p.peerId === peer.peerId || p.inWaitingRoom) continue;
          p.micMuted = true;
          sendJson(p.socket, { type: 'host:force_mute', by: peer.displayName });
        }
        broadcastState(room);
        return;
      }

      if (type === 'host:lower_all_hands') {
        for (const p of room.peers.values()) {
          p.handRaised = false;
          p.handRaisedAt = null;
        }
        broadcastState(room);
        return;
      }

      if (type === 'breakout:start') {
        const rawGroups = Array.isArray(msg.rooms) ? msg.rooms : [];
        if (rawGroups.length >= 2) {
          room.breakoutRooms = rawGroups
            .slice(0, 8)
            .map((g: any, idx: number) => ({
              id: sanitizeText(g?.id, 24) || `grp-${idx + 1}`,
              name: sanitizeText(g?.name, 40) || `第 ${idx + 1} 討論組`,
              topic: sanitizeText(g?.topic, 80) || '分組策略研議與行動共識',
            }));
        }
        const durationMin = Math.max(1, Math.min(60, Number(msg.durationMinutes) || 15));
        const autoAssign = msg.autoAssign !== false;

        if (autoAssign && room.breakoutRooms.length > 0) {
          const nonHosts = Array.from(room.peers.values()).filter(
            (p) => !p.inWaitingRoom && p.peerId !== room.hostPeerId
          );
          nonHosts.forEach((p, idx) => {
            p.breakoutRoomId = room.breakoutRooms[idx % room.breakoutRooms.length].id;
          });
        }

        room.breakoutActive = true;
        room.breakoutEndsAt = new Date(Date.now() + durationMin * 60_000).toISOString();
        room.lastBroadcastBanner = {
          text: `已啟動 ${room.breakoutRooms.length} 間分組討論室（限時 ${durationMin} 分鐘），各組發言將由 AI 分開彙整！`,
          sentBy: peer.displayName,
          sentAt: new Date().toISOString(),
        };

        if (room.breakoutTimer) clearTimeout(room.breakoutTimer);
        room.breakoutTimer = setTimeout(() => {
          const latest = boardrooms.get(room.roomId);
          if (latest && latest.breakoutActive) {
            recallAllBreakouts(latest, '分組討論倒數結束，全員已自動召回主會議室進行 AI 匯報！');
          }
        }, durationMin * 60_000);

        broadcastState(room);
        return;
      }

      if (type === 'breakout:assign') {
        const targetId = sanitizeText(msg.targetPeerId, 48);
        const groupId = msg.breakoutRoomId ? sanitizeText(msg.breakoutRoomId, 32) : null;
        const target = room.peers.get(targetId);
        if (!target || target.inWaitingRoom) return;
        target.breakoutRoomId = groupId;
        broadcastState(room);
        return;
      }

      if (type === 'breakout:broadcast') {
        const text = sanitizeText(msg.text, 200);
        if (!text) return;
        room.lastBroadcastBanner = {
          text,
          sentBy: peer.displayName,
          sentAt: new Date().toISOString(),
        };
        broadcastActive(room, {
          type: 'breakout:announcement',
          banner: room.lastBroadcastBanner,
        });
        broadcastState(room);
        return;
      }

      if (type === 'breakout:recall_all') {
        recallAllBreakouts(room, `主席「${peer.displayName}」已召回全體高管返回主會議室！`);
        return;
      }

      if (type === 'boardroom:end' && peer.role === 'host') {
        if (room.breakoutTimer) clearTimeout(room.breakoutTimer);
        if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
        broadcastActive(room, {
          type: 'boardroom:ended',
          reason: `會議主席「${peer.displayName}」已正式結束本次高管會議，AI 紀要已保存。`,
        });
        boardrooms.delete(room.roomId);
      }
    });
  });

  return wss;
}
