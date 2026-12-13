// Slanted EE from the masthead, centred inside the icon's safe area.
export const eePath = "M8 1h18l-1.6 6H13l-1.4 5.5h10l-1.6 6.3H10l-1.5 6H20L18.5 31H.4zM29 1h18l-1.6 6H34l-1.4 5.5h10L41 18.8H31l-1.5 6H41L39.5 31H21.4z";
export const glyphs = (scale = 1) =>
  `<g transform="translate(256 256) scale(${scale * 8}) translate(-24 -16)" fill="#0b0a0a"><path d="${eePath}"/></g>`;

/**
 * The full icon. `radius` rounds the tile (0 for full-bleed icons that the
 * platform masks itself, as iOS and Android maskable icons are).
 */
export const icon = ({ radius = 112, scale = 1 } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${radius}" fill="#ffda28"/>${glyphs(scale)}</svg>`;

/** The letters without a tile, cropped to their own bounds, for use on a dark ground. */
export const lettermark = () =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="64 128 384 256">${glyphs()}</svg>`;
