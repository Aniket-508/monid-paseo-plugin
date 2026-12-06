// Monid’s official mark: https://monid.ai/favicon.svg. The artwork retains its own colors.
export const monidMark = { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" rx="224" fill="#0016D7"/><g transform="translate(192 192) scale(5.3333)"><path fill="#fff" d="M68 44.6777L70 0.824707C66.7578 0.282227 63.4268 0 60.0303 0C56.6123 0 53.2617 0.285645 50 0.834473L52 44.6816L10.0078 20.8594C5.7666 25.9844 2.36133 31.8257 0 38.1753L45.001 60L0 83C2.36133 89.3496 5.7666 95.1909 10.0078 100.316L52 75.3184L50 119.166C53.2617 119.714 56.6123 120 60.0303 120C63.4268 120 66.7578 119.718 70 119.175L68 75.3228L109.982 100.509C111.691 98.4463 113.265 96.2671 114.689 93.9854L116.758 90.4019C117.22 89.5332 117.661 88.6514 118.082 87.7578C118.781 86.2705 119.422 84.75 120 83.1992L75 60L120 37.3101C119.104 34.9062 118.06 32.5757 116.876 30.3291L114.556 26.3101C113.167 24.106 111.638 21.9985 109.982 20L68 44.6777Z"/></g></svg>` };

// Monid blue (the mark's fill), with lighter shades that keep contrast on dark Paseo themes.
// `edge` is the fill mixed 40% toward black, the hairline that lifts a filled button off the surface.
const monidPalette = {
  light: { fill: "#0016D7", edge: "#000D81", accent: "#0016D7", soft: "rgba(0, 22, 215, 0.09)" },
  dark: { fill: "#3346FF", edge: "#1F2A99", accent: "#8C99FF", soft: "rgba(140, 153, 255, 0.16)" },
} as const;

export type MonidColors = { fill: string; edge: string; fillForeground: string; accent: string; soft: string };

/** Picks the Monid shade for a Paseo surface color (hex or rgb[a]); unknown formats read as light. */
export function monidColors(surface: string): MonidColors {
  return { ...monidPalette[isDark(surface) ? "dark" : "light"], fillForeground: "#FFFFFF" };
}

export function isDark(color: string) {
  const channels = parseColor(color.trim());
  if (!channels) return false;
  const [r, g, b] = channels.map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! < 0.18;
}

function parseColor(color: string): number[] | null {
  const hex = /^#([0-9a-f]{3,8})$/i.exec(color)?.[1];
  if (hex) {
    const full = hex.length <= 4 ? [...hex.slice(0, 3)].map((digit) => digit + digit).join("") : hex.slice(0, 6);
    return full.length === 6 ? [0, 2, 4].map((index) => parseInt(full.slice(index, index + 2), 16)) : null;
  }
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(color);
  return rgb ? rgb.slice(1, 4).map(Number) : null;
}
