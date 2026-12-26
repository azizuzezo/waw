import type { FlagKind } from './store';

export const FLAG_W = 1056;
export const FLAG_H = 704;

function lines(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(longer).width > width) { out.push(line); line = word; } else line = longer;
  }
  return line ? [...out, line] : out;
}

function mark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 176, size / 176);
  ctx.lineWidth = 25;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.stroke(new Path2D('M18 44 L50 134 L84 44 L116 134 L160 16'));
  ctx.restore();
}

function waw(ctx: CanvasRenderingContext2D, task: string, font: string) {
  const fill = ctx.createLinearGradient(0, 0, FLAG_W, FLAG_H);
  fill.addColorStop(0, '#0B4BB0');
  fill.addColorStop(1, '#1D7BEF');
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, FLAG_W, FLAG_H);
  if (!task) return mark(ctx, FLAG_W / 2 - 265, 122, 530, '#FFFFFF');

  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  let size = 210;
  let rows: string[] = [];
  for (; size > 60; size -= 10) {
    ctx.font = `700 ${size}px ${font}`;
    rows = lines(ctx, task, FLAG_W - 150);
    if (rows.length * size * 1.08 <= FLAG_H - 130 && rows.every((r) => ctx.measureText(r).width <= FLAG_W - 150)) break;
  }
  const top = FLAG_H / 2 - ((rows.length - 1) * size * 1.08) / 2;
  rows.forEach((row, i) => ctx.fillText(row, 80, top + i * size * 1.08));
}

function bands(ctx: CanvasRenderingContext2D, colors: string[]) {
  colors.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, Math.floor((i * FLAG_H) / colors.length), FLAG_W, Math.ceil(FLAG_H / colors.length) + 1);
  });
}

/** The wheel in the middle of the Indian flag: 24 spokes, navy, as wide as the white band allows. */
function chakra(ctx: CanvasRenderingContext2D) {
  const r = (FLAG_H / 3) * 0.46;
  ctx.save();
  ctx.translate(FLAG_W / 2, FLAG_H / 2);
  ctx.strokeStyle = ctx.fillStyle = '#000080';
  ctx.lineWidth = r * 0.09;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.955, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 24; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 12);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 0.5, -r * 0.04); ctx.lineTo(r * 0.93, 0); ctx.lineTo(r * 0.5, r * 0.04); ctx.fill();
    ctx.rotate(Math.PI / 24);
    ctx.beginPath(); ctx.arc(r * 0.9, 0, r * 0.035, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** Paints a flag. Words only ever go on Waw's own flag, never on a country's. */
export function paintFlag(canvas: HTMLCanvasElement, kind: FlagKind, task: string, drawing: HTMLCanvasElement | null) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  if (kind === 'indonesia') bands(ctx, ['#E70011', '#FFFFFF']);
  else if (kind === 'india') { bands(ctx, ['#FF9933', '#FFFFFF', '#138808']); chakra(ctx); }
  else if (kind === 'drawn' && drawing) ctx.drawImage(drawing, 0, 0, FLAG_W, FLAG_H);
  else waw(ctx, task.trim(), getComputedStyle(document.body).fontFamily);
}
