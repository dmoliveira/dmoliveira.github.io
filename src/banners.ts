import { readFileSync } from 'node:fs';
import { name } from './catalog';

// GitHub renders images, not page scripts. Embed the existing print and trace a
// single, four-second route above the landmarks in each crop.
function banner(mobile: boolean) {
  const width = mobile ? 1080 : 1800;
  const height = mobile ? 570 : 480;
  const image = readFileSync(mobile ? 'public/profile-mobile.webp' : 'public/profile.webp', 'base64');
  const route = mobile
    ? 'M280 132 Q388 22 554 103 Q676 -7 835 38 Q910 60 956 135 Q1013 84 1053 162'
    : 'M794 172 Q872 67 971 125 Q1057 11 1153 116 Q1240 9 1360 30 Q1507 0 1636 100';
  const stations = mobile
    ? [[280,132], [554,103], [835,38], [956,135], [1053,162]]
    : [[794,172], [971,125], [1153,116], [1360,30], [1636,100]];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <title>${name} — Melbourne, Australia</title>
  <defs>
    <radialGradient id="light">
      <stop stop-color="#fffde1"/>
      <stop offset=".16" stop-color="#ffe5a0"/>
      <stop offset=".36" stop-color="#ffad50" stop-opacity=".52"/>
      <stop offset="1" stop-color="#ff9737" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <image width="${width}" height="${height}" href="data:image/webp;base64,${image}"/>
  <style>
    @media (prefers-reduced-motion: no-preference) {
      .route { animation: draw 4s linear both; }
      .signal { animation: pulse 4s linear both; }
      .station { animation: glow 1s ease-out both; }
      @keyframes draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
      @keyframes pulse { from { stroke-dashoffset: .075; } to { stroke-dashoffset: -1; } }
      @keyframes glow { 0% { opacity: 0; } 35% { opacity: 1; } 100% { opacity: .64; } }
    }
  </style>
  <g fill="none" stroke-linecap="round">
    <path class="route" d="${route}" pathLength="1" stroke="#ffd495" stroke-opacity=".46" stroke-width="1.6" stroke-dasharray="1"/>
    <path class="signal" d="${route}" pathLength="1" stroke="#fff0b5" stroke-width="3.6" stroke-dasharray=".075 1.1"/>
  </g>
  ${stations.map(([cx,cy], i) => `<circle class="station" cx="${cx}" cy="${cy}" r="23" fill="url(#light)" style="animation-delay:${i * .95}s"/>`).join('\n  ')}
</svg>`;
}

export const banners = { desktop: banner(false), mobile: banner(true) };
