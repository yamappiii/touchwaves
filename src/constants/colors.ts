export const NEON_COLORS = {
  yellow: '#DFFF00',
  pink: '#FF10F0',
  cyan: '#00FFFF',
  magenta: '#FF00FF',
  blue: '#0080FF',
  lime: '#39FF14',
  orange: '#FF6600',
  red: '#FF073A',
  purple: '#BF00FF',
} as const;

export const NEON_PALETTE = Object.values(NEON_COLORS);

export function neonHSL(hue: number, saturation = 100, lightness = 60): string {
  return `hsl(${hue % 360}, ${saturation}%, ${lightness}%)`;
}

export function cyclingHue(time: number, speed = 0.05, offset = 0): number {
  return (time * speed + offset) % 360;
}

export function getButtonColor(index: number): string {
  return NEON_PALETTE[index % NEON_PALETTE.length];
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : { r: 255, g: 255, b: 255 };
}
