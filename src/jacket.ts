// Print the same artwork onto the Three.js meshes and the CSS 3D fallback.
export type Book = {
  id: string;
  title: string;
  el: HTMLElement;
  detail: HTMLAnchorElement;
  link: HTMLAnchorElement;
  preview: HTMLButtonElement;
};

export type Jacket = ReturnType<typeof createJacket>;
export type Pose = {
  jacket: Jacket;
  x: number; y: number; z: number;
  pitch: number; yaw: number; roll: number; scale: number;
  scaleY?: number;
  lid?: number;
  plate?: HTMLImageElement;
};

const cloth: Record<string, string> = {
  'machine-learning': '#143644',
  agents: '#0b313d', 'computer-vision': '#124941', research: '#542b20', tools: '#1e3048',
  learning: '#513228', games: '#272551', personal: '#234738',
};

function sheet(width: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = 800;
  return canvas.getContext('2d')!;
}

function lines(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const result: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && ctx.measureText(`${line} ${word}`).width > width) {
      result.push(line);
      line = '';
    }
    line = line ? `${line} ${word}` : word;
  }
  return [...result, line];
}

export function createJacket(book: Book, invalidate: () => void) {
  const front = sheet(600), back = sheet(600), spine = sheet(108);
  const color = cloth[book.el.dataset.category!] ?? '#153949';
  const topic = book.el.dataset.topic!.toUpperCase();
  const image = new Image();
  const art = book.el.querySelector('img');
  const focus = Number(book.el.dataset.focus) / 100;
  const jacket = { front: front.canvas, back: back.canvas, spine: spine.canvas, color, image, focus, revision: 0 };

  function title(ctx: CanvasRenderingContext2D, top: number) {
    ctx.fillStyle = '#fffae9';
    ctx.letterSpacing = '-2px';
    for (let size = 82; size >= 40; size -= 2) {
      ctx.font = `530 ${size}px Newsreader, Georgia, serif`;
      const text = lines(ctx, book.title, 494);
      if (size > 40 && (text.length > 2 || text.some(line => ctx.measureText(line).width > 494))) continue;
      text.slice(0, 2).forEach((line, i) => ctx.fillText(line, 315, top + (i - (text.length > 1 ? .5 : 0)) * size, 494));
      break;
    }
    ctx.letterSpacing = '0px';
  }

  function print() {
    for (const ctx of [front, back, spine]) {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, ctx.canvas.width, 800);
      ctx.textAlign = 'center';
    }
    // A card thumbnail may already be decoded while its full print is loading.
    const source = image.naturalWidth ? image : art;
    if (source?.naturalWidth) {
      const w = 576 * source.naturalWidth / source.naturalHeight;
      front.drawImage(source, (600 - w) * focus, 0, w, 576);
      const fade = front.createLinearGradient(0, 355, 0, 575);
      fade.addColorStop(0, `${color}00`);
      fade.addColorStop(1, color);
      front.fillStyle = fade;
      front.fillRect(0, 355, 600, 224);
    }
    back.save();
    for (const ctx of [front, back]) {
      // The hinge is on the right when looking at the back of the book.
      ctx.save();
      if (ctx === back) {
        ctx.translate(600, 0);
        ctx.scale(-1, 1);
      }
      const seam = ctx.createLinearGradient(0, 0, 600, 0);
      seam.addColorStop(0, '#0009');
      seam.addColorStop(.032, '#fff2');
      seam.addColorStop(.055, '#0006');
      seam.addColorStop(.072, '#fff1');
      seam.addColorStop(.13, '#fff0');
      seam.addColorStop(.96, '#fff0');
      seam.addColorStop(1, '#0004');
      ctx.fillStyle = seam;
      ctx.fillRect(0, 0, 600, 800);
      ctx.strokeStyle = '#ffd293bf';
      ctx.lineWidth = 2;
      ctx.strokeRect(51, 18, 530, 762);
      ctx.restore();
      if (ctx === back) ctx.translate(-30, 0);
      ctx.fillStyle = '#ffda99';
      ctx.font = '600 24px Inter, sans-serif';
      ctx.letterSpacing = '4px';
      ctx.fillText(topic, 315, ctx === front ? 564 : 123, 465);
    }
    title(front, 690);
    title(back, 252);
    back.fillStyle = '#fff6e3';
    back.font = '450 33px Inter, sans-serif';
    const summary = lines(back, book.el.querySelector('p')!.textContent!, 436).slice(0, 6);
    const start = 495 - (summary.length - 1) * 22;
    summary.forEach((line, i) => back.fillText(line, 315, start + i * 44, 436));
    back.fillStyle = spine.fillStyle = '#ffdb98';
    back.fillRect(268, 669, 94, 2);
    back.font = '600 24px Inter, sans-serif';
    back.fillText('DIEGO MARINHO DE OLIVEIRA', 315, 725, 435);
    back.restore();
    for (const y of [44, 56, 740, 752]) spine.fillRect(0, y, 108, 4);
    spine.save();
    spine.translate(54, 400);
    spine.rotate(Math.PI / 2);
    spine.font = '520 53px Newsreader, Georgia, serif';
    spine.fillText(book.title, 0, 18, 585);
    spine.restore();
    jacket.revision++;
  }

  print();
  if (art) image.src = art.src;
  Promise.all([document.fonts.ready, art && image.decode().catch(() => {})]).then(() => {
    print();
    invalidate();
  });
  return jacket;
}
