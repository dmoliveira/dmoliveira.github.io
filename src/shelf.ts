import { createJacket, type Book, type Jacket, type Pose } from './jacket';
import type { createBookScene } from './book-scene';

const get = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const tau = Math.PI * 2;

export function createShelf<T extends Book>(onOpen: (book: T) => void) {
  const shelf = get('.shelf');
  const home = get('.shelf-home');
  const stage = get('.book-stage');
  const reader = get<HTMLDialogElement>('#reader');
  const preview = get<HTMLDialogElement>('#preview');
  const expand = get<HTMLButtonElement>('#expand-books');
  const spin = get<HTMLButtonElement>('#spin-book');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const jackets = new Map<Book, Jacket>();
  let books: T[] = [];
  let engine: ReturnType<typeof createBookScene> | undefined;
  let visible = false, started = false;
  let width = 0, height = 0;
  let frame = 0, last = 0, clock = 0;
  let target = 0, position = 0;
  let yaw = .55, pitch = .17, turn = yaw;
  let rotating = true;
  let drag: { x: number; y: number; start: number; tilt: number; moved: boolean } | undefined;
  const animate = () => !reduced.matches && document.documentElement.dataset.motion !== 'off';
  const at = (index: number) => books[(index % books.length + books.length) % books.length];
  const current = () => at(target);

  // Start with physical CSS faces. Keep them interactive on machines without WebGL2.
  const fallback = document.createElement('div');
  fallback.className = 'paper-shelf';
  stage.append(fallback);
  function drawCSS(poses: Pose[], unit: number) {
    fallback.style.perspective = `${unit * 8}px`;
    for (const [i, p] of poses.entries()) {
      let book = fallback.children[i] as HTMLElement;
      if (!book) {
        book = document.createElement('div');
        book.className = 'paper-book';
        fallback.append(book);
      }
      const { front, back, spine } = p.jacket;
      if (book.firstChild !== front) book.replaceChildren(front, back, spine, document.createElement('i'));
      const scale = p.scale * unit / 100;
      book.style.transform = `translate3d(${p.x * unit}px,${-p.y * unit}px,${p.z * unit}px)
        rotateZ(${-p.roll}rad) rotateX(${-p.pitch}rad) rotateY(${p.yaw}rad) scale3d(${scale},${scale},${scale})`;
    }
    while (fallback.children.length > poses.length) fallback.lastElementChild!.remove();
  }

  async function start() {
    started = true;
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return;
    try {
      const { createBookScene } = await import('./book-scene');
      engine = createBookScene(canvas, gl);
      const restore = () => {
        engine?.dispose();
        engine = undefined;
        stage.replaceChildren(fallback);
        wake();
      };
      canvas.addEventListener('webglcontextlost', restore, { once: true });
      fallback.replaceChildren();
      stage.replaceChildren(canvas);
      wake();
    } catch {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }

  function draw() {
    const viewHeight = Math.max(4.06, (reader.open ? 3.5 : 6.45) * height / width);
    const poses: Pose[] = [];
    // At most one model per book, even while a three-book collection wraps.
    for (let i = Math.round(position) - 1; i <= Math.round(position) + 1; i++) {
      if (books.length < 3 && (i < 0 || i >= books.length)) continue;
      const book = at(i);
      const distance = i - position;
      const side = Math.min(1, Math.abs(distance));
      const direction = Math.sign(distance);
      let jacket = jackets.get(book);
      if (!jacket) {
        jacket = createJacket(book, wake);
        jackets.set(book, jacket);
      }
      poses.push({
        jacket, x: distance * 2.71, y: -.07 * side, z: -1.65 * side,
        yaw: yaw * (1 - side) + direction * side * .48,
        pitch: pitch * (1 - side) + .1 * side, roll: -.045 - direction * side * .095,
        scale: 1 - Math.max(0, Math.abs(distance) - 1) * 2,
      });
    }
    for (const [book, jacket] of jackets) {
      if (!poses.some(p => p.jacket === jacket)) jackets.delete(book);
    }
    if (engine) engine.draw(poses, width, height, viewHeight);
    else drawCSS(poses, height / viewHeight);
  }

  function tick(now: number) {
    frame = 0;
    if (!visible || document.hidden || preview.open || !width || !height || !books.length) {
      last = 0;
      return;
    }
    const idle = animate() && rotating;
    if (idle && last && now - last < 31 && Math.abs(position - target) < .001) {
      wake();
      return;
    }
    const dt = last ? Math.min(.07, (now - last) / 1000) : 1 / 60;
    last = now;
    const ease = animate() ? 1 - Math.exp(-11 * dt) : 1;
    position += (target - position) * ease;
    if (idle) {
      clock += dt;
      // Use a gentler arc when the book fills the screen.
      const arc = reader.open ? .54 : .66;
      turn = arc * Math.cos(clock * .78) + .28 * Math.exp(-clock);
      pitch = .15 + .08 * Math.sin(clock * 1.1);
    }
    yaw += (turn - yaw) * ease;
    const moving = Math.abs(target - position) + Math.abs(turn - yaw) > .001;
    if (!moving) { position = target; yaw = turn; }
    draw();
    if (idle || moving) wake();
    else last = 0;
  }
  function wake() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function setRotation(active: boolean) {
    rotating = active;
    // Resume along the shortest arc even after several complete turns by hand.
    yaw -= Math.round(yaw / tau) * tau;
    turn = yaw;
    spin.classList.toggle('paused', !active);
    spin.title = active ? 'Pause rotation' : 'Resume rotation';
    spin.setAttribute('aria-label', spin.title);
    wake();
  }

  function writeView(params: URLSearchParams) {
    if (reader.open && books.length) {
      params.set('view', '3d');
      if (current() !== books[0] || params.has('book') || params.get('sort') === 'opened') {
        params.set('book', current().id);
      }
    } else {
      params.delete('view');
      params.delete('book');
    }
  }
  function shareView() {
    const url = new URL(location.href);
    writeView(url.searchParams);
    history.replaceState(null, '', url);
  }
  function describe() {
    const book = current();
    const number = `${books.indexOf(book) + 1} / ${books.length}`;
    get('.shelf-status').textContent = `${book.title}, ${number}`;
    for (const id of ['#book-previous', '#book-next']) get<HTMLButtonElement>(id).disabled = books.length < 2;
    wake();
    if (!reader.open) return;
    get('#book-count').textContent = number;
    get('#book-name').textContent = book.title;
    get('#book-topic').textContent = book.el.dataset.topic!;
    get<HTMLAnchorElement>('#book-page').href = book.detail.href;
    get<HTMLAnchorElement>('#book-open').href = book.link.href;
    get('#book-open span').textContent = book.el.dataset.live === 'yes' ? 'Open project' : 'Repository';
    shareView();
  }

  function step(delta: number) {
    if (books.length < 2) return;
    position = target;
    target = books.length === 2 ? 1 - target : target + delta;
    setRotation(!reader.open || rotating);
    turn = .39;
    pitch = .15;
    clock = 1.2;
    describe();
  }
  function flip() {
    setRotation(false);
    turn = Math.round(yaw / Math.PI) * Math.PI + Math.PI + .12;
    pitch = .04;
    wake();
  }
  function show(id?: string | null) {
    if (!books.length) return;
    const index = books.findIndex(book => book.id === id);
    if (index >= 0) position = target = index;
    if (!reader.open) {
      reader.showModal();
      get('.reader-stage').append(shelf);
      get('#close-reader').focus();
    }
    if (rotating) clock = 0;
    describe();
  }
  reader.onclose = () => {
    home.append(shelf);
    setRotation(true);
    clock = 1.2;
    yaw = turn = .38;
    shareView();
    expand.focus({ preventScroll: true });
    wake();
  };
  expand.onclick = () => show();
  spin.onclick = () => setRotation(!rotating);
  get('#close-reader').onclick = () => reader.close();
  get('#book-previous').onclick = () => step(-1);
  get('#book-next').onclick = () => step(1);
  get('#flip-book').onclick = flip;
  get('#book-preview').onclick = () => current().preview.click();
  get('#book-open').onclick = () => onOpen(current());
  reader.onclick = event => { if (event.target === reader) reader.close(); };
  reader.onkeydown = event => {
    if (event.key === 'ArrowLeft') step(-1);
    if (event.key === 'ArrowRight') step(1);
  };

  stage.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    stage.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, start: yaw, tilt: pitch, moved: false };
  };
  stage.onpointermove = event => {
    if (!drag || !stage.hasPointerCapture(event.pointerId)) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    if (!drag.moved) setRotation(false);
    drag.moved = true;
    yaw = turn = drag.start + dx * Math.PI / Math.min(height * .68, width * .7);
    pitch = Math.max(-1, Math.min(1, drag.tilt + dy * 2.7 / height));
    wake();
  };
  stage.onpointerup = event => {
    if (!drag || !stage.hasPointerCapture(event.pointerId)) return;
    const moved = drag.moved;
    drag = undefined;
    if (moved) return;
    const bounds = stage.getBoundingClientRect();
    const x = 2 * (event.clientX - bounds.left) / width - 1;
    const y = 1 - 2 * (event.clientY - bounds.top) / height;
    const hit = engine?.pick(x, y);
    if (engine && !hit) return;
    const side = hit ? hit !== jackets.get(current()) : Math.abs(x * width) > Math.min(height * .66, width * .77);
    if (side && books.length > 1) step(Math.sign(x));
    else if (reader.open) flip();
    else show();
  };
  stage.onlostpointercapture = () => { drag = undefined; };
  new ResizeObserver(([entry]) => {
    width = entry.contentRect.width;
    height = entry.contentRect.height;
    wake();
  }).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !started) start();
    wake();
  }).observe(stage);
  new MutationObserver(wake).observe(preview, { attributes: true, attributeFilter: ['open'] });
  new MutationObserver(() => setRotation(true)).observe(document.documentElement, {
    attributes: true, attributeFilter: ['data-motion'],
  });
  reduced.addEventListener('change', wake);
  document.addEventListener('visibilitychange', wake);

  function update(matches: T[]) {
    shelf.hidden = !matches.length;
    if (matches.length === books.length && matches.every((book, i) => book === books[i])) return;
    books = matches;
    position = target = 0;
    setRotation(!reader.open || rotating);
    yaw = turn = .55;
    pitch = .17;
    if (!books.length) {
      if (reader.open) reader.close();
      return;
    }
    describe();
  }
  return { update, show, writeView };
}
