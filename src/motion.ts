import type { createSkyline } from './skyline';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const header = document.querySelector('header')!;
const canvas = header.querySelector('canvas')!;
const poster = header.querySelector('img')!;
const toggle = document.querySelector<HTMLButtonElement>('#motion')!;
const dialogs = document.querySelectorAll('dialog');
let visible = false;
let loading = false;
let scene: Awaited<ReturnType<typeof createSkyline>> | undefined;
let frame = 0;
let last = 0;
let time = 0;

const enabled = () => !reduced.matches && root.dataset.motion !== 'off';

// Keep the animation clock stopped while reading a project or browsing another tab.
function tick(now: number) {
  if (now - last >= 1000 / 30 - 1) {
    time += last ? Math.min(now - last, 80) / 1000 : 0;
    last = now;
    scene!.draw(time);
  }
  frame = requestAnimationFrame(tick);
}

async function sync() {
  const playing = enabled();
  toggle.hidden = reduced.matches;
  toggle.title = playing ? 'Pause animation' : 'Play animation';
  toggle.setAttribute('aria-label', toggle.title);
  if (!playing || !visible || document.hidden || [...dialogs].some(dialog => dialog.open)) {
    cancelAnimationFrame(frame);
    last = frame = 0;
    return;
  }
  if (scene) {
    if (!frame) frame = requestAnimationFrame(tick);
  } else if (!loading) {
    loading = true;
    try {
      // The responsive picture is the first paint, the fallback and the scene's texture.
      await poster.decode();
      const { createSkyline } = await import('./skyline');
      scene = await createSkyline(canvas, poster);
      new ResizeObserver(() => {
        scene!.resize();
        scene!.draw(time);
        canvas.classList.add('ready');
      }).observe(canvas);
      sync();
    } catch {
      canvas.hidden = true;
    }
  }
}

toggle.onclick = () => {
  root.dataset.motion = enabled() ? 'off' : 'on';
  try { localStorage.setItem('library:motion', root.dataset.motion); } catch {}
  sync();
};
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(header);
const observer = new MutationObserver(sync);
dialogs.forEach(dialog => observer.observe(dialog, { attributes: true, attributeFilter: ['open'] }));
document.addEventListener('visibilitychange', sync);
reduced.addEventListener('change', sync);

header.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || !enabled()) return;
  const box = header.getBoundingClientRect();
  scene?.aim((event.clientX - box.left) / box.width - .5, (event.clientY - box.top) / box.height - .5);
});
header.addEventListener('pointerleave', () => scene?.aim(0, 0));

// Tilt only the card under the pointer, never the text or controls on touch screens.
for (const card of document.querySelectorAll('article')) {
  card.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || root.dataset.view !== 'grid' || !enabled()) return;
    const rect = card.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    card.style.setProperty('--tilt-x', `${(.5 - y) * 5}deg`);
    card.style.setProperty('--tilt-y', `${(x - .5) * 6}deg`);
    card.style.setProperty('--light', `${x * 100}%`);
  });
}
