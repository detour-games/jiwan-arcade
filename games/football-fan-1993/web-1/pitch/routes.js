import * as THREE from './vendor/three.module.min.js';

export const teamInk = [0x6de4ff, 0xff8278];

export class Marks {
  constructor() {
    this.vertices = [];
  }
  triangle(ax, az, bx, bz, cx, cz) {
    this.vertices.push(ax, 0, az, bx, 0, bz, cx, 0, cz);
  }
  line(ax, az, bx, bz, width) {
    const length = Math.hypot(bx - ax, bz - az);
    if (length < .001) return;
    const nx = (az - bz) * width / (2 * length);
    const nz = (bx - ax) * width / (2 * length);
    this.triangle(ax + nx, az + nz, bx - nx, bz - nz, bx + nx, bz + nz);
    this.triangle(ax + nx, az + nz, ax - nx, az - nz, bx - nx, bz - nz);
  }
  dashed(ax, az, bx, bz, width) {
    const length = Math.hypot(bx - ax, bz - az);
    if (length < .001) return;
    const dx = (bx - ax) / length;
    const dz = (bz - az) / length;
    for (let t = 0; t < length; t += 1.65) {
      const end = Math.min(length, t + .93);
      this.line(ax + t * dx, az + t * dz, ax + end * dx, az + end * dz, width);
    }
  }
  shape(x, z, rx, rz, first, span, steps, width) {
    for (let i = 0; i < steps; i++) {
      const a = first + span * i / steps;
      const b = first + span * (i + 1) / steps;
      this.line(x + rx * Math.cos(a), z + rz * Math.sin(a),
        x + rx * Math.cos(b), z + rz * Math.sin(b), width);
    }
  }
  arrow(x, z, dx, dz, length, width, stroke) {
    this.line(x - dx * length - dz * width, z - dz * length + dx * width, x, z, stroke);
    this.line(x - dx * length + dz * width, z - dz * length - dx * width, x, z, stroke);
  }
  mesh(color, elevation, opacity = 1, order = 0) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.vertices, 3));
    const material = new THREE.MeshBasicMaterial({
      color, side: THREE.DoubleSide, opacity, transparent: opacity < 1, depthWrite: opacity === 1
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = elevation;
    mesh.renderOrder = order;
    return mesh;
  }
}

export function disposeMeshes(group) {
  group.traverse(object => {
    if (object.geometry) object.geometry.dispose();
    if (object.material) object.material.dispose();
  });
  group.clear();
}

export class Routes {
  constructor(scene) {
    this.layer = new THREE.Group();
    scene.add(this.layer);
    this.key = '';
  }
  show(routes, focus, length, width) {
    const key = length + '/' + width + '/' + focus + '/' + routes.map(route => route.id + ':' + route.index + ':' + route.chance + ':' +
      route.segments.map(segment => [segment.from.x, segment.from.y, segment.to.x, segment.to.y, segment.ball].join()).join('|')).join('/');
    if (this.key === key) return;
    this.key = key;
    disposeMeshes(this.layer);
    const sorted = routes.slice().sort((a, b) => Number(a.id === focus) - Number(b.id === focus));
    for (const route of sorted) {
      const selected = route.id === focus;
      const muted = focus && !selected;
      const outline = new Marks();
      const path = new Marks();
      const cap = new Marks();
      for (const [i, segment] of route.segments.entries()) {
        let ax = segment.from.x - length / 2;
        let az = segment.from.y - width / 2;
        const tx = segment.to.x - length / 2;
        const tz = segment.to.y - width / 2;
        const distance = Math.hypot(tx - ax, tz - az);
        if (distance < .55) {
          if (i === 0) this.glyph(cap, route.index, tx, tz, .73);
          continue;
        }
        const dx = (tx - ax) / distance;
        const dz = (tz - az) / distance;
        const close = distance < 4.5;
        const setback = Math.min(1.48, distance * (close ? .10 : .27));
        ax += dx * setback;
        az += dz * setback;
        const chance = route.chance ?? .5;
        const stroke = segment.ball
          ? (selected ? .43 : .27) + .24 * chance
          : (selected ? .30 : .21) + .17 * chance;
        const tip = Math.min(1.25, distance * .26);
        const shaft = segment.ball ? 'line' : 'dashed';
        outline[shaft](ax, az, tx, tz, stroke + .38);
        outline.arrow(tx, tz, dx, dz, tip, tip * .57, stroke + .33);
        path[shaft](ax, az, tx, tz, stroke);
        path.arrow(tx, tz, dx, dz, tip, tip * .57, stroke);
        if (i === 0) {
          const offset = close ? (route.index % 2 === 0 ? 2.12 : -2.12) : 0;
          const ahead = close ? .83 : 1.34;
          const markX = tx + dx * ahead - dz * offset;
          const markZ = tz + dz * ahead + dx * offset;
          if (close) cap.line(tx, tz, tx + (markX - tx) * .68, tz + (markZ - tz) * .68, .19);
          this.glyph(cap, route.index, markX, markZ, .64);
        }
      }
      const y = selected ? .22 : .14;
      const layers = [outline.mesh(0x071a1c, y - .01, muted ? .24 : .90, selected ? 5 : 2),
        path.mesh(teamInk[route.side], y, muted ? .35 : selected ? 1 : .84, selected ? 6 : 3),
        cap.mesh(teamInk[route.side], y + .015, muted ? .53 : 1, selected ? 7 : 4)];
      for (const mesh of layers) {
        mesh.material.depthTest = false;
        mesh.material.depthWrite = false;
        mesh.material.transparent = true;
      }
      this.layer.add(...layers);
    }
  }
  glyph(marks, index, x, z, radius) {
    const points = [20, 4, 4, 3][index % 4];
    const rotation = [0, Math.PI / 4, 0, -Math.PI / 2][index % 4];
    const r = index % 4 === 1 ? radius * 1.14 : radius;
    marks.shape(x, z, r, r, rotation, Math.PI * 2, points, .23);
  }
}
