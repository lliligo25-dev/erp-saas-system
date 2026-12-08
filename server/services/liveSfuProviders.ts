/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'node:crypto';

export type LiveSfuEngine = 'mesh' | 'cloudflare' | 'livekit';
export type LiveSfuEnginePreference = 'auto' | LiveSfuEngine;

export interface SfuProvidersStatus {
  cloudflare: {
    configured: boolean;
    label: string;
    freeTierSummary: string;
  };
  livekit: {
    configured: boolean;
    label: string;
    freeTierSummary: string;
  };
  mesh: {
    configured: true;
    label: string;
    freeTierSummary: string;
  };
  recommendedEngine: LiveSfuEngine;
}

const SESSION_ID_REGEX = /^[a-zA-Z0-9_-]{8,128}$/;
const TRACK_NAME_REGEX = /^[a-zA-Z0-9._:-]{1,96}$/;
const MAX_SDP_LENGTH = 65_536;

function getCloudflareCredentials(): { appId: string; apiToken: string } | null {
  const appId = String(process.env.CLOUDFLARE_REALTIME_APP_ID || '').trim();
  const apiToken = String(process.env.CLOUDFLARE_REALTIME_API_TOKEN || '').trim();
  if (!appId || !apiToken) return null;
  if (!/^[a-zA-Z0-9_-]{4,128}$/.test(appId)) return null;
  return { appId, apiToken };
}

function getLiveKitCredentials(): { url: string; apiKey: string; apiSecret: string } | null {
  const rawUrl = String(process.env.LIVEKIT_URL || '').trim();
  const apiKey = String(process.env.LIVEKIT_API_KEY || '').trim();
  const apiSecret = String(process.env.LIVEKIT_API_SECRET || '').trim();
  if (!rawUrl || !apiKey || !apiSecret) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'wss:' && parsed.protocol !== 'ws:') return null;
    return { url: parsed.toString().replace(/\/+$/, ''), apiKey, apiSecret };
  } catch {
    return null;
  }
}

export function getSfuProvidersStatus(): SfuProvidersStatus {
  const cfOk = Boolean(getCloudflareCredentials());
  const lkOk = Boolean(getLiveKitCredentials());
  const recommendedEngine: LiveSfuEngine = cfOk ? 'cloudflare' : lkOk ? 'livekit' : 'mesh';

  return {
    cloudflare: {
      configured: cfOk,
      label: 'Cloudflare Realtime SFU',
      freeTierSummary: '每月前 1,000 GB 免費（主播上傳免計費・超高畫質千小時以上）',
    },
    livekit: {
      configured: lkOk,
      label: 'LiveKit Cloud SFU',
      freeTierSummary: '免綁卡每月送 5,000 分鐘＋50 GB（百人同時在線・支援開源自架）',
    },
    mesh: {
      configured: true,
      label: '內建 P2P 極速直連',
      freeTierSummary: '完全免費免設定（適合 2–4 人 1080p 面對面視訊與即時帶貨）',
    },
    recommendedEngine,
  };
}

export function resolveEffectiveSfuEngine(requested: unknown): LiveSfuEngine {
  const status = getSfuProvidersStatus();
  if (requested === 'cloudflare' && status.cloudflare.configured) return 'cloudflare';
  if (requested === 'livekit' && status.livekit.configured) return 'livekit';
  if (requested === 'mesh') return 'mesh';
  if (requested === 'auto') return status.recommendedEngine;
  return 'mesh';
}

function base64UrlEncode(input: string | Buffer): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

/**
 * Generates an official LiveKit HS256 JWT Access Token strictly on the server.
 */
export function createLiveKitAccessToken(params: {
  roomName: string;
  identity: string;
  name: string;
  canPublish: boolean;
  canSubscribe: boolean;
  ttlSeconds?: number;
}): { ok: true; url: string; token: string; expiresAt: string } | { ok: false; error: string } {
  const creds = getLiveKitCredentials();
  if (!creds) {
    return {
      ok: false,
      error: '伺服器尚未設定 LIVEKIT_URL / LIVEKIT_API_KEY / LIVEKIT_API_SECRET 環境變數',
    };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const ttl = Math.max(60, Math.min(3600, params.ttlSeconds ?? 900));
  const expSec = nowSec + ttl;

  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    iss: creds.apiKey,
    sub: params.identity,
    name: params.name,
    nbf: nowSec - 5,
    exp: expSec,
    jti: crypto.randomBytes(12).toString('hex'),
    video: {
      roomJoin: true,
      room: params.roomName,
      canPublish: params.canPublish,
      canSubscribe: params.canSubscribe,
      canPublishData: true,
    },
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = crypto
    .createHmac('sha256', creds.apiSecret)
    .update(signingInput)
    .digest();
  const token = `${signingInput}.${base64UrlEncode(signature)}`;

  return {
    ok: true,
    url: creds.url,
    token,
    expiresAt: new Date(expSec * 1000).toISOString(),
  };
}

interface SanitizedSessionDesc {
  type: 'offer' | 'answer';
  sdp: string;
}

function sanitizeSessionDescription(raw: unknown): SanitizedSessionDesc | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const type = obj.type === 'offer' || obj.type === 'answer' ? obj.type : null;
  const sdp = typeof obj.sdp === 'string' ? obj.sdp : '';
  if (!type || !sdp || sdp.length > MAX_SDP_LENGTH) return null;
  return { type, sdp };
}

interface SanitizedCfTrack {
  location: 'local' | 'remote';
  mid?: string;
  trackName: string;
  sessionId?: string;
}

function sanitizeCloudflareTracks(raw: unknown): SanitizedCfTrack[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 16) return null;
  const out: SanitizedCfTrack[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const rec = item as Record<string, unknown>;
    const location = rec.location === 'local' || rec.location === 'remote' ? rec.location : null;
    const trackName = typeof rec.trackName === 'string' ? rec.trackName.trim() : '';
    if (!location || !TRACK_NAME_REGEX.test(trackName)) return null;

    const entry: SanitizedCfTrack = { location, trackName };
    if (typeof rec.mid === 'string' && /^[a-zA-Z0-9_-]{1,24}$/.test(rec.mid.trim())) {
      entry.mid = rec.mid.trim();
    }
    if (location === 'remote') {
      const sid = typeof rec.sessionId === 'string' ? rec.sessionId.trim() : '';
      if (!SESSION_ID_REGEX.test(sid)) return null;
      entry.sessionId = sid;
    }
    out.push(entry);
  }
  return out;
}

async function callCloudflareRealtimeApi(
  pathSuffix: string,
  method: 'POST' | 'PUT',
  body?: Record<string, unknown>
): Promise<{ status: number; data: Record<string, unknown> }> {
  const creds = getCloudflareCredentials();
  if (!creds) {
    return {
      status: 503,
      data: {
        ok: false,
        error: '伺服器尚未設定 CLOUDFLARE_REALTIME_APP_ID / CLOUDFLARE_REALTIME_API_TOKEN 環境變數',
      },
    };
  }

  // Strictly anchored to Cloudflare's official Realtime SFU API origin
  const url = `https://rtc.live.cloudflare.com/v1/apps/${encodeURIComponent(creds.appId)}${pathSuffix}`;
  const resp = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${creds.apiToken}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await resp.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    parsed = { errorDescription: text.slice(0, 240) };
  }

  return { status: resp.status, data: parsed };
}

export async function proxyCloudflareCreateSession(rawBody: Record<string, unknown>) {
  const sd = rawBody.sessionDescription
    ? sanitizeSessionDescription(rawBody.sessionDescription)
    : undefined;
  if (rawBody.sessionDescription && !sd) {
    return { status: 400, data: { ok: false, error: '無效的 SDP 內容' } };
  }
  return callCloudflareRealtimeApi('/sessions/new', 'POST', sd ? { sessionDescription: sd } : undefined);
}

export async function proxyCloudflareAddTracks(
  sessionId: string,
  rawBody: Record<string, unknown>,
  allowLocalPublish: boolean
) {
  if (!SESSION_ID_REGEX.test(sessionId)) {
    return { status: 400, data: { ok: false, error: '無效的 Cloudflare Session ID' } };
  }
  const tracks = sanitizeCloudflareTracks(rawBody.tracks);
  if (!tracks) {
    return { status: 400, data: { ok: false, error: '無效的影音軌道參數' } };
  }
  if (!allowLocalPublish && tracks.some((t) => t.location === 'local')) {
    return { status: 403, data: { ok: false, error: '僅限主播或已核准上麥來賓推流' } };
  }
  const payload: Record<string, unknown> = { tracks };
  if (rawBody.sessionDescription) {
    const sd = sanitizeSessionDescription(rawBody.sessionDescription);
    if (!sd) {
      return { status: 400, data: { ok: false, error: '無效的 SDP 內容' } };
    }
    payload.sessionDescription = sd;
  }
  return callCloudflareRealtimeApi(`/sessions/${encodeURIComponent(sessionId)}/tracks/new`, 'POST', payload);
}

export async function proxyCloudflareRenegotiate(
  sessionId: string,
  rawBody: Record<string, unknown>
) {
  if (!SESSION_ID_REGEX.test(sessionId)) {
    return { status: 400, data: { ok: false, error: '無效的 Cloudflare Session ID' } };
  }
  const sd = sanitizeSessionDescription(rawBody.sessionDescription);
  if (!sd) {
    return { status: 400, data: { ok: false, error: '無效的 Renegotiate SDP 內容' } };
  }
  return callCloudflareRealtimeApi(`/sessions/${encodeURIComponent(sessionId)}/renegotiate`, 'PUT', {
    sessionDescription: sd,
  });
}
