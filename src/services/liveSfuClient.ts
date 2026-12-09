/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Room,
  RoomEvent,
  Track,
  VideoQuality,
  type LocalTrackPublication,
  type RemoteParticipant,
} from 'livekit-client';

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

export interface CloudflarePeerTrackBundle {
  peerId: string;
  sessionId: string;
  tracks: Array<{
    trackName: string;
    kind: 'audio' | 'video';
  }>;
  updatedAt: string;
}

export interface SfuLiveStats {
  rttMs: number | null;
  resolution: string | null;
}

export interface SfuVideoEncodingProfile {
  maxBitrate: number;
  maxFramerate: number;
  degradationPreference: RTCDegradationPreference;
  contentHint: 'motion' | 'detail';
}

export const DEFAULT_DESKTOP_HD_PROFILE: SfuVideoEncodingProfile = {
  maxBitrate: 3_000_000,
  maxFramerate: 30,
  degradationPreference: 'balanced',
  contentHint: 'motion',
};

async function tuneVideoSenderEncoding(
  sender: RTCRtpSender | null | undefined,
  profile: SfuVideoEncodingProfile
): Promise<void> {
  if (!sender || !sender.track || sender.track.kind !== 'video') return;
  try {
    if ('contentHint' in sender.track) {
      (sender.track as MediaStreamTrack & { contentHint: string }).contentHint =
        profile.contentHint;
    }
  } catch {
    // ignore unsupported contentHint
  }
  try {
    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    params.degradationPreference = profile.degradationPreference;
    params.encodings[0] = {
      ...params.encodings[0],
      maxBitrate: profile.maxBitrate,
      maxFramerate: profile.maxFramerate,
      scaleResolutionDownBy: 1,
      priority: 'high',
      networkPriority: 'high',
    };
    await sender.setParameters(params);
  } catch {
    // ignore transient setParameters rejections during negotiation
  }
}

export interface UnifiedSfuTransport {
  readonly engine: 'cloudflare' | 'livekit';
  publishLocalStream(stream: MediaStream): Promise<void>;
  unpublishLocalStream(): Promise<void>;
  replaceVideoTrack(newTrack: MediaStreamTrack): Promise<void>;
  replaceAudioTrack?(newTrack: MediaStreamTrack): Promise<void>;
  applyVideoEncodingProfile(profile: SfuVideoEncodingProfile): Promise<void>;
  syncCloudflareTracks?(
    bundles: Record<string, CloudflarePeerTrackBundle>,
    myPeerId: string
  ): void;
  getLiveStats(): Promise<SfuLiveStats>;
  close(): Promise<void>;
}

const CF_RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.l.google.com:19302' },
  ],
  bundlePolicy: 'max-bundle',
  rtcpMuxPolicy: 'require',
};

function buildApiBase(originBase?: string): string {
  const cleaned = (originBase || '').trim().replace(/\/+$/, '');
  return cleaned;
}

export async function fetchSfuProvidersStatus(
  originBase?: string
): Promise<SfuProvidersStatus | null> {
  try {
    const base = buildApiBase(originBase);
    const resp = await fetch(`${base}/api/live/sfu/providers`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as Partial<SfuProvidersStatus> & { ok?: boolean };
    if (!data.cloudflare || !data.livekit || !data.mesh || !data.recommendedEngine) {
      return null;
    }
    return {
      cloudflare: data.cloudflare,
      livekit: data.livekit,
      mesh: data.mesh,
      recommendedEngine: data.recommendedEngine,
    };
  } catch {
    return null;
  }
}

async function readPeerConnectionStats(pc: RTCPeerConnection | null): Promise<SfuLiveStats> {
  if (!pc || pc.connectionState === 'closed') {
    return { rttMs: null, resolution: null };
  }
  let rttMs: number | null = null;
  let resolution: string | null = null;
  try {
    const stats = await pc.getStats();
    stats.forEach((report) => {
      if (report.type === 'candidate-pair' && report.state === 'succeeded') {
        const rtt =
          typeof report.currentRoundTripTime === 'number'
            ? report.currentRoundTripTime
            : typeof report.roundTripTime === 'number'
            ? report.roundTripTime
            : null;
        if (rtt !== null && Number.isFinite(rtt)) {
          const ms = Math.round(rtt * 1000);
          rttMs = rttMs === null ? ms : Math.min(rttMs, ms);
        }
      }
      if (
        (report.type === 'outbound-rtp' || report.type === 'inbound-rtp') &&
        report.kind === 'video'
      ) {
        const w = typeof report.frameWidth === 'number' ? report.frameWidth : 0;
        const h = typeof report.frameHeight === 'number' ? report.frameHeight : 0;
        if (w > 0 && h > 0) {
          const fps =
            typeof report.framesPerSecond === 'number' && report.framesPerSecond > 0
              ? Math.round(report.framesPerSecond)
              : null;
          resolution = fps ? `${w}×${h} · ${fps}fps` : `${w}×${h}`;
        }
      }
    });
  } catch {
    // ignore transient stats failures
  }
  return { rttMs, resolution };
}

/**
 * Cloudflare Realtime SFU Transport
 * Communicates strictly through our server-authoritative /api/live/sfu/cloudflare/* proxy.
 */
export class CloudflareRealtimeSfuTransport implements UnifiedSfuTransport {
  readonly engine = 'cloudflare' as const;

  private readonly apiBase: string;
  private readonly roomId: string;
  private readonly peerId: string;
  private readonly onRemoteStreamsChange: (streams: Record<string, MediaStream>) => void;
  private readonly onPublishedTracks: (
    sessionId: string,
    tracks: Array<{ trackName: string; kind: 'audio' | 'video' }>
  ) => void;
  private readonly onError?: (msg: string) => void;

  private pc: RTCPeerConnection | null = null;
  private sessionId: string | null = null;
  private closed = false;
  private queue: Promise<void> = Promise.resolve();
  private publishSeq = 0;

  private localTransceivers: Array<{
    kind: 'audio' | 'video';
    trackName: string;
    transceiver: RTCRtpTransceiver;
  }> = [];

  private pulledTrackKeys = new Set<string>();
  private midToPeerId = new Map<string, string>();
  private remoteStreams = new Map<string, MediaStream>();
  private encodingProfile: SfuVideoEncodingProfile;

  constructor(options: {
    apiOrigin?: string;
    roomId: string;
    peerId: string;
    initialEncodingProfile?: SfuVideoEncodingProfile;
    onRemoteStreamsChange: (streams: Record<string, MediaStream>) => void;
    onPublishedTracks: (
      sessionId: string,
      tracks: Array<{ trackName: string; kind: 'audio' | 'video' }>
    ) => void;
    onError?: (msg: string) => void;
  }) {
    this.apiBase = buildApiBase(options.apiOrigin);
    this.roomId = options.roomId;
    this.peerId = options.peerId;
    this.encodingProfile = options.initialEncodingProfile || DEFAULT_DESKTOP_HD_PROFILE;
    this.onRemoteStreamsChange = options.onRemoteStreamsChange;
    this.onPublishedTracks = options.onPublishedTracks;
    this.onError = options.onError;
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  private emitRemoteStreams(): void {
    const record: Record<string, MediaStream> = {};
    this.remoteStreams.forEach((stream, pid) => {
      if (stream.getTracks().length > 0) {
        record[pid] = stream;
      }
    });
    this.onRemoteStreamsChange(record);
  }

  private attachRemoteTrack(peerId: string, track: MediaStreamTrack): void {
    let stream = this.remoteStreams.get(peerId);
    if (!stream) {
      stream = new MediaStream();
      this.remoteStreams.set(peerId, stream);
    }
    const existing = stream.getTracks().find((t) => t.id === track.id);
    if (!existing) {
      stream.addTrack(track);
    }
    this.emitRemoteStreams();
  }

  private async ensureSession(): Promise<void> {
    if (this.closed) throw new Error('Cloudflare SFU transport is closed');
    if (this.pc && this.sessionId) return;

    const pc = new RTCPeerConnection(CF_RTC_CONFIG);
    this.pc = pc;

    pc.ontrack = (event) => {
      const receiver = event.receiver as RTCRtpReceiver & {
        playoutDelayHint?: number;
        jitterBufferTarget?: number;
      };
      try {
        if ('playoutDelayHint' in receiver) {
          receiver.playoutDelayHint = 0.03;
        }
        if ('jitterBufferTarget' in receiver) {
          receiver.jitterBufferTarget = 30;
        }
      } catch {
        // ignore unsupported receiver hints
      }
      const mid = event.transceiver?.mid;
      if (!mid) return;
      const remotePeerId = this.midToPeerId.get(mid);
      if (!remotePeerId) return;
      this.attachRemoteTrack(remotePeerId, event.track);
    };

    const resp = await fetch(`${this.apiBase}/api/live/sfu/cloudflare/sessions/new`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomId: this.roomId, peerId: this.peerId }),
    });
    const data = (await resp.json()) as { sessionId?: string; error?: string };
    if (!resp.ok || !data.sessionId) {
      throw new Error(data.error || 'Cloudflare Realtime SFU 建立連線失敗');
    }
    this.sessionId = data.sessionId;
  }

  async connect(localStream?: MediaStream | null): Promise<void> {
    return this.enqueue(async () => {
      await this.ensureSession();
      if (localStream && localStream.getTracks().length > 0) {
        await this.publishLocalStreamInternal(localStream);
      }
    });
  }

  private async publishLocalStreamInternal(stream: MediaStream): Promise<void> {
    if (this.closed) return;
    await this.ensureSession();
    const pc = this.pc!;
    const sessionId = this.sessionId!;

    // Stop any previous local transceivers before publishing fresh tracks
    for (const item of this.localTransceivers) {
      try {
        await item.transceiver.sender.replaceTrack(null);
        item.transceiver.direction = 'inactive';
      } catch {
        // ignore
      }
    }
    this.localTransceivers = [];

    const tracks = stream.getTracks().filter((t) => t.readyState === 'live');
    if (tracks.length === 0) {
      this.onPublishedTracks(sessionId, []);
      return;
    }

    this.publishSeq += 1;
    const seq = this.publishSeq;
    const created: Array<{
      kind: 'audio' | 'video';
      trackName: string;
      transceiver: RTCRtpTransceiver;
    }> = [];

    for (const track of tracks) {
      const kind = track.kind === 'audio' ? 'audio' : 'video';
      if (kind === 'video') {
        try {
          if ('contentHint' in track) {
            (track as MediaStreamTrack & { contentHint: string }).contentHint =
              this.encodingProfile.contentHint;
          }
        } catch {
          // ignore
        }
      }
      const transceiver = pc.addTransceiver(track, {
        direction: 'sendonly',
        sendEncodings:
          kind === 'video'
            ? [
                {
                  maxBitrate: this.encodingProfile.maxBitrate,
                  maxFramerate: this.encodingProfile.maxFramerate,
                  scaleResolutionDownBy: 1,
                },
              ]
            : undefined,
      });
      const trackName = `${this.peerId}_${kind}_${seq}`;
      created.push({ kind, trackName, transceiver });
    }

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    const trackPayload = created
      .filter((item) => Boolean(item.transceiver.mid))
      .map((item) => ({
        location: 'local' as const,
        mid: item.transceiver.mid!,
        trackName: item.trackName,
      }));

    if (trackPayload.length === 0 || !pc.localDescription?.sdp) {
      return;
    }

    const resp = await fetch(
      `${this.apiBase}/api/live/sfu/cloudflare/sessions/${encodeURIComponent(sessionId)}/tracks/new`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: this.roomId,
          peerId: this.peerId,
          sessionDescription: {
            type: pc.localDescription.type,
            sdp: pc.localDescription.sdp,
          },
          tracks: trackPayload,
        }),
      }
    );

    const data = (await resp.json()) as {
      sessionDescription?: RTCSessionDescriptionInit;
      error?: string;
      errorDescription?: string;
    };
    if (!resp.ok || !data.sessionDescription) {
      throw new Error(data.error || data.errorDescription || 'Cloudflare 推流軌道註冊失敗');
    }

    await pc.setRemoteDescription(new RTCSessionDescription(data.sessionDescription));
    this.localTransceivers = created;

    for (const item of created) {
      if (item.kind === 'video') {
        await tuneVideoSenderEncoding(item.transceiver.sender, this.encodingProfile);
      }
    }

    this.onPublishedTracks(
      sessionId,
      created.map((item) => ({ trackName: item.trackName, kind: item.kind }))
    );
  }

  async publishLocalStream(stream: MediaStream): Promise<void> {
    return this.enqueue(async () => {
      await this.publishLocalStreamInternal(stream);
    });
  }

  async unpublishLocalStream(): Promise<void> {
    return this.enqueue(async () => {
      for (const item of this.localTransceivers) {
        try {
          await item.transceiver.sender.replaceTrack(null);
          item.transceiver.direction = 'inactive';
        } catch {
          // ignore
        }
      }
      this.localTransceivers = [];
      if (this.sessionId) {
        this.onPublishedTracks(this.sessionId, []);
      }
    });
  }

  async replaceVideoTrack(newTrack: MediaStreamTrack): Promise<void> {
    return this.enqueue(async () => {
      const videoEntry = this.localTransceivers.find((item) => item.kind === 'video');
      if (videoEntry) {
        await videoEntry.transceiver.sender.replaceTrack(newTrack);
        await tuneVideoSenderEncoding(videoEntry.transceiver.sender, this.encodingProfile);
      }
    });
  }

  async replaceAudioTrack(newTrack: MediaStreamTrack): Promise<void> {
    return this.enqueue(async () => {
      const audioEntry = this.localTransceivers.find((item) => item.kind === 'audio');
      if (audioEntry) {
        await audioEntry.transceiver.sender.replaceTrack(newTrack);
      }
    });
  }

  async applyVideoEncodingProfile(profile: SfuVideoEncodingProfile): Promise<void> {
    this.encodingProfile = profile;
    return this.enqueue(async () => {
      const videoEntry = this.localTransceivers.find((item) => item.kind === 'video');
      if (videoEntry) {
        await tuneVideoSenderEncoding(videoEntry.transceiver.sender, profile);
      }
    });
  }

  syncCloudflareTracks(
    bundles: Record<string, CloudflarePeerTrackBundle>,
    myPeerId: string
  ): void {
    if (this.closed) return;
    void this.enqueue(async () => {
      if (this.closed) return;
      await this.ensureSession();
      const pc = this.pc!;
      const sessionId = this.sessionId!;

      // Clean up streams for peers who left or unpublished
      const activeRemotePeerIds = new Set<string>();
      const tracksToPull: Array<{
        peerId: string;
        sessionId: string;
        trackName: string;
        key: string;
      }> = [];

      Object.values(bundles || {}).forEach((bundle) => {
        if (!bundle || bundle.peerId === myPeerId) return;
        if (!bundle.sessionId || !Array.isArray(bundle.tracks) || bundle.tracks.length === 0) {
          return;
        }
        activeRemotePeerIds.add(bundle.peerId);
        bundle.tracks.forEach((t) => {
          const key = `${bundle.peerId}:${bundle.sessionId}:${t.trackName}`;
          if (!this.pulledTrackKeys.has(key)) {
            tracksToPull.push({
              peerId: bundle.peerId,
              sessionId: bundle.sessionId,
              trackName: t.trackName,
              key,
            });
          }
        });
      });

      let streamsChanged = false;
      Array.from(this.remoteStreams.keys()).forEach((existingPeerId) => {
        if (!activeRemotePeerIds.has(existingPeerId)) {
          this.remoteStreams.delete(existingPeerId);
          streamsChanged = true;
        }
      });
      if (streamsChanged) {
        this.emitRemoteStreams();
      }

      if (tracksToPull.length === 0) return;

      const resp = await fetch(
        `${this.apiBase}/api/live/sfu/cloudflare/sessions/${encodeURIComponent(sessionId)}/tracks/new`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            roomId: this.roomId,
            peerId: this.peerId,
            tracks: tracksToPull.map((item) => ({
              location: 'remote',
              sessionId: item.sessionId,
              trackName: item.trackName,
            })),
          }),
        }
      );

      const data = (await resp.json()) as {
        requiresImmediateRenegotiation?: boolean;
        sessionDescription?: RTCSessionDescriptionInit;
        tracks?: Array<{
          mid?: string;
          trackName?: string;
          sessionId?: string;
          errorCode?: string;
        }>;
        error?: string;
      };

      if (!resp.ok) {
        this.onError?.(data.error || 'Cloudflare SFU 拉取遠端影像失敗');
        return;
      }

      const keyLookup = new Map(
        tracksToPull.map((item) => [`${item.sessionId}:${item.trackName}`, item])
      );

      if (Array.isArray(data.tracks)) {
        data.tracks.forEach((t) => {
          if (t.errorCode || !t.mid || !t.sessionId || !t.trackName) return;
          const matched = keyLookup.get(`${t.sessionId}:${t.trackName}`);
          if (matched) {
            this.midToPeerId.set(t.mid, matched.peerId);
            this.pulledTrackKeys.add(matched.key);
          }
        });
      }

      if (data.requiresImmediateRenegotiation && data.sessionDescription) {
        await pc.setRemoteDescription(new RTCSessionDescription(data.sessionDescription));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        if (pc.localDescription?.sdp) {
          await fetch(
            `${this.apiBase}/api/live/sfu/cloudflare/sessions/${encodeURIComponent(sessionId)}/renegotiate`,
            {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                roomId: this.roomId,
                peerId: this.peerId,
                sessionDescription: {
                  type: pc.localDescription.type,
                  sdp: pc.localDescription.sdp,
                },
              }),
            }
          );
        }

        // Catch any tracks bound on transceivers synchronously during setRemoteDescription
        pc.getTransceivers().forEach((tr) => {
          if (!tr.mid || !tr.receiver?.track) return;
          const remotePeerId = this.midToPeerId.get(tr.mid);
          if (remotePeerId) {
            this.attachRemoteTrack(remotePeerId, tr.receiver.track);
          }
        });
      }
    }).catch((err) => {
      if (!this.closed) {
        this.onError?.(err instanceof Error ? err.message : 'Cloudflare SFU 同步遠端串流失敗');
      }
    });
  }

  async getLiveStats(): Promise<SfuLiveStats> {
    return readPeerConnectionStats(this.pc);
  }

  async close(): Promise<void> {
    this.closed = true;
    this.localTransceivers = [];
    this.pulledTrackKeys.clear();
    this.midToPeerId.clear();
    this.remoteStreams.clear();
    if (this.pc) {
      try {
        this.pc.close();
      } catch {
        // ignore
      }
      this.pc = null;
    }
    this.sessionId = null;
  }
}

/**
 * LiveKit Cloud SFU Transport
 * Authenticates via server-signed HS256 JWT from /api/live/sfu/livekit/token.
 */
export class LiveKitSfuTransport implements UnifiedSfuTransport {
  readonly engine = 'livekit' as const;

  private readonly apiBase: string;
  private readonly roomId: string;
  private readonly peerId: string;
  private readonly onRemoteStreamsChange: (streams: Record<string, MediaStream>) => void;
  private readonly onError?: (msg: string) => void;

  private room: Room | null = null;
  private canPublish = false;
  private closed = false;
  private publishedTracks: LocalTrackPublication[] = [];
  private encodingProfile: SfuVideoEncodingProfile;

  constructor(options: {
    apiOrigin?: string;
    roomId: string;
    peerId: string;
    initialEncodingProfile?: SfuVideoEncodingProfile;
    onRemoteStreamsChange: (streams: Record<string, MediaStream>) => void;
    onError?: (msg: string) => void;
  }) {
    this.apiBase = buildApiBase(options.apiOrigin);
    this.roomId = options.roomId;
    this.peerId = options.peerId;
    this.encodingProfile = options.initialEncodingProfile || DEFAULT_DESKTOP_HD_PROFILE;
    this.onRemoteStreamsChange = options.onRemoteStreamsChange;
    this.onError = options.onError;
  }

  private rebuildRemoteStreams(): void {
    const room = this.room;
    if (!room) {
      this.onRemoteStreamsChange({});
      return;
    }
    const next: Record<string, MediaStream> = {};
    room.remoteParticipants.forEach((participant: RemoteParticipant) => {
      const tracks: MediaStreamTrack[] = [];
      participant.trackPublications.forEach((pub) => {
        if (pub.kind === Track.Kind.Video && typeof pub.setVideoQuality === 'function') {
          try {
            pub.setVideoQuality(VideoQuality.HIGH);
          } catch {
            // ignore
          }
        }
        if (pub.isSubscribed && pub.track?.mediaStreamTrack) {
          tracks.push(pub.track.mediaStreamTrack);
        }
      });
      if (tracks.length > 0) {
        next[participant.identity] = new MediaStream(tracks);
      }
    });
    this.onRemoteStreamsChange(next);
  }

  private async fetchToken(): Promise<{ url: string; token: string; canPublish: boolean }> {
    const resp = await fetch(`${this.apiBase}/api/live/sfu/livekit/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomId: this.roomId, peerId: this.peerId }),
    });
    const data = (await resp.json()) as {
      ok?: boolean;
      url?: string;
      token?: string;
      canPublish?: boolean;
      error?: string;
    };
    if (!resp.ok || !data.ok || !data.url || !data.token) {
      throw new Error(data.error || '取得 LiveKit 權杖失敗');
    }
    return {
      url: data.url,
      token: data.token,
      canPublish: Boolean(data.canPublish),
    };
  }

  async connect(localStream?: MediaStream | null): Promise<void> {
    if (this.closed) return;
    if (this.room) {
      await this.room.disconnect().catch(() => {});
      this.room = null;
      this.publishedTracks = [];
    }

    const { url, token, canPublish } = await this.fetchToken();
    if (this.closed) return;
    this.canPublish = canPublish;

    // IMPORTANT: adaptiveStream MUST be false when rendering remote tracks via custom <video srcObject>
    // instead of track.attach(), otherwise LiveKit throttles remote video down to 180p/360p!
    const room = new Room({
      adaptiveStream: false,
      dynacast: false,
    });
    this.room = room;

    const sync = () => this.rebuildRemoteStreams();
    room.on(RoomEvent.TrackSubscribed, sync);
    room.on(RoomEvent.TrackUnsubscribed, sync);
    room.on(RoomEvent.TrackMuted, sync);
    room.on(RoomEvent.TrackUnmuted, sync);
    room.on(RoomEvent.ParticipantDisconnected, sync);
    room.on(RoomEvent.Disconnected, () => {
      if (!this.closed) {
        this.onRemoteStreamsChange({});
      }
    });

    await room.connect(url, token);
    if (this.closed) {
      await room.disconnect().catch(() => {});
      return;
    }

    this.rebuildRemoteStreams();
    if (localStream && canPublish) {
      await this.publishTracksInternal(localStream);
    }
  }

  private async publishTracksInternal(stream: MediaStream): Promise<void> {
    const room = this.room;
    if (!room || this.closed) return;

    await this.unpublishLocalStream();

    const tracks = stream.getTracks().filter((t) => t.readyState === 'live');
    for (const track of tracks) {
      const isVideo = track.kind === 'video';
      if (isVideo) {
        try {
          if ('contentHint' in track) {
            (track as MediaStreamTrack & { contentHint: string }).contentHint =
              this.encodingProfile.contentHint;
          }
        } catch {
          // ignore
        }
      }
      const source = isVideo ? Track.Source.Camera : Track.Source.Microphone;
      const pub = await room.localParticipant.publishTrack(track, {
        source,
        simulcast: false,
        degradationPreference: isVideo ? this.encodingProfile.degradationPreference : undefined,
        videoEncoding: isVideo
          ? {
              maxBitrate: this.encodingProfile.maxBitrate,
              maxFramerate: this.encodingProfile.maxFramerate,
            }
          : undefined,
        stopMicTrackOnMute: false,
      });
      this.publishedTracks.push(pub);
      if (isVideo && pub.track?.sender) {
        await tuneVideoSenderEncoding(pub.track.sender, this.encodingProfile);
      }
    }
  }

  async publishLocalStream(stream: MediaStream): Promise<void> {
    if (this.closed) return;
    if (!this.room || !this.canPublish) {
      // Viewer upgraded to co-host: reconnect with freshly minted server token (canPublish: true)
      await this.connect(stream);
      return;
    }
    await this.publishTracksInternal(stream);
  }

  async unpublishLocalStream(): Promise<void> {
    const room = this.room;
    if (!room) return;
    for (const pub of this.publishedTracks) {
      try {
        if (pub.track) {
          await room.localParticipant.unpublishTrack(pub.track, false);
        }
      } catch {
        // ignore
      }
    }
    this.publishedTracks = [];
  }

  async replaceVideoTrack(newTrack: MediaStreamTrack): Promise<void> {
    const room = this.room;
    if (!room || this.closed) return;
    const videoPub = this.publishedTracks.find((p) => p.kind === Track.Kind.Video);
    if (videoPub?.track && typeof videoPub.track.replaceTrack === 'function') {
      try {
        await videoPub.track.replaceTrack(newTrack);
        if (videoPub.track.sender) {
          await tuneVideoSenderEncoding(videoPub.track.sender, this.encodingProfile);
        }
        return;
      } catch {
        // fallback to republish
      }
    }
    if (videoPub?.track) {
      await room.localParticipant.unpublishTrack(videoPub.track, false).catch(() => {});
      this.publishedTracks = this.publishedTracks.filter((p) => p !== videoPub);
    }
    const pub = await room.localParticipant.publishTrack(newTrack, {
      source: Track.Source.Camera,
      simulcast: false,
      degradationPreference: this.encodingProfile.degradationPreference,
      videoEncoding: {
        maxBitrate: this.encodingProfile.maxBitrate,
        maxFramerate: this.encodingProfile.maxFramerate,
      },
    });
    this.publishedTracks.push(pub);
    if (pub.track?.sender) {
      await tuneVideoSenderEncoding(pub.track.sender, this.encodingProfile);
    }
  }

  async replaceAudioTrack(newTrack: MediaStreamTrack): Promise<void> {
    const room = this.room;
    if (!room || this.closed) return;
    const audioPub = this.publishedTracks.find((p) => p.kind === Track.Kind.Audio);
    if (audioPub?.track && typeof audioPub.track.replaceTrack === 'function') {
      try {
        await audioPub.track.replaceTrack(newTrack);
        return;
      } catch {
        // fallback to republish
      }
    }
    if (audioPub?.track) {
      await room.localParticipant.unpublishTrack(audioPub.track, false).catch(() => {});
      this.publishedTracks = this.publishedTracks.filter((p) => p !== audioPub);
    }
    const pub = await room.localParticipant.publishTrack(newTrack, {
      source: Track.Source.Microphone,
    });
    this.publishedTracks.push(pub);
  }

  async applyVideoEncodingProfile(profile: SfuVideoEncodingProfile): Promise<void> {
    this.encodingProfile = profile;
    const videoPub = this.publishedTracks.find((p) => p.kind === Track.Kind.Video);
    if (videoPub?.track?.sender) {
      await tuneVideoSenderEncoding(videoPub.track.sender, profile);
    }
  }

  async getLiveStats(): Promise<SfuLiveStats> {
    const room = this.room;
    if (!room) return { rttMs: null, resolution: null };
    let rttMs: number | null = null;
    let resolution: string | null = null;

    const inspectReport = (stats: RTCStatsReport | undefined) => {
      if (!stats) return;
      stats.forEach((report) => {
        if (report.type === 'candidate-pair' && report.state === 'succeeded') {
          const rtt =
            typeof report.currentRoundTripTime === 'number'
              ? report.currentRoundTripTime
              : null;
          if (rtt !== null && Number.isFinite(rtt)) {
            const ms = Math.round(rtt * 1000);
            rttMs = rttMs === null ? ms : Math.min(rttMs, ms);
          }
        }
        if (
          (report.type === 'outbound-rtp' || report.type === 'inbound-rtp') &&
          report.kind === 'video'
        ) {
          const w = typeof report.frameWidth === 'number' ? report.frameWidth : 0;
          const h = typeof report.frameHeight === 'number' ? report.frameHeight : 0;
          if (w > 0 && h > 0) {
            const fps =
              typeof report.framesPerSecond === 'number' && report.framesPerSecond > 0
                ? Math.round(report.framesPerSecond)
                : null;
            resolution = fps ? `${w}×${h} · ${fps}fps` : `${w}×${h}`;
          }
        }
      });
    };

    try {
      for (const pub of this.publishedTracks) {
        if (pub.kind === Track.Kind.Video && pub.track) {
          const report = await pub.track.getRTCStatsReport();
          inspectReport(report);
        }
      }
      if (!resolution) {
        for (const participant of room.remoteParticipants.values()) {
          for (const pub of participant.trackPublications.values()) {
            if (pub.kind === Track.Kind.Video && pub.track) {
              const report = await pub.track.getRTCStatsReport();
              inspectReport(report);
              if (resolution) break;
            }
          }
          if (resolution) break;
        }
      }
    } catch {
      // ignore transient stats failures
    }

    return { rttMs, resolution };
  }

  async close(): Promise<void> {
    this.closed = true;
    this.publishedTracks = [];
    if (this.room) {
      try {
        await this.room.disconnect();
      } catch {
        // ignore
      }
      this.room = null;
    }
  }
}
