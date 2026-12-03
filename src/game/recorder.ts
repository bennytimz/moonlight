// Voice notes and hums: MediaRecorder with Opus/WebM, falling back to MP4/AAC
// for iOS Safari. Uploaded straight to Netlify Server, which keeps them in Blobs.

import { session } from '../lib/net';

const CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/aac', 'audio/ogg;codecs=opus'];

export function pickMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const m of CANDIDATES) if (MediaRecorder.isTypeSupported?.(m)) return m;
  return '';
}

export const canRecord = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

/** Ask once for the microphone, then let it go. */
export async function askMic(): Promise<boolean> {
  if (!canRecord()) return false;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach((t) => t.stop());
    return true;
  } catch {
    return false;
  }
}

export interface Take {
  blob: Blob;
  mime: string;
  duration: number;
  url: string;
}

export class Recorder {
  private rec: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private started = 0;
  private timer: number | undefined;
  private done: ((t: Take | null) => void) | null = null;
  level = 0;
  private analyser: AnalyserNode | null = null;
  private actx: AudioContext | null = null;

  async start(maxSeconds: number, onAutoStop: (t: Take | null) => void) {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const mime = pickMime() ?? '';
    this.rec = new MediaRecorder(this.stream, mime ? { mimeType: mime, audioBitsPerSecond: 40000 } : { audioBitsPerSecond: 40000 });
    this.chunks = [];
    this.rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
    this.rec.start(250);
    this.started = performance.now();
    this.timer = window.setTimeout(async () => onAutoStop(await this.stop()), maxSeconds * 1000);
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      this.actx = new AC();
      const src = this.actx.createMediaStreamSource(this.stream);
      this.analyser = this.actx.createAnalyser();
      this.analyser.fftSize = 256;
      src.connect(this.analyser);
    } catch {
      /* level meter is optional */
    }
  }

  meter(): number {
    if (!this.analyser) return 0;
    const d = new Uint8Array(this.analyser.fftSize);
    this.analyser.getByteTimeDomainData(d);
    let peak = 0;
    for (const v of d) peak = Math.max(peak, Math.abs(v - 128));
    return Math.min(1, peak / 64);
  }

  elapsed() {
    return this.started ? (performance.now() - this.started) / 1000 : 0;
  }

  stop(): Promise<Take | null> {
    clearTimeout(this.timer);
    const rec = this.rec;
    if (!rec || rec.state === 'inactive') return Promise.resolve(null);
    const duration = Math.min(31, this.elapsed());
    return new Promise((resolve) => {
      rec.onstop = () => {
        this.stream?.getTracks().forEach((t) => t.stop());
        void this.actx?.close().catch(() => {});
        const type = (rec.mimeType || this.chunks[0]?.type || 'audio/webm').split(';')[0];
        const blob = new Blob(this.chunks, { type });
        resolve(blob.size > 200 ? { blob, mime: type, duration: Math.max(1, Math.round(duration * 10) / 10), url: URL.createObjectURL(blob) } : null);
      };
      rec.stop();
    });
  }

  cancel() {
    clearTimeout(this.timer);
    try {
      this.rec?.stop();
    } catch {
      /* already stopped */
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    void this.actx?.close().catch(() => {});
  }
}

export async function upload(code: string, take: Take): Promise<{ url: string; duration: number } | null> {
  const mime = take.mime === 'audio/x-m4a' ? 'audio/mp4' : take.mime;
  try {
    const res = await fetch(`/api/audio?room=${encodeURIComponent(code)}&session=${encodeURIComponent(session())}`, {
      method: 'POST',
      headers: { 'content-type': mime, 'x-duration': String(Math.min(30, take.duration)) },
      body: take.blob,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
