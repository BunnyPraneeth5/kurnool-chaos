// Many people at once for the footpaths. Their walk, run and fall are worked out once per look when
// the game loads and kept in a small picture; the graphics chip then poses everybody from it, so a
// crowd costs one or two draw calls per look and no bones. Shared by our people and friends' people.
import * as THREE from 'three';
import { solid } from '../world/surfaces';
import { nearPeople, shapesOf, type Look } from './figure';
import { Motion, TASK_S, type Doing } from './motion';
import { makeRig } from './rig';

export type Clip = 'stand' | 'walk' | 'run' | 'fly' | 'lie' | 'talk' | 'serve' | 'phone' | 'bowl' | 'bat';
/** `seconds`: how long it takes, for what is not walking or running. */
const CLIPS: Record<Clip, { frames: number; doing: Doing; seconds?: number }> = {
  stand: { frames: 1, doing: { speed: 0, plain: true } },
  walk: { frames: 24, doing: { speed: 1.35, plain: true } },
  run: { frames: 24, doing: { speed: 4.6, plain: true } },
  fly: { frames: 12, doing: { speed: 0, limp: 'fly' } },
  lie: { frames: 1, doing: { speed: 0, limp: 'lie' } },
  // At work (civic/jobs.ts).
  talk: { frames: 40, seconds: TASK_S, doing: { speed: 0, plain: true, task: 'talk' } },
  serve: { frames: 40, seconds: TASK_S, doing: { speed: 0, plain: true, task: 'serve' } },
  phone: { frames: 1, doing: { speed: 0, plain: true, task: 'phone' } },
  bowl: { frames: 16, seconds: 0.6, doing: { speed: 0, plain: true, task: 'bowl' } },
  bat: { frames: 20, seconds: 0.95, doing: { speed: 0, plain: true } },
};
const ROWS = Object.values(CLIPS).reduce((n, c) => n + c.frames, 0), FIRST = {} as Record<Clip, number>;
Object.entries(CLIPS).reduce((at, [name, c]) => ((FIRST[name as Clip] = at), at + c.frames), 0);
const DT = 1 / 60;

const PARS = 'attribute vec4 skinIndex;\nattribute vec4 skinWeight;\nattribute float poseRow;\nuniform highp sampler2D poses;\nmat4 poseBone( float i ) { int x = int( i ) * 4, y = int( poseRow ); return mat4( texelFetch( poses, ivec2( x, y ), 0 ), texelFetch( poses, ivec2( x + 1, y ), 0 ), texelFetch( poses, ivec2( x + 2, y ), 0 ), texelFetch( poses, ivec2( x + 3, y ), 0 ) ); }\n';
/** Pose each point from the picture, where three.js would use a skeleton. */
function posed<T extends THREE.Material>(mat: T, poses: THREE.DataTexture): T {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.poses = { value: poses };
    shader.vertexShader = PARS + shader.vertexShader
      .replace('#include <skinbase_vertex>', 'mat4 pose = skinWeight.x * poseBone( skinIndex.x ) + skinWeight.y * poseBone( skinIndex.y ) + skinWeight.z * poseBone( skinIndex.z ) + skinWeight.w * poseBone( skinIndex.w );')
      .replace('#include <skinnormal_vertex>', 'objectNormal = mat3( pose ) * objectNormal;')
      .replace('#include <skinning_vertex>', 'transformed = ( pose * vec4( transformed, 1.0 ) ).xyz;');
  };
  return mat;
}

interface Kind { near: THREE.InstancedMesh; far: THREE.InstancedMesh; tall: number; stride: Record<'walk' | 'run', number> }

export class Crowd {
  readonly meshes: THREE.InstancedMesh[] = [];
  private readonly kinds: Kind[];
  private readonly size = new THREE.Matrix4();

  constructor(looks: readonly Look[], capacity: number) {
    const specs = looks.map((l) => shapesOf(l)), bones = Math.max(...specs.map((s) => s.design.spec.at.length)), width = bones * 4;
    const data = new Float32Array(width * ROWS * looks.length * 4), poses = new THREE.DataTexture(data, width, ROWS * looks.length, THREE.RGBAFormat, THREE.FloatType);
    const material = posed(new THREE.MeshLambertMaterial({ vertexColors: true }), poses), depth = posed(new THREE.MeshDepthMaterial(), poses);
    this.kinds = specs.map(({ design, simple }, i) => {
      const stride = record(looks[i], design.spec, data, width, i * ROWS);
      const mesh = (g: THREE.BufferGeometry, how: string): THREE.InstancedMesh => {
        const own = new THREE.BufferGeometry();
        for (const name of ['position', 'normal', 'color', 'skinIndex', 'skinWeight']) own.setAttribute(name, g.getAttribute(name));
        own.setIndex(g.index);
        own.setAttribute('poseRow', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage));
        const m = solid(new THREE.InstancedMesh(own, material, capacity));
        m.customDepthMaterial = depth;
        m.name = `street people: ${looks[i].who} ${how}`;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.frustumCulled = false;
        m.count = 0;
        this.meshes.push(m);
        return m;
      };
      return { near: mesh(design.geometry, 'near'), far: mesh(simple, 'far'), tall: design.tall, stride };
    });
    poses.needsUpdate = true;
  }

  tall(look: number): number { return this.kinds[look].tall; }
  /** Metres walked in one full cycle (two steps), so that feet do not slide. */
  stride(look: number, clip: 'walk' | 'run'): number { return this.kinds[look].stride[clip]; }

  begin(): void { for (const m of this.meshes) m.count = 0; }

  /** Draw one person: where their feet are, what they do and how far through it they are (0 to 1, any number repeats), and how far from the player. */
  put(look: number, at: THREE.Matrix4, clip: Clip, t: number, far: number): void {
    const k = this.kinds[look], mesh = far < nearPeople() ? k.near : k.far, slot = mesh.count;
    if (slot >= mesh.instanceMatrix.count) return;
    mesh.count++;
    mesh.setMatrixAt(slot, this.size.makeScale(k.tall, k.tall, k.tall).premultiply(at));
    const n = CLIPS[clip].frames;
    mesh.geometry.getAttribute('poseRow').setX(slot, look * ROWS + FIRST[clip] + Math.min(n - 1, Math.floor((t - Math.floor(t)) * n)) + 0.5);
  }

  end(): void {
    for (const m of this.meshes) {
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      m.geometry.getAttribute('poseRow').needsUpdate = true;
    }
  }
}

/** Write one look's clips into the picture, a row per moment; returns how far one cycle of steps goes. */
function record(look: Look, spec: Parameters<typeof makeRig>[0], data: Float32Array, width: number, row0: number): Record<'walk' | 'run', number> {
  const tall = shapesOf(look).design.tall, stride = { walk: 1, run: 1 }, m = new THREE.Matrix4();
  for (const [name, { frames, doing, seconds }] of Object.entries(CLIPS)) {
    const rig = makeRig(spec), motion = new Motion(rig, look.who, tall), moves = name === 'walk' || name === 'run';
    for (let i = 0; i < 60; i++) motion.update(DT, doing); // into full stride
    motion.startTask();
    const cycle = moves ? motion.cycle : seconds ?? 0.8; // seconds
    if (name === 'bat') motion.hit('cricket', -1, false);
    if (name === 'walk' || name === 'run') stride[name] = cycle * doing.speed;
    for (let f = 0; f < frames; f++) {
      if (f) motion.update(cycle / frames, doing);
      rig.hips.updateMatrixWorld(true);
      rig.all.forEach((b, i) => m.multiplyMatrices(b.matrixWorld, spec.inverses[i]).toArray(data, ((row0 + FIRST[name as Clip] + f) * width + i * 4) * 4));
    }
  }
  return stride;
}

