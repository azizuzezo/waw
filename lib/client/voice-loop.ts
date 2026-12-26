'use client';

import { ApiError, timezone } from '@/lib/client/api';
import type { AssistantMessage } from '@/lib/assistant/types';

export type VoiceState = 'starting' | 'listening' | 'thinking' | 'speaking' | 'paused';

interface Handlers {
  onState: (state: VoiceState) => void;
  onSaid: (text: string) => void;
  onAnswer: (answer: AssistantMessage) => void;
  onError: (error: unknown) => void;
  /** Loudness from 0 to 1, of the person or of Waw, on every frame. */
  onLevel: (level: number) => void;
}

const QUIET_MS = 1100; // a pause this long ends the turn
const MIN_SPEECH_MS = 250;
const MAX_CLIP_MS = 28_000; // speech recognition takes 30 seconds
const IDLE_CLIP_MS = 12_000; // without speech, start a fresh clip
const IDLE_CLIPS = 3; // and after this many, stop listening

/**
 * A hands-free conversation: hears when someone starts and stops talking,
 * sends that clip, plays the answer sentence by sentence and listens again.
 */
export class VoiceLoop {
  private context = new AudioContext();
  private analyser = this.context.createAnalyser();
  private samples = new Float32Array(1024);
  private stream: MediaStream | null = null;
  private microphone: MediaStreamAudioSourceNode | null = null;
  private recorder: MediaRecorder | null = null;
  private request: AbortController | null = null;
  private playing: AudioBufferSourceNode | null = null;
  private frame = 0;
  private turn = 0; // anything from an older turn is ignored
  private idle = 0;
  private closed = false;

  constructor(private workspaceId: string, private on: Handlers) {
    this.analyser.fftSize = 2048;
    this.samples = new Float32Array(this.analyser.fftSize);
  }

  /** Call this from a click, so the browser lets the page play sound. */
  async start() {
    this.on.onState('starting');
    void this.context.resume();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (this.closed) { stream.getTracks().forEach((t) => t.stop()); return; }
    this.stream = stream;
    this.microphone = this.context.createMediaStreamSource(stream);
    this.listen();
  }

  private level() {
    this.analyser.getFloatTimeDomainData(this.samples);
    let sum = 0;
    for (const s of this.samples) sum += s * s;
    return Math.sqrt(sum / this.samples.length);
  }

  /** Stops whatever is going on and listens. Also how a person interrupts. */
  listen(fresh = true) {
    if (!this.stream || this.closed) return;
    this.halt();
    if (fresh) this.idle = 0;
    const turn = this.turn;
    this.microphone!.connect(this.analyser);
    const recorder = new MediaRecorder(this.stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    this.recorder = recorder;
    recorder.start();
    this.on.onState('listening');

    const began = performance.now();
    let floor = 0.006, speech = 0, last = 0, before = began;
    const finish = (send: boolean) => {
      this.recorder = null;
      recorder.onstop = () => {
        if (turn !== this.turn) return;
        if (send) void this.answer(new Blob(chunks, { type: recorder.mimeType }), turn);
        else if (++this.idle >= IDLE_CLIPS) this.pause();
        else this.listen(false);
      };
      recorder.stop();
      this.microphone!.disconnect();
    };
    const watch = (now: number) => {
      if (turn !== this.turn) return;
      const loud = this.level();
      this.on.onLevel(Math.min(1, loud * 9));
      const talking = loud > Math.max(0.014, floor * 3);
      // The room's own noise is learned slowly, and only while nobody talks.
      if (!talking) floor += (loud - floor) * 0.03;
      if (talking) { speech += Math.min(100, now - before); last = now; }
      before = now;
      const heard = speech >= MIN_SPEECH_MS;
      if (heard && (now - last > QUIET_MS || now - began > MAX_CLIP_MS)) return finish(true);
      // Only in a quiet moment, or the first word of a sentence would be lost.
      if (!heard && now - began > IDLE_CLIP_MS && now - last > 1500) return finish(false);
      if (!talking && now - last > 1500) speech = 0; // a knock on the table is not a sentence
      this.frame = requestAnimationFrame(watch);
    };
    this.frame = requestAnimationFrame(watch);
  }

  private async answer(clip: Blob, turn: number) {
    this.on.onState('thinking');
    this.on.onLevel(0);
    const request = this.request = new AbortController();
    try {
      const type = clip.type.split(';')[0] || 'audio/webm';
      const form = new FormData();
      form.append('audio', new File([clip], `speech.${type.split('/')[1]}`, { type }));
      form.append('workspaceId', this.workspaceId);
      form.append('timezone', timezone());
      const res = await fetch('/api/voice', { method: 'POST', body: form, signal: request.signal });
      if (!res.ok || !res.body) throw new ApiError((await res.json().catch(() => ({}))).error);

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let rest = '', heard = true;
      let voice = Promise.resolve(); // sentences wait for the one before
      for (;;) {
        const { value, done } = await reader.read();
        if (turn !== this.turn) return;
        const lines = (rest + (value ?? '')).split('\n');
        rest = lines.pop()!;
        for (const line of lines) {
          const step = JSON.parse(line) as { said?: string; answer?: AssistantMessage; audio?: string; error?: string };
          if (step.error) throw new ApiError(step.error);
          if (step.said !== undefined) { heard = !!step.said; if (heard) this.on.onSaid(step.said); }
          if (step.answer) this.on.onAnswer(step.answer);
          if (step.audio) {
            const sound = this.context.decodeAudioData(Uint8Array.from(atob(step.audio), (c) => c.charCodeAt(0)).buffer);
            sound.catch(() => {});
            voice = voice.then(async () => this.play(await sound, turn));
            voice.catch(() => {});
          }
        }
        if (done) break;
      }
      await voice;
      if (turn === this.turn) this.listen(heard);
    } catch (error) {
      if (turn !== this.turn || this.closed) return;
      this.on.onError(error);
      this.pause();
    }
  }

  private play(sound: AudioBuffer, turn: number) {
    return new Promise<void>((resolve) => {
      if (turn !== this.turn) return resolve();
      const source = this.playing = this.context.createBufferSource();
      source.buffer = sound;
      source.connect(this.analyser);
      source.connect(this.context.destination);
      source.onended = () => { source.disconnect(); cancelAnimationFrame(this.frame); resolve(); };
      this.on.onState('speaking');
      source.start();
      const watch = () => {
        if (turn !== this.turn) return;
        this.on.onLevel(Math.min(1, this.level() * 5));
        this.frame = requestAnimationFrame(watch);
      };
      watch();
    });
  }

  private halt() {
    this.turn++;
    cancelAnimationFrame(this.frame);
    this.request?.abort();
    this.request = null;
    this.playing?.stop();
    this.playing = null;
    if (this.recorder?.state === 'recording') this.recorder.stop();
    this.recorder = null;
    this.microphone?.disconnect();
    this.on.onLevel(0);
  }

  pause() {
    this.halt();
    if (!this.closed) this.on.onState('paused');
  }

  close() {
    this.closed = true;
    this.halt();
    this.stream?.getTracks().forEach((t) => t.stop());
    void this.context.close();
  }
}
