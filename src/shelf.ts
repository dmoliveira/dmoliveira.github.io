import { createJacket, type Book, type Jacket, type Pose } from './jacket';
import type { createBookScene } from './book-scene';
import { createFolio, hasNotes, singlePage, type Page } from './folio';

const get = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const tau = Math.PI * 2;
function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export function createShelf<T extends Book>(onOpen: (book: T) => void) {
  const shelf = get('.shelf');
  const home = get('.shelf-home');
  const stage = get('.book-stage');
  const reader = get<HTMLDialogElement>('#reader');
  const preview = get<HTMLDialogElement>('#preview');
  const expand = get<HTMLButtonElement>('#expand-books');
  const spin = get<HTMLButtonElement>('#spin-book');
  const binding = get('.binding');
  const folio = createFolio(turnPage);
  let page: Page | undefined;
  let opening = 0;
  let opener: HTMLElement = expand;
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
  function drawCSS(poses: Pose[], unit: number, distance: number) {
    fallback.style.perspective = `${unit * distance}px`;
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
      book.classList.toggle('swing', p.lid !== undefined);
      if (p.lid !== undefined) front.style.setProperty('--lid', `${-p.lid}rad`);
      book.style.transform = `translate3d(${p.x * unit}px,${-p.y * unit}px,${p.z * unit}px)
        rotateZ(${-p.roll}rad) rotateX(${-p.pitch}rad) rotateY(${p.yaw}rad) scale3d(${scale},${p.scaleY ? p.scaleY * unit / 100 : scale},${scale})`;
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

  // Align the selected model with the live HTML page before lifting its cover.
  // The inside illustration swings out over the left page on a two-page spread.
  function openCover(poses: Pose[], unit: number) {
    const align = smooth(opening / .36);
    const swing = smooth((opening - .36) / .64);
    const pageWidth = binding.offsetWidth / (singlePage.matches ? 1 : 2) / unit;
    const pageHeight = binding.offsetHeight / unit;
    for (const pose of poses) {
      if (pose.jacket !== jackets.get(current())) {
        pose.x *= 1 + align;
        pose.scale *= 1 - align;
        continue;
      }
      pose.x = singlePage.matches ? 0 : align * pageWidth / 2;
      pose.z = -.197 * align * pageWidth / 2.4;
      pose.pitch *= 1 - align;
      pose.yaw *= 1 - align;
      pose.roll *= 1 - align;
      pose.scaleY = 1 + align * (pageHeight / 3.2 - 1);
      pose.scale = 1 + align * (pageWidth / 2.4 - 1);
      if (opening >= .36) {
        pose.lid = Math.PI * swing;
        pose.plate = binding.querySelector<HTMLImageElement>('.plate img') ?? undefined;
      }
    }
    binding.style.opacity = String(smooth((opening - .29) / .08));
    const reach = Math.max(0, -Math.cos(Math.PI * swing));
    binding.style.clipPath = singlePage.matches ? '' : `inset(-15% -15% -15% ${50 * (1 - reach)}%)`;
    stage.style.opacity = String(1 - smooth((swing - .82) / .18));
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
    if (page) openCover(poses, height / viewHeight);
    // Pull the camera back while matching the page size, so the rising edge stays in frame.
    const distance = page ? 8 + 24 * smooth(opening / .36) : 8;
    if (engine) engine.draw(poses, width, height, viewHeight, distance);
    else drawCSS(poses, height / viewHeight, distance);
  }

  function tick(now: number) {
    frame = 0;
    if (!visible || document.hidden || preview.open || folio.contents.open || !width || !height || !books.length) {
      last = 0;
      return;
    }
    if (page) {
      if (opening >= 1) return;
      opening = animate() ? Math.min(1, opening + (last ? Math.min(70, now - last) : 16) / 940) : 1;
      last = now;
      if (opening < 1) {
        draw();
        wake();
      } else {
        finishOpening();
      }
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
      params.set('book', current().id);
    } else {
      params.delete('view');
      params.delete('book');
    }
    if (reader.open && page) params.set('page', page);
    else params.delete('page');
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
    get('#reader-heading').textContent = page ? `${book.title} · ${page === 'notes' ? 'Field notes' : 'Overview'}` : '3D library';
    get('#book-topic').textContent = book.el.dataset.topic!;
    get<HTMLAnchorElement>('#book-page').href = book.detail.href;
    get<HTMLAnchorElement>('#book-open').href = book.link.href;
    get('#book-open span').textContent = book.el.dataset.live === 'yes' ? 'Open project' : 'Repository';
    shareView();
  }

  function finishOpening() {
    opening = 1;
    last = 0;
    binding.style.removeProperty('opacity');
    binding.style.removeProperty('clip-path');
    stage.style.removeProperty('opacity');
    reader.classList.remove('opening');
  }
  function read(part: Page, direction = 0) {
    const closed = !page;
    page = part === 'notes' && hasNotes(current()) ? 'notes' : 'overview';
    position = target;
    if (closed) {
      reader.classList.add('reading');
      yaw -= Math.round(yaw / tau) * tau;
      opening = last = 0;
      if (animate()) {
        reader.classList.add('opening');
        binding.style.opacity = '0';
      } else finishOpening();
      get('#return-shelf').focus({ preventScroll: true });
    } else if (opening < 1) {
      finishOpening();
    }
    folio.present(current(), page, animate() ? direction : 0);
    const next = page === 'overview' && hasNotes(current()) ? 'Read field notes'
      : books.length === 1 ? 'Back to shelf' : `Next book: ${at(target + 1).title}`;
    get('#page-forward').title = get('#turn-corner').title = next;
    get('#page-back').title = page === 'notes' ? 'Read overview'
      : books.length === 1 ? 'Back to shelf' : `Previous book: ${at(target - 1).title}`;
    describe();
  }
  function shutBook() {
    if (!page) return;
    page = undefined;
    finishOpening();
    reader.classList.remove('reading');
    folio.clear();
    yaw = turn = .45;
    pitch = .15;
    clock = 1;
    if (reader.open) {
      describe();
      get('#read-book').focus({ preventScroll: true });
    }
  }
  function turnPage(direction: number) {
    if (!page) return;
    if (direction > 0 && page === 'overview' && hasNotes(current())) return read('notes', 1);
    if (direction < 0 && page === 'notes') return read('overview', -1);
    if (books.length === 1) return shutBook();
    target = books.indexOf(at(target + direction));
    read(direction > 0 ? 'overview' : 'notes', direction);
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
  function show(id?: string | null, part?: string | null) {
    if (!books.length) return;
    const index = books.findIndex(book => book.id === id);
    if (index >= 0) position = target = index;
    if (!reader.open) {
      opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement : expand;
      reader.showModal();
      get('.reader-stage').append(shelf);
      get('#close-reader').focus();
    }
    if (part === 'overview' || part === 'notes') return read(part);
    shutBook();
    if (rotating) clock = 0;
    describe();
  }
  reader.onclose = () => {
    shutBook();
    folio.clear();
    home.append(shelf);
    setRotation(true);
    clock = 1.2;
    yaw = turn = .38;
    shareView();
    opener.focus({ preventScroll: true });
    wake();
  };
  expand.onclick = () => show();
  spin.onclick = () => setRotation(!rotating);
  get('#read-book').onclick = () => read('overview');
  get('#return-shelf').onclick = shutBook;
  get('#page-back').onclick = () => turnPage(-1);
  get('#turn-corner').onclick = get('#page-forward').onclick = () => turnPage(1);
  get('#page-overview').onclick = () => { if (page !== 'overview') read('overview', -1); };
  get('#page-notes').onclick = () => { if (page !== 'notes') read('notes', 1); };
  get('#copy-book').onclick = () => folio.copy(current(), page);
  get('#show-contents').onclick = () => folio.index(books, current(), book => {
    if (book === current()) return;
    const index = books.findIndex(item => item === book);
    const direction = index > books.indexOf(current()) ? 1 : -1;
    if (!page) return show(book.id);
    target = index;
    read('overview', direction);
  });
  get('#close-reader').onclick = () => reader.close();
  get('#book-previous').onclick = () => step(-1);
  get('#book-next').onclick = () => step(1);
  get('#flip-book').onclick = flip;
  get('#book-preview').onclick = () => current().preview.click();
  get('#book-open').onclick = () => onOpen(current());
  reader.onclick = event => { if (event.target === reader) reader.close(); };
  reader.onkeydown = event => {
    const move = page ? turnPage : step;
    if (event.key === 'ArrowLeft') move(-1);
    if (event.key === 'ArrowRight') move(1);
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
    else if (reader.open) read('overview');
    else show();
  };
  stage.onlostpointercapture = () => { drag = undefined; };
  new ResizeObserver(([entry]) => {
    width = entry.contentRect.width;
    height = entry.contentRect.height;
    wake();
  }).observe(stage);
  new IntersectionObserver(entries => {
    // Scrolling to a card and moving the shelf into the reader can share a batch.
    visible = entries.at(-1)!.isIntersecting;
    if (visible && !started) start();
    wake();
  }).observe(stage);
  const dialogs = new MutationObserver(wake);
  for (const el of [preview, folio.contents]) dialogs.observe(el, { attributes: true, attributeFilter: ['open'] });
  new MutationObserver(() => setRotation(true)).observe(document.documentElement, {
    attributes: true, attributeFilter: ['data-motion'],
  });
  reduced.addEventListener('change', wake);
  document.addEventListener('visibilitychange', wake);

  function update(matches: T[], showcase: boolean) {
    shelf.hidden = !matches.length;
    if (matches.length === books.length && matches.every((book, i) => book === books[i])) {
      if (page) folio.syncBookmark(current());
      return;
    }
    const previous = reader.open && books.length ? current() : undefined;
    books = matches;
    // Frame the first three featured books together instead of wrapping to the last one.
    const start = showcase && books.length >= 3 ? 1 : 0;
    position = target = previous ? Math.max(0, books.indexOf(previous)) : start;
    setRotation(!reader.open || rotating);
    yaw = turn = .55;
    pitch = .17;
    if (!books.length) {
      if (reader.open) reader.close();
      return;
    }
    if (page && current() !== previous) read('overview');
    else describe();
  }
  return { update, show, writeView };
}
