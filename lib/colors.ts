/** The colours people pick for projects and events. */
export const COLORS = { Blue: '#1673E6', Amber: '#FFC44D', Peach: '#FFB7A1', Mint: '#8FE0C2', Violet: '#B7A6F7', Navy: '#213659' };

/** Dark text on light colours, white on dark ones. */
export function textOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? '#10213F' : '#FFFFFF';
}
