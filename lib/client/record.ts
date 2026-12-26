'use client';

const RATE = 16_000;

/** Mono 16 kHz WAV, which every speech API takes whatever the browser recorded. */
export async function toWav(recording: Blob, maxSeconds = 30): Promise<File> {
  const context = new AudioContext();
  const source = await context.decodeAudioData(await recording.arrayBuffer()).finally(() => context.close());
  const seconds = Math.min(source.duration, maxSeconds);
  const offline = new OfflineAudioContext(1, Math.ceil(seconds * RATE), RATE);
  const node = offline.createBufferSource();
  node.buffer = source;
  node.connect(offline.destination);
  node.start();
  const samples = (await offline.startRendering()).getChannelData(0);

  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const ascii = (at: number, text: string) => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  ascii(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); ascii(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  ascii(36, 'data'); view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new File([view], 'message.wav', { type: 'audio/wav' });
}
