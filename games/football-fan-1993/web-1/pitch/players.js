import * as THREE from './vendor/three.module.min.js';
import { teamInk } from './routes.js';

const maxPlayers = 22;
const shirts = [0x168fb0, 0xbd3c45];
const trims = [0xc5eff7, 0xffc7b7];
const shorts = [0x102b47, 0x4e1c30];
const skins = [0xb77957, 0x9b6148, 0x69442f, 0xd49c78, 0xc78965];

function batch(scene, geometry, count, floor = false, color = 0xffffff) {
  const material = floor ? new THREE.MeshBasicMaterial({
    color, side: THREE.DoubleSide, transparent: true, opacity: .90, depthWrite: false
  }) : new THREE.MeshStandardMaterial({ color, roughness: .92 });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}

function ring(points, angle) {
  const shape = new THREE.RingGeometry(.87, 1.15, points, 1, angle);
  shape.rotateX(-Math.PI / 2);
  return shape;
}

export class Players {
  constructor(scene) {
    this.rigs = new Map();
    this.rings = [batch(scene, ring(28, 0), maxPlayers, true, teamInk[0]),
      batch(scene, ring(4, 0), maxPlayers, true, teamInk[1])];
    const shadow = new THREE.CircleGeometry(1.03, 16);
    shadow.rotateX(-Math.PI / 2);
    this.shadow = batch(scene, shadow, maxPlayers, true, 0x102a29);
    this.shadow.material.opacity = .55;
    const box = new THREE.BoxGeometry(1, 1, 1);
    this.body = batch(scene, box, maxPlayers * 2);
    this.limbs = batch(scene, box, maxPlayers * 8);
    this.head = batch(scene, new THREE.IcosahedronGeometry(.5, 1), maxPlayers * 2);
    this.transform = new THREE.Object3D();
    this.color = new THREE.Color();
  }

  receive(frame, reset) {
    if (reset) this.rigs.clear();
    const active = new Set();
    for (const player of frame.players) {
      active.add(player.id);
      const x = player.position.x - frame.pitchLength / 2;
      const z = player.position.y - frame.pitchWidth / 2;
      const direction = player.team === 0 ? frame.homeAttackDirection : -frame.homeAttackDirection;
      let rig = this.rigs.get(player.id);
      if (!rig) {
        rig = { x, z, yaw: direction * Math.PI / 2, speed: 0, phase: player.number * 1.3, gesture: 0, action: '' };
        this.rigs.set(player.id, rig);
      }
      rig.player = player;
      rig.nextX = x;
      rig.nextZ = z;
      if (frame.paused || Math.hypot(x - rig.x, z - rig.z) > 15) {
        rig.x = x;
        rig.z = z;
      }
      const pace = Math.hypot(player.velocity.x, player.velocity.y);
      if (pace > .40) rig.nextYaw = Math.atan2(player.velocity.x, player.velocity.y);
      else if (rig.nextYaw === undefined) rig.nextYaw = rig.yaw;
      rig.nextSpeed = frame.paused ? 0 : pace;
    }
    for (const id of this.rigs.keys()) if (!active.has(id)) this.rigs.delete(id);
    for (const event of frame.actions) {
      const rig = this.rigs.get(event.actorId);
      if (rig) {
        rig.gesture = event.kind === 'Save' ? .54 : .36;
        rig.action = event.kind;
        if (event.destination) {
          const dx = event.destination.x - rig.player.position.x;
          const dz = event.destination.y - rig.player.position.y;
          if (Math.hypot(dx, dz) > .4) rig.nextYaw = Math.atan2(dx, dz);
        }
      }
    }
  }

  update(seconds, paused) {
    for (const mesh of [...this.rings, this.shadow, this.body, this.limbs, this.head]) mesh.count = 0;
    const blend = 1 - Math.exp(-seconds * 27);
    let moving = false;
    for (const rig of this.rigs.values()) {
      rig.x += (rig.nextX - rig.x) * blend;
      rig.z += (rig.nextZ - rig.z) * blend;
      rig.speed += (rig.nextSpeed - rig.speed) * blend;
      const turn = Math.atan2(Math.sin(rig.nextYaw - rig.yaw), Math.cos(rig.nextYaw - rig.yaw));
      rig.yaw += turn * blend;
      if (!paused) rig.phase += seconds * Math.min(19, 2 + rig.speed * 2);
      rig.gesture = Math.max(0, rig.gesture - seconds);
      moving ||= rig.gesture > 0 || Math.hypot(rig.x - rig.nextX, rig.z - rig.nextZ) > .035;
      this.draw(rig);
    }
    for (const mesh of [...this.rings, this.shadow, this.body, this.limbs, this.head]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    return moving;
  }

  draw(rig) {
    const { player, x, z, yaw } = rig;
    const side = player.team;
    const stride = Math.sin(rig.phase) * Math.min(.63, rig.speed * .14);
    const strikesBall = ['Pass', 'Shot', 'Tackle', 'Clearance'].includes(rig.action);
    const kick = strikesBall ? Math.sin(rig.gesture * Math.PI / .36) * .89 : 0;
    const dive = rig.action === 'Save' ? Math.sin(rig.gesture * Math.PI / .54) * .52 : 0;
    const lift = Math.abs(stride) * .10;
    const skin = skins[Math.abs(player.number) % skins.length];
    const kit = player.keeper ? trims[side] : shirts[side];
    this.part(this.shadow, x + .24, .036, z + .32, 0, 0, 1.19, 1, .86);
    this.part(this.rings[side], x, .048, z, 0, 0, 1.10, 1, 1.10);
    const offsetX = Math.cos(yaw);
    const offsetZ = Math.sin(yaw);
    const local = (batch, px, py, pz, sx, sy, sz, tint, swing = 0) =>
      this.part(batch, x + px * offsetX + pz * offsetZ, py + lift, z - px * offsetZ + pz * offsetX, yaw, swing,
        sx, sy, sz, tint);

    local(this.body, 0, 1.90 - dive * .27, .04, .88, .79, .53, kit, dive);
    local(this.body, 0, 1.43, 0, .75, .31, .50, shorts[side]);
    local(this.head, 0, 2.51 - dive * .34, .09, .53, .57, .53, skin);
    local(this.head, 0, 2.71 - dive * .34, .045, .51, .25, .44, 0x272122);
    for (const leg of [-1, 1]) {
      const gait = stride * leg + (leg === 1 ? kick : 0);
      local(this.limbs, .245 * leg, .86 - Math.abs(gait) * .11, .27 * gait, .29, .81, .26, shorts[side], gait);
      local(this.limbs, .245 * leg, .40, .53 * gait, .235, .51, .25, trims[side], gait * .62);
      local(this.limbs, .245 * leg, .15 + Math.abs(gait) * .072, .57 * gait + .10, .26, .21, .41, 0x15252c);
      local(this.limbs, .51 * leg, 1.66 + Math.abs(dive) * .44, -.31 * gait, .223, .59, .24,
        player.keeper ? kit : skin, -gait * .72);
    }
  }

  part(mesh, x, y, z, yaw, tilt, sx, sy, sz, color) {
    const transform = this.transform;
    transform.position.set(x, y, z);
    transform.rotation.set(tilt, yaw, 0, 'YXZ');
    transform.scale.set(sx, sy, sz);
    transform.updateMatrix();
    const index = mesh.count++;
    mesh.setMatrixAt(index, transform.matrix);
    if (color !== undefined) mesh.setColorAt(index, this.color.setHex(color));
  }
}
