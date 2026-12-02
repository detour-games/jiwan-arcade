import * as THREE from './vendor/three.module.min.js';
import { buildPitch } from './stadium.js';
import { Players } from './players.js';
import { Routes, disposeMeshes, teamInk } from './routes.js';

const bridge = {
  postMessage: (pitchStatus) => parent.postMessage({ pitchStatus }, location.origin),
  addEventListener: (type, listener) => addEventListener(type, (event) => {
    if (event.source === parent && event.origin === location.origin) listener(event);
  }),
};
const radius = .41;
const canvas = document.querySelector('canvas');
const score = document.querySelector('.score');
const clock = document.querySelector('time');
const home = document.querySelector('header .home');
const away = document.querySelector('header .away');
const commentary = document.querySelector('.match-commentary');
const nameLayer = document.querySelector('.player-labels');

function createBall(scene) {
  const geometry = new THREE.IcosahedronGeometry(radius, 1);
  const shaded = geometry.getAttribute('position');
  const paint = new Float32Array(shaded.count * 3);
  const dark = new THREE.Color(0x234235);
  const light = new THREE.Color(0xfff7dc);
  for (let side = 0; side < shaded.count / 3; side++) {
    const color = (side * 17 + 2) % 13 < 3 ? dark : light;
    for (let point = 0; point < 3; point++) color.toArray(paint, (3 * side + point) * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(paint, 3));
  const ball = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 }));
  scene.add(ball);
  return ball;
}

function createTrail(scene) {
  const trailGeometry = new THREE.BufferGeometry();
  const points = new Float32Array(9);
  trailGeometry.setAttribute('position', new THREE.BufferAttribute(points, 3).setUsage(THREE.DynamicDrawUsage));
  const trail = new THREE.Mesh(trailGeometry, new THREE.MeshBasicMaterial({
    color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: .7, depthWrite: false
  }));
  trail.frustumCulled = false;
  trail.renderOrder = 8;
  scene.add(trail);
  return { trail, points };
}

function writeScore(frame) {
  const seconds = Math.floor(frame.clockSeconds);
  const minute = Math.floor(seconds / 60);
  const time = String(minute).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  const result = frame.homeScore + '  :  ' + frame.awayScore;
  if (home.textContent !== frame.home) home.textContent = frame.home;
  if (away.textContent !== frame.away) away.textContent = frame.away;
  if (score.textContent !== result) score.textContent = result;
  if (clock.textContent !== time) clock.textContent = time;
  document.querySelector('header').hidden = !frame.scoreboard;
  document.body.classList.toggle('waiting', !!frame.routes?.length);
}

function startPitch() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x101d25);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xd8f6ff, 0x34554a, 2.25));
  const light = new THREE.DirectionalLight(0xfff2d9, 2.05);
  light.position.set(-32, 80, -30);
  scene.add(light);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 380);
  const players = new Players(scene);
  const routes = new Routes(scene);
  const ball = createBall(scene);
  const { trail, points } = createTrail(scene);
  let stadium;
  let layout = '';
  let cameraKey = '';
  let incoming;
  let frame;
  let ballNext;
  let animation = 0;
  let lastDraw = 0;
  let painted = false;
  let failed = false;
  let scoreKey = '';
  const spinAxis = new THREE.Vector3();
  const projected = new THREE.Vector3();

  function resize(view) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const pixels = Math.max(1, width * height);
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(1920 * 1080 / pixels));
    const key = [width, height, ratio, view.scale, view.centerY, view.depthScale].join('/');
    if (key === cameraKey) return;
    cameraKey = key;
    renderer.setPixelRatio(ratio);
    renderer.setSize(Math.max(1, width), Math.max(1, height), false);
    const scale = view.scale;
    camera.position.set(0, 135 * view.depthScale, 135 * Math.sqrt(1 - view.depthScale ** 2));
    camera.lookAt(0, 0, 0);
    camera.left = -view.width / (2 * scale);
    camera.right = view.width / (2 * scale);
    camera.top = view.centerY / scale;
    camera.bottom = (view.centerY - view.height) / scale;
    camera.updateProjectionMatrix();
  }

  function receive(next, events) {
    const dimensions = [next.pitchLength, next.pitchWidth, next.goalWidth].join('/');
    if (layout !== dimensions) {
      if (stadium) {
        scene.remove(stadium);
        disposeMeshes(stadium);
      }
      stadium = buildPitch(next.pitchLength, next.pitchWidth, next.goalWidth);
      scene.add(stadium);
      layout = dimensions;
    }
    next.actions = events;
    players.receive(next, next.reset);
    routes.show(next.routes ?? [], next.focus ?? '', next.pitchLength, next.pitchWidth);
    const x = next.ball.position.x - next.pitchLength / 2;
    const z = next.ball.position.y - next.pitchWidth / 2;
    ballNext = new THREE.Vector3(x, radius + Math.max(0, next.ball.height), z);
    if (!frame || next.paused || next.reset || ball.position.distanceTo(ballNext) > 15) {
      ball.position.copy(ballNext);
      ball.rotation.set(0, 0, 0);
    }
    if (next.reset) {
      delete canvas.dataset.pass;
      delete canvas.dataset.shot;
    }
    for (const event of events)
      if (event.kind === 'Pass' || event.kind === 'Shot') canvas.dataset[event.kind.toLowerCase()] = next.revision;
    const hud = [next.scoreboard, next.home, next.away, next.homeScore, next.awayScore,
      Math.floor(next.clockSeconds), !!next.routes?.length].join('/');
    if (hud !== scoreKey) { writeScore(next); scoreKey = hud; }
    const caption = next.commentary ?? '';
    if (commentary.textContent !== caption) commentary.textContent = caption;
    commentary.hidden = !caption;
    canvas.dataset.direction = next.homeAttackDirection;
    canvas.dataset.routes = (next.routes ?? []).length;
    canvas.dataset.focus = next.focus ?? '';
  }

  function moveBall(seconds) {
    const beforeX = ball.position.x;
    const beforeZ = ball.position.z;
    ball.position.lerp(ballNext, 1 - Math.exp(-seconds * 37));
    const dx = ball.position.x - beforeX;
    const dz = ball.position.z - beforeZ;
    const travel = Math.hypot(dx, dz);
    if (travel > .001) {
      spinAxis.set(dz / travel, 0, -dx / travel);
      ball.rotateOnWorldAxis(spinAxis, travel / radius);
    }
    const flight = frame.ball.flight;
    trail.visible = !!flight && !frame.paused;
    if (trail.visible) {
      const velocity = frame.ball.velocity;
      const length = Math.hypot(velocity.x, velocity.y);
      const ux = length > .01 ? velocity.x / length : 1;
      const uz = length > .01 ? velocity.y / length : 0;
      const cx = ball.position.x - ux * .30;
      const cz = ball.position.z - uz * .30;
      const back = Math.min(flight.shot ? 4.9 : 3.25,
        Math.hypot(cx - flight.x + frame.pitchLength / 2, cz - flight.y + frame.pitchWidth / 2));
      const endX = cx - ux * back;
      const endZ = cz - uz * back;
      const y = Math.max(.17, (ball.position.y - radius) * .87 + .13);
      const width = flight.shot ? .24 : .16;
      points.set([cx + uz * width, y, cz - ux * width, endX, y - .04, endZ, cx - uz * width, y, cz + ux * width]);
      trailGeometryUpdate();
      trail.material.color.setHex(teamInk[frame.possessionTeam]);
    }
    return ball.position.distanceToSquared(ballNext) > .00002;
  }

  function drawNames() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const boxes = [];
    let count = 0;
    for (const label of frame.labels ?? []) {
      const rig = players.rigs.get(label.id);
      if (!rig) continue;
      let name = nameLayer.children[count++];
      if (!name) {
        name = document.createElement('span');
        nameLayer.append(name);
      }
      const style = 'player-name ' + (rig.player.team === 0 ? 'home' : 'away');
      if (name.className !== style) name.className = style;
      if (name.dataset.owner !== String(label.owner)) name.dataset.owner = label.owner;
      if (name.textContent !== label.text || name.hidden) {
        name.hidden = false;
        name.textContent = label.text;
        name.labelWidth = name.offsetWidth;
      }
      projected.set(rig.x, 3, rig.z).project(camera);
      const w = name.labelWidth;
      const center = Math.min(width - w / 2 - 4, Math.max(w / 2 + 4, (1 + projected.x) * width / 2));
      const base = (1 - projected.y) * height / 2;
      const top = frame.scoreboard ? 48 : 4;
      const bottom = height - (commentary.hidden ? 28 : 51);
      const fit = y => Math.max(top, Math.min(y, bottom));
      const left = center - w / 2;
      let y = fit(base - 25);
      for (const offset of [-25, -51, 4, -77, 30]) {
        const candidate = fit(base + offset);
        if (boxes.every(box => left >= box.right + 4 || left + w <= box.left - 4 ||
            candidate + 25 <= box.y || candidate >= box.y + 25)) {
          y = candidate;
          break;
        }
      }
      name.style.transform = `translate(${Math.round(left)}px, ${Math.round(y)}px)`;
      boxes.push({ left, right: left + w, y });
    }
    for (; count < nameLayer.children.length; count++) nameLayer.children[count].hidden = true;
  }

  function trailGeometryUpdate() {
    trail.geometry.setDrawRange(0, 3);
    trail.geometry.attributes.position.needsUpdate = true;
  }

  function report(error) {
    if (failed) return;
    failed = true;
    bridge.postMessage('error: ' + (error.message ?? error));
  }

  let events = [];
  function draw(now) {
    animation = 0;
    if (failed) return;
    try {
      if (incoming) {
        receive(incoming, events);
        frame = incoming;
        incoming = undefined;
        events = [];
      }
      if (!frame) return;
      resize(frame.view);
      const elapsed = lastDraw ? Math.min(.05, (now - lastDraw) / 1000) : 1 / 60;
      lastDraw = now;
      const activePlayers = players.update(elapsed, frame.paused);
      const activeBall = moveBall(elapsed);
      renderer.render(scene, camera);
      drawNames();
      canvas.dataset.revision = frame.revision;
      if (!painted) {
        painted = true;
        requestAnimationFrame(() => { if (!failed) bridge.postMessage('painted'); });
      }
      if (activePlayers || activeBall) animation = requestAnimationFrame(draw);
    } catch (error) {
      report(error);
    }
  }

  bridge.addEventListener('message', ({ data }) => {
    incoming = data;
    if (data.reset) events = [];
    if (data.actions) events.push(...data.actions);
    if (!animation) animation = requestAnimationFrame(draw);
  });
  canvas.addEventListener('webglcontextlost', () => report(new Error('WebGL context lost')));
  bridge.postMessage('ready');
}

try {
  startPitch();
} catch (error) {
  bridge.postMessage('error: ' + (error.message ?? error));
}
