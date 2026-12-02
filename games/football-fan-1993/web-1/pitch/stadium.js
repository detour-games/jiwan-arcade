import * as THREE from './vendor/three.module.min.js';
import { Marks } from './routes.js';

const tau = Math.PI * 2;

function plane(x, z, width, depth, height, material) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, height, z);
  return mesh;
}

function solid(color) {
  return new THREE.MeshBasicMaterial({ color });
}

function block(width, height, depth, x, y, z, color) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color, roughness: .85 }));
  mesh.position.set(x, y, z);
  return mesh;
}

function turfMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      lightGrass: { value: new THREE.Color(0x427d61) },
      darkGrass: { value: new THREE.Color(0x336b55) }
    },
    vertexShader: [
      'varying vec2 grass;',
      'void main() {',
      '  grass = uv;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 lightGrass;',
      'uniform vec3 darkGrass;',
      'varying vec2 grass;',
      'float grain(vec2 p) { return fract(sin(dot(p, vec2(19.13, 79.33))) * 43758.5453); }',
      'void main() {',
      '  float band = mod(floor(grass.x * 14.0), 2.0);',
      '  float thread = grain(floor(grass * vec2(970.0, 570.0))) - 0.5;',
      '  float cut = sin(grass.x * 1180.0) * 0.013;',
      '  vec2 v = (grass - vec2(0.48, 0.57)) * vec2(1.36, 1.13);',
      '  float light = clamp(1.10 - dot(v, v) * 0.35, 0.77, 1.10);',
      '  vec3 grassColor = mix(lightGrass, darkGrass, band) * (light + thread * 0.09 + cut);',
      '  gl_FragColor = vec4(grassColor, 1.0);',
      '  #include <colorspace_fragment>',
      '}'
    ].join('\n')
  });
}

function rectangle(marks, left, top, right, bottom, stroke) {
  marks.line(left, top, right, top, stroke);
  marks.line(right, top, right, bottom, stroke);
  marks.line(right, bottom, left, bottom, stroke);
  marks.line(left, bottom, left, top, stroke);
}

function fieldMarkings(length, width) {
  const x = length / 2;
  const z = width / 2;
  const marks = new Marks();
  const stroke = .24;
  rectangle(marks, -x, -z, x, z, stroke);
  marks.line(0, -z, 0, z, stroke);
  marks.shape(0, 0, 9.15, 9.15, 0, tau, 80, stroke);
  marks.shape(0, 0, .16, .16, 0, tau, 14, .23);
  for (const side of [-1, 1]) {
    const end = x * side;
    const box = end - 16.5 * side;
    const six = end - 5.5 * side;
    rectangle(marks, Math.min(box, end), -20.16, Math.max(box, end), 20.16, stroke);
    rectangle(marks, Math.min(six, end), -9.16, Math.max(six, end), 9.16, stroke);
    const penalty = end - 11 * side;
    marks.shape(penalty, 0, .14, .14, 0, tau, 12, .22);
    const angle = Math.acos(5.5 / 9.15);
    marks.shape(penalty, 0, 9.15, 9.15, (side === 1 ? Math.PI : 0) - angle, 2 * angle, 25, stroke);
    for (const edge of [-1, 1]) {
      const start = side === 1 ? edge === 1 ? Math.PI : Math.PI / 2 : edge === 1 ? -Math.PI / 2 : 0;
      marks.shape(end, edge * z, 1.03, 1.03, start, Math.PI / 2, 12, stroke);
    }
  }
  return marks.mesh(0xdceadc, .025, .88);
}

function goal(length, goalWidth, side) {
  const root = new THREE.Group();
  const x = side * length / 2;
  const rear = x + side * 2.64;
  const top = 2.44;
  const half = goalWidth / 2;
  const frame = 0xebf2df;
  const posts = [
    block(.15, top, .15, x, top / 2, -half, frame),
    block(.15, top, .15, x, top / 2, half, frame),
    block(.15, .15, goalWidth + .16, x, top, 0, frame),
    block(2.73, .096, .115, (x + rear) / 2, .095, -half, frame),
    block(2.73, .096, .115, (x + rear) / 2, .095, half, frame),
    block(.102, .092, goalWidth, rear, .09, 0, frame)
  ];
  root.add(...posts);
  const net = [];
  function line(a, b) { net.push(...a, ...b); }
  for (let i = 0; i <= 17; i++) {
    const z = -half + i * goalWidth / 17;
    line([x, top, z], [rear, .21, z]);
  }
  for (let i = 1; i <= 7; i++) {
    const t = i / 7;
    const distance = x + (rear - x) * t;
    const elevation = top - (top - .21) * t;
    line([distance, elevation, -half], [distance, elevation, half]);
    for (const edge of [-half, half]) line([distance, .09, edge], [distance, elevation, edge]);
  }
  for (const edge of [-half, half]) {
    for (let i = 1; i <= 5; i++)
      line([x, .21 + (top - .21) * i / 5, edge], [rear, .21, edge]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(net, 3));
  root.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color: 0xc0ddd8, transparent: true, opacity: .43, depthWrite: false
  })));
  root.add(plane((x + rear) / 2, 0, 2.58, goalWidth - .10, -.025, solid(0x193530)));
  return root;
}

export function buildPitch(length, width, goalWidth) {
  const root = new THREE.Group();
  const apron = solid(0x17363a);
  const graphite = 0x1b2e35;
  const border = new Marks();
  const inlays = new Marks();
  const halfLength = length / 2;
  const halfWidth = width / 2;
  root.add(
    block(length + 13, 1.55, width + 12.6, 0, -.88, 0, graphite),
    plane(0, 0, length + 12.1, width + 12, -.06, apron),
    plane(0, 0, length + 1.8, width + 1.6, -.018, solid(0x274e3e)),
    plane(0, 0, length, width, 0, turfMaterial()),
    fieldMarkings(length, width),
    goal(length, goalWidth, -1),
    goal(length, goalWidth, 1)
  );
  rectangle(border, -halfLength - 5.85, -halfWidth - 5.74, halfLength + 5.85, halfWidth + 5.74, .13);
  for (const side of [-1, 1]) {
    const edge = side * (halfWidth + 4.48);
    border.line(-halfLength - 2.0, edge, halfLength + 2.0, edge, .092);
    for (let mark = 1; mark < 31; mark++) {
      const x = (mark / 31 - .5) * length;
      inlays.line(x, edge - .36, x, edge + .36, mark % 5 === 0 ? .27 : .13);
    }
    for (const step of [0, 1]) {
      const z = side * (halfWidth + 6.2 + step * .96);
      root.add(block(length + 13.4 + step, .25, .89, 0, -.16 + step * .19, z, step ? 0x23373d : 0x304249));
      border.line(-halfLength - 6.05, z, halfLength + 6.05, z, .13);
    }
  }
  root.add(border.mesh(0x739893, .022, .54), inlays.mesh(0x79918e, .028, .60));
  return root;
}
