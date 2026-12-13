import {
  CanvasTexture, Color, DirectionalLight, Group, HemisphereLight, Mesh,
  MeshPhongMaterial, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, SRGBColorSpace, Vector2, WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Jacket, Pose } from './jacket';

function texture(canvas: HTMLCanvasElement) {
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function pageEdges() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const tint = ctx.createLinearGradient(0, 0, 128, 0);
  tint.addColorStop(0, '#9d7950');
  tint.addColorStop(.12, '#f2dfbd');
  tint.addColorStop(.6, '#fff9e7');
  tint.addColorStop(1, '#c2a27a');
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#5c44253b';
  for (let i = 0; i < 128; i += 3) ctx.fillRect(i, 0, 1, 64);
  return texture(canvas);
}

export function createBookScene(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, .1, 40);
  camera.position.z = 8;
  const key = new DirectionalLight(0xfff1d9, 1.65);
  key.position.set(-2, 4, 6);
  const rim = new DirectionalLight(0x93dff9, 2.4);
  rim.position.set(3, 2, -3);
  scene.add(new HemisphereLight(0xfffbf3, 0xd8e4ec, 2.15), key, rim);

  // The page block is inset between two separately rounded cover boards.
  // Geometry is shared; only the jackets in view need to occupy GPU memory.
  const board = new RoundedBoxGeometry(2.4, 3.2, .064, 2, .031);
  const binding = new RoundedBoxGeometry(.18, 3.2, .44, 3, .078);
  const pages = new RoundedBoxGeometry(2.28, 3.1, .338, 2, .018);
  const pageMap = pageEdges();
  const paper = new MeshPhongMaterial({ map: pageMap, shininess: 6 });
  const face = new PlaneGeometry(2.35, 3.148);
  const spine = new PlaneGeometry(.31, 3.054);

  function bind(jacket: Jacket) {
    const group = new Group();
    const cloth = new MeshPhongMaterial({ color: jacket.color, specular: 0x666666, shininess: 34 });
    const maps = [jacket.front, jacket.back, jacket.spine].map(texture);
    const prints = maps.map(map => new MeshPhongMaterial({
      map, specular: new Color(0x323940), shininess: 24,
    }));
    const block = new Mesh(pages, paper);
    block.position.x = .015;
    const hinge = new Mesh(binding, cloth);
    hinge.position.x = -1.13;
    group.add(block, hinge);
    for (const side of [1, -1]) {
      const cover = new Mesh(board, cloth);
      cover.position.z = side * .197;
      const print = new Mesh(face, prints[side > 0 ? 0 : 1]);
      print.rotation.y = side > 0 ? 0 : Math.PI;
      print.position.z = side * .23;
      group.add(cover, print);
    }
    const label = new Mesh(spine, prints[2]);
    label.rotation.y = -Math.PI / 2;
    label.position.x = -1.221;
    group.add(label);
    scene.add(group);
    return {
      group, prints, maps, revision: jacket.revision,
      dispose() {
        scene.remove(group);
        cloth.dispose();
        prints.forEach(material => material.dispose());
        maps.forEach(map => map.dispose());
      },
    };
  }
  const models = new Map<Jacket, ReturnType<typeof bind>>();
  const ray = new Raycaster();
  function pick(x: number, y: number) {
    ray.setFromCamera(new Vector2(x, y), camera);
    const hit = ray.intersectObjects(scene.children)[0];
    if (hit) {
      for (const [jacket, model] of models) {
        if (hit.object.parent === model.group) return jacket;
      }
    }
  }
  let w = 0, h = 0;
  function draw(poses: Pose[], width: number, height: number, viewHeight: number) {
    if (w !== width || h !== height) {
      w = width;
      h = height;
      renderer.setPixelRatio(Math.min(2, Math.max(devicePixelRatio, 1.5)));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = 2 * Math.atan(viewHeight / 16) * 180 / Math.PI;
      camera.updateProjectionMatrix();
    }
    for (const [jacket, model] of models) {
      if (poses.some(p => p.jacket === jacket)) continue;
      model.dispose();
      models.delete(jacket);
    }
    for (const pose of poses) {
      const { jacket, x, y, z, pitch, yaw, roll, scale } = pose;
      let model = models.get(jacket);
      if (!model) {
        model = bind(jacket);
        models.set(jacket, model);
      }
      if (model.revision !== jacket.revision) {
        model.maps.forEach(map => map.needsUpdate = true);
        model.revision = jacket.revision;
      }
      model.group.position.set(x, y, z);
      model.group.rotation.set(pitch, yaw, roll, 'ZXY');
      model.group.scale.setScalar(scale);
      model.prints[0].color.setScalar(1 + z * .14);
    }
    renderer.render(scene, camera);
  }
  function dispose() {
    models.forEach(model => model.dispose());
    [board, binding, pages, face, spine, paper, pageMap].forEach(asset => asset.dispose());
    renderer.dispose();
  }
  return { draw, pick, dispose };
}
