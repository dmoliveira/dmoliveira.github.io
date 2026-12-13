import { PerspectiveCamera, QuadraticBezierCurve3, Vector3 } from 'three';

// Coordinates reference the original 2400 × 960 Melbourne illustration. Objects at
// depth 1 lie on the picture; closer objects move farther as the camera pans.
const width = 2400, height = 960, lens = 1200;
const world = (x: number, y: number, depth: number) =>
  new Vector3((x - width / 2) * depth, (height / 2 - y) * depth, -lens * depth);

async function texture(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

export async function createSkyline(canvas: HTMLCanvasElement, poster: HTMLImageElement) {
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw Error('Canvas unavailable');
  const ctx = context;
  const [tram, bank] = await Promise.all([texture('/tram.webp'), texture('/riverbank.webp')]);
  const camera = new PerspectiveCamera(2 * Math.atan(height / (2 * lens)) * 180 / Math.PI, width / height, 1, 5000);
  const projected = new Vector3();
  let targetX = 0, targetY = 0;

  // The paths rise out of the skyline at the cathedral, towers and arts centre.
  const nodes = [
    world(700, 394, 1.2), world(888, 286, .62), world(1171, 304, 1),
    world(1451, 282, 1), world(1744, 156, 1), world(2160, 269, 1),
  ];
  const paths = [
    new QuadraticBezierCurve3(nodes[0], world(786, 285, .8), nodes[1]),
    new QuadraticBezierCurve3(nodes[1], world(1050, 187, .5), nodes[2]),
    new QuadraticBezierCurve3(nodes[2], world(1320, 144, .65), nodes[3]),
    new QuadraticBezierCurve3(nodes[1], world(1320, 10, .7), nodes[4]),
    new QuadraticBezierCurve3(nodes[3], world(1580, 122, .68), nodes[4]),
    new QuadraticBezierCurve3(nodes[4], world(2020, 113, .8), nodes[5]),
  ].map(curve => ({ curve, points: curve.getPoints(28) }));
  const spark = new Vector3();
  const stars = Array.from({ length: 64 }, (_, i) =>
    world(485 + (i * 617 % 1600), 80 + (i * 137 % 168), .38 + (i % 9) * .13));

  // Paint the small light sprite once, then reuse it on the routes and street lamps.
  const light = document.createElement('canvas');
  light.width = light.height = 96;
  const brush = light.getContext('2d')!;
  const glow = brush.createRadialGradient(48, 48, 0, 48, 48, 48);
  glow.addColorStop(0, '#fffbe0');
  glow.addColorStop(.12, '#ffecac');
  glow.addColorStop(.22, '#ffa54cbc');
  glow.addColorStop(.5, '#ff91333d');
  glow.addColorStop(1, '#ff8d2300');
  brush.fillStyle = glow;
  brush.fillRect(0, 0, 96, 96);
  function shine(x: number, y: number, r: number) {
    ctx.drawImage(light, x - r, y - r, r * 2, r * 2);
  }
  function point(v: Vector3) {
    projected.copy(v).project(camera);
    projected.x = (1 + projected.x) * width / 2;
    projected.y = (1 - projected.y) * height / 2;
    return projected;
  }
  function sky(t: number) {
    ctx.fillStyle = '#fff2c7';
    stars.forEach((star, i) => {
      const { x, y } = point(star);
      ctx.globalAlpha = .46 + .35 * Math.sin(i + t * (1 + i % 4 * .25));
      const size = i % 3 + 1.2;
      ctx.fillRect(x, y, size, size);
    });
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.45;
    ctx.strokeStyle = '#ffdb9c70';
    paths.forEach(({ curve, points }, i) => {
      ctx.beginPath();
      for (const p of points) {
        const { x, y } = point(p);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      const progress = (t / (5 + i * .75) + i * .38) % 1;
      const { x, y } = point(curve.getPoint(progress, spark));
      shine(x, y, 18 * Math.sin(Math.PI * progress));
    });
    nodes.forEach((node, i) => {
      const { x, y } = point(node);
      shine(x, y, 23 + 5 * Math.sin(t * 1.6 + i));
    });
  }

  const far = world(995, 645, 1.85), near = world(2540, 557, .79);
  const carriage = new Vector3();
  const lamps = [[1227, 584], [1417, 560], [1741, 529], [2319, 484]];
  const posts = new Path2D('M1225 630V592h4v38 M1415 610V570h4v40 M1738 591V544h6v47 M2316 571V505h6v66');
  for (const [i, [x, y]] of lamps.entries()) {
    const r = [11, 15, 21, 27][i];
    posts.rect(x - r, y - r, 2 * r, 2 * r);
  }
  function bridge(t: number) {
    ctx.drawImage(bank, 1830, 490);
    // Constant speed in world space brings the tram closer and faster as it
    // crosses the bridge. Match the slight curvature of the painted railing.
    const progress = (t / 24 + .78) % 1;
    carriage.lerpVectors(far, near, progress);
    const x = point(carriage).x + camera.position.x;
    const d = x - 1943;
    const y = 577 - .038 * d + .000037 * d * d;
    const size = -lens / carriage.z;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(.000074 * d);
    ctx.scale(size, size);
    ctx.globalAlpha = Math.min(1, progress * 9);
    ctx.drawImage(tram, -113, -87);
    shine(85, -13, 25);
    ctx.restore();
    ctx.save();
    ctx.clip(posts);
    ctx.drawImage(poster, 0, 0, width, height);
    ctx.restore();
    lamps.forEach(([x, y], i) => shine(x, y, (22 + i * 8) * (1 + Math.sin(t * 1.8 + i) * .12)));
  }

  const river = new Path2D('M880 690L1195 698 1390 727 1620 742 1770 765 2230 800 2400 836V960H1080Z');
  function water(t: number) {
    // Shift narrow bands of the actual reflections. Keep the piers and shore still.
    ctx.save();
    ctx.clip(river);
    const ratio = poster.naturalWidth / width;
    for (let y = 690; y < height; y += 4) {
      const wave = Math.sin(y * .37 + 2.2 * t) + Math.sin(y * .13 - t * 1.8);
      const offset = wave * (y - 680) * .024;
      ctx.drawImage(poster, 0, y * ratio, poster.naturalWidth, 4 * ratio, offset, y, width, 4.2);
    }
    ctx.restore();
  }

  let scale = 1, left = 0, top = 0;
  function resize() {
    const ratio = Math.min(devicePixelRatio, 1.5);
    const w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    canvas.width = w;
    canvas.height = h;
    scale = Math.max(w / width, h / height) * 1.024;
    const [x, y] = getComputedStyle(poster).objectPosition.split(' ').map(parseFloat);
    left = (w - width * scale) * x / 100;
    top = (h - height * scale) * y / 100;
  }
  function draw(t: number) {
    if (!canvas.width || !canvas.height || !poster.naturalWidth) return;
    camera.position.x += (targetX + 5 * Math.sin(t * .31) - camera.position.x) * .09;
    camera.position.y += (targetY + 2 * Math.cos(t * .37) - camera.position.y) * .09;
    camera.updateMatrixWorld();
    ctx.setTransform(scale, 0, 0, scale, left, top);
    ctx.save();
    ctx.translate(-camera.position.x, camera.position.y);
    ctx.drawImage(poster, 0, 0, width, height);
    water(t);
    bridge(t);
    ctx.restore();
    sky(t);
  }
  return { draw, resize, aim(x: number, y: number) { targetX = x * 18; targetY = y * -14; } };
}
