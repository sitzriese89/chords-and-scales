// Colour blending for the contrast tests.
import { parseHex } from './lib/themes/contrast';

/** `color` at `alpha` over `under`, as a renderer blends sRGB. */
export function over(color: string, under: string, alpha: number): string {
  const [a, b] = [parseHex(color), parseHex(under)];
  const channel = (i: number) => Math.round((a[i] * alpha + b[i] * (1 - alpha)) * 255);
  return `#${[0, 1, 2].map((i) => channel(i).toString(16).padStart(2, '0')).join('')}`;
}
