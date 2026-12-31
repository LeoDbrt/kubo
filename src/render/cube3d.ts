import {
  AmbientLight, BoxGeometry, Color, DirectionalLight, Euler, Group, InstancedMesh, Matrix4, MeshLambertMaterial, MeshPhongMaterial, PerspectiveCamera,
  Quaternion, Raycaster, Scene, Shape, ShapeGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { applyMoves, solved, stickerPos, type State } from '../cube/cube.ts';
import type { Move } from '../cube/moves.ts';
import { stickerAt } from './swipe.ts';

const AXES = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
export const HOME_VIEW = { yaw: -0.62, pitch: 0.52 };
const HELD_VIEW = { yaw: -0.35, pitch: 0.26 };

function stickerShape(s: number, r: number) {
  const p = new Shape();
  p.moveTo(-s + r, -s);
  p.lineTo(s - r, -s); p.quadraticCurveTo(s, -s, s, -s + r);
  p.lineTo(s, s - r); p.quadraticCurveTo(s, s, s - r, s);
  p.lineTo(-s + r, s); p.quadraticCurveTo(-s, s, -s, s - r);
  p.lineTo(-s, -s + r); p.quadraticCurveTo(-s, -s, -s + r, -s);
  return new ShapeGeometry(p, 5);
}

/** Place et orientation d'un autocollant, cube centré sur l'origine. */
export function stickerMatrix(i: number, n: number): Matrix4 {
  const { p, normal } = stickerPos(i, n), dir = new Vector3(...normal), mid = (n - 1) / 2;
  return new Matrix4().compose(
    new Vector3(p[0] - mid, p[1] - mid, p[2] - mid).addScaledVector(dir, 0.502),
    new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), dir), new Vector3(1, 1, 1));
}
/** Rotation affichée quand le mouvement est fait à t (0 à 1). */
export const turnMatrix = (move: Move, t: number) =>
  new Matrix4().makeRotationAxis(AXES[move.axis], -(move.turns === 3 ? -1 : move.turns) * (Math.PI / 2) * t);

/** Cube N×N affiché. L'état logique reste celui du moteur ; ici on ne fait tourner que l'image. */
export class Cube3D {
  readonly canvas: HTMLCanvasElement;
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(28, 1, 0.1, 100);
  private pivot = new Group();
  private stickers: InstancedMesh;
  private bodies: InstancedMesh;
  private baseStickers: Matrix4[] = [];
  private baseBodies: Matrix4[] = [];
  private depthStickers: number[][] = [];
  private depthBodies: number[][] = [];
  private frame = 0;
  private resize: ResizeObserver;
  private n: number;
  private colors: Color[];
  state: State;
  yaw = HOME_VIEW.yaw;
  pitch = HOME_VIEW.pitch;
  private home = HOME_VIEW;
  /** Rotation du vrai cube : celle montrée, et celle à atteindre. */
  private held = new Quaternion();
  private target = new Quaternion();

  /** `full` : faces pleines et brillantes, comme un cube sans autocollants. */
  constructor(host: HTMLElement, n: number, colors: string[], full = false) {
    this.n = n;
    this.state = solved(n);
    this.colors = colors.map((c) => new Color(c));
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.canvas = this.renderer.domElement;
    host.appendChild(this.canvas);

    const mid = (n - 1) / 2;
    const depths = (p: number[]) => p.map((v) => n - 1 - v);
    for (let i = 0; i < 6 * n * n; i++) {
      this.baseStickers.push(stickerMatrix(i, n));
      this.depthStickers.push(depths(stickerPos(i, n).p));
    }
    for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) {
      if (![x, y, z].some((v) => v === 0 || v === n - 1)) continue;
      this.baseBodies.push(new Matrix4().makeTranslation(x - mid, y - mid, z - mid));
      this.depthBodies.push(depths([x, y, z]));
    }
    this.stickers = new InstancedMesh(full ? stickerShape(0.48, 0.1) : stickerShape(0.43, 0.13), full ? new MeshPhongMaterial({ shininess: 60, specular: '#3a3f4a' }) : new MeshLambertMaterial(), this.baseStickers.length);
    this.bodies = new InstancedMesh(new BoxGeometry(...(full ? [0.965, 0.965, 0.965] : [0.995, 0.995, 0.995])), new MeshLambertMaterial({ color: '#15161a' }), this.baseBodies.length);
    this.stickers.frustumCulled = this.bodies.frustumCulled = false;
    this.pivot.add(this.bodies, this.stickers);
    this.scene.add(this.pivot, new AmbientLight('#fff', 2.55));
    const light = new DirectionalLight('#fff', 1.1);
    light.position.set(1.5, 4, 5);
    this.scene.add(light);

    this.pose(null, 0);
    this.paint();
    this.resize = new ResizeObserver(() => this.fit(host));
    this.resize.observe(host);
    this.fit(host);
  }

  private fit(host: HTMLElement) {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Le cube tient toujours en entier, même en tournant ou en paysage.
    const size = this.n * 1.02, need = size / Math.tan((this.camera.fov * Math.PI) / 360);
    this.camera.position.set(0, 0, need * Math.max(1, 1 / this.camera.aspect) * 0.98);
    this.camera.updateProjectionMatrix();
    this.draw();
  }

  /** Dessine au prochain rafraîchissement ; rien ne tourne quand rien ne bouge. */
  draw() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      if (this.held.angleTo(this.target) > 0.003) { this.held.slerp(this.target, 0.35); this.draw(); }
      this.pivot.quaternion.setFromEuler(new Euler(this.pitch, this.yaw, 0, 'XYZ')).multiply(this.held);
      this.renderer.render(this.scene, this.camera);
    });
  }

  private pose(move: Move | null, t: number) {
    const turn = move ? turnMatrix(move, t) : null;
    const m = new Matrix4();
    const place = (mesh: InstancedMesh, base: Matrix4[], depth: number[][]) => {
      base.forEach((b, i) => {
        const moving = turn && depth[i][move!.axis] >= move!.from && depth[i][move!.axis] <= move!.to;
        mesh.setMatrixAt(i, moving ? m.multiplyMatrices(turn, b) : b);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
    place(this.stickers, this.baseStickers, this.depthStickers);
    place(this.bodies, this.baseBodies, this.depthBodies);
  }

  private paint() {
    this.state.forEach((v, i) => this.stickers.setColorAt(i, this.colors[v]));
    this.stickers.instanceColor!.needsUpdate = true;
  }

  setState(state: State) {
    this.state = state;
    this.pose(null, 0);
    this.paint();
    this.draw();
  }

  /** Montre le mouvement à moitié fait (t de 0 à 1) sans changer l'état. */
  preview(move: Move, t: number) {
    this.pose(move, t);
    this.draw();
  }

  commit(move: Move) {
    this.setState(applyMoves(this.state, [move], this.n));
  }

  /** Numéro de la case sous ce point de l'écran, ou null à côté du cube. */
  hit(clientX: number, clientY: number): number | null {
    const box = this.canvas.getBoundingClientRect(), ray = new Raycaster();
    if (!box.width || !box.height) return null;
    this.camera.updateMatrixWorld();
    ray.setFromCamera(new Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2), this.camera);
    ray.ray.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(this.pitch, this.yaw, 0, 'XYZ')).invert());
    return stickerAt(ray.ray, this.n);
  }

  orbit(dx: number, dy: number) {
    this.yaw += dx * 0.01;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + dy * 0.01));
    this.draw();
  }

  /** Suit la rotation d'un vrai cube. Il est déjà penché vers soi : la vue de départ l'est moins. */
  aim(q: Quaternion) {
    this.target.copy(q);
    if (this.home === HOME_VIEW) { this.home = HELD_VIEW; this.held.copy(q); this.resetView(); }
    if (this.held.angleTo(q) > 0.003) this.draw();
  }

  resetView() {
    this.yaw = this.home.yaw;
    this.pitch = this.home.pitch;
    this.draw();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.resize.disconnect();
    this.stickers.geometry.dispose();
    this.bodies.geometry.dispose();
    this.renderer.dispose();
    // iOS limite le nombre de contextes 3D : on rend celui-ci tout de suite.
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
