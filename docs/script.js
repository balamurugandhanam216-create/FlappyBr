// Flappy Arcade 3D (needs three.js r128, loaded before this file)
const $ = id => document.getElementById(id);
const canvas = $("gameCanvas"), overlay = $("overlay"), status = $("connectionStatus");

const GROUND = 0, CEIL = 20, R = 0.85, PIPE_R = 1.5, GAP = 6.2, SPACING = 12;
const GRAVITY = 36, FLAP = 12;

// ---------- renderer, camera, lights ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const sky = document.createElement("canvas");
sky.width = 2; sky.height = 256;
const g = sky.getContext("2d"), grad = g.createLinearGradient(0, 0, 0, 256);
[[0, "#0b1450"], [0.45, "#5b3f9e"], [0.7, "#ff8a65"], [1, "#ffd180"]]
    .forEach(s => grad.addColorStop(s[0], s[1]));
g.fillStyle = grad; g.fillRect(0, 0, 2, 256);
scene.background = new THREE.CanvasTexture(sky);
scene.fog = new THREE.Fog(0xd9849a, 45, 130);

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x3a5a30, 0.75));
const sun = new THREE.DirectionalLight(0xffd9a0, 0.9);
sun.position.set(-10, 30, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 45, top: 30, bottom: -20 });
scene.add(sun);

const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
function mesh(geo, material, parent = scene, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
}
const rand = (a, b) => a + Math.random() * (b - a);

// ---------- world ----------
const floor = mesh(new THREE.PlaneGeometry(400, 200), mat(0x4d9e38), scene, 0, GROUND, -40);
floor.rotation.x = -Math.PI / 2;
floor.castShadow = false;

const scenery = []; // {obj, speed, span}
function scroll(obj, speed, span) { scenery.push({ obj, speed, span }); }

const stripeGeo = new THREE.BoxGeometry(2, 0.1, 10), stripeMat = mat(0x72bf44);
for (let x = -40; x < 60; x += 5) scroll(mesh(stripeGeo, stripeMat, scene, x, 0.02, 0), 1, 100);

const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 1.6, 8);
const leafGeo = new THREE.ConeGeometry(1.4, 3.2, 8);
for (let i = 0; i < 50; i++) {
    const tree = new THREE.Group();
    mesh(trunkGeo, mat(0x6b4226), tree, 0, 0.8, 0);
    mesh(leafGeo, mat(i % 2 ? 0x1f7a4d : 0x2e9e5b), tree, 0, 3, 0);
    tree.position.set(rand(-50, 70), 0, rand(-30, -7));
    tree.scale.setScalar(rand(0.6, 1.4));
    scene.add(tree);
    scroll(tree, 1, 120);
}

for (let i = 0; i < 18; i++) {
    const h = rand(10, 26);
    const hill = mesh(new THREE.ConeGeometry(h * 0.8, h, 6),
        mat(i % 2 ? 0x56508f : 0x3f4a80, { flatShading: true }),
        scene, -80 + i * 11, h / 2, rand(-75, -55));
    hill.castShadow = false;
    scroll(hill, 0.15, 198);
}

const puffGeo = new THREE.SphereGeometry(1, 12, 10);
const cloudMat = mat(0xffffff, { emissive: 0x665566 });
for (let i = 0; i < 12; i++) {
    const cloud = new THREE.Group();
    [[0, 0, 1.5], [1.7, -0.2, 1.1], [-1.6, -0.3, 1]].forEach(p =>
        mesh(puffGeo, cloudMat, cloud, p[0], p[1], 0).scale.setScalar(p[2]));
    cloud.children.forEach(c => c.castShadow = false);
    cloud.position.set(rand(-60, 70), rand(14, 30), rand(-45, -18));
    scene.add(cloud);
    scroll(cloud, 0.3, 130);
}

mesh(new THREE.SphereGeometry(7, 32, 32),
    new THREE.MeshBasicMaterial({ color: 0xffe3a0, fog: false }), scene, 40, 16, -110);

// ---------- bird ----------
const bird = new THREE.Group();
scene.add(bird);
const ball = new THREE.SphereGeometry(R, 32, 24);
mesh(ball, mat(0xfacc15, { emissive: 0x332200 }), bird);

// Friend's face, turned toward the camera
const faceTex = new THREE.TextureLoader().load("friend_apple.webp.png",
    () => face.visible = true);
const face = mesh(new THREE.CircleGeometry(R * 0.82, 40),
    new THREE.MeshBasicMaterial({ map: faceTex }), bird);
face.rotation.y = -0.4;
face.position.set(-0.37, 0, 0.88);
face.visible = false;

const beak = mesh(new THREE.ConeGeometry(0.3, 0.8, 16), mat(0xfb923c), bird, 1.1, -0.15, 0.2);
beak.rotation.z = -Math.PI / 2;

const wings = [1, -1].map(side => {
    const pivot = new THREE.Group();
    pivot.position.set(-0.2, 0, side * 0.7);
    bird.add(pivot);
    mesh(ball, mat(0xdbeafe), pivot, -0.4, 0, side * 0.7).scale.set(0.8, 0.15, 1);
    return { pivot, side };
});

// ---------- pipes ----------
const pipeMat = mat(0x22c55e, { metalness: 0.35, roughness: 0.3 });
const capMat = mat(0x4ade80, { metalness: 0.35, roughness: 0.3 });
const tubeGeo = new THREE.CylinderGeometry(PIPE_R, PIPE_R, 1, 32);
const capGeo = new THREE.CylinderGeometry(PIPE_R + 0.3, PIPE_R + 0.3, 0.8, 32);
let pipes = [];

function addPipe(x) {
    const low = rand(2.5, CEIL - GAP - 2.5), high = low + GAP;
    const group = new THREE.Group();
    mesh(tubeGeo, pipeMat, group, 0, low / 2, 0).scale.y = low;
    mesh(tubeGeo, pipeMat, group, 0, (high + 40) / 2, 0).scale.y = 40 - high;
    mesh(capGeo, capMat, group, 0, low - 0.4, 0);
    mesh(capGeo, capMat, group, 0, high + 0.4, 0);
    group.position.x = x;
    scene.add(group);
    pipes.push({ group, low, high, passed: false });
}

// ---------- particles ----------
let particles = [], shake = 0;
const bitGeo = new THREE.TetrahedronGeometry(0.18);
function burst(color, amount) {
    const material = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < amount; i++) {
        const m = mesh(bitGeo, material, scene, bird.position.x, bird.position.y, 0);
        particles.push({ m, v: new THREE.Vector3(rand(-6, 6), rand(-6, 6), rand(-6, 6)), life: rand(0.4, 0.9) });
    }
}

// ---------- sound and backend ----------
const passSound = new Audio("PasstheObstacle.mp4"), hitSound = new Audio("HitbyObstacle.mp4");
let soundEnabled = true;
function playSound(a) {
    if (!soundEnabled) return;
    a.currentTime = 0;
    a.play().catch(e => console.log(e));
}

let score = 0, best = 0;
function showBest(v) { best = Math.max(best, v || 0); $("bestScore").textContent = best; }
function setStatus(text, color) { status.textContent = "● " + text; status.style.color = color; }

async function api(url, options, okText, failText) {
    try {
        const res = await fetch(url, options);
        if (!res.ok) throw new Error(res.status);
        showBest((await res.json()).bestScore);
        setStatus(okText, "#4ade80");
    } catch (e) {
        setStatus(failText, "#facc15");
    }
}

// ---------- game state ----------
let state = "ready", vy = 0, time = 0, last = 0;

function reset() {
    pipes.forEach(p => scene.remove(p.group));
    pipes = [];
    score = 0; vy = 0;
    $("score").textContent = 0;
    bird.position.set(0, 10, 0);
    bird.rotation.z = 0;
    for (let i = 0; i < 4; i++) addPipe(16 + i * SPACING);
}

function showPanel(title, html, button) {
    $("overlayTitle").textContent = title;
    $("overlayText").innerHTML = html;
    $("startBtn").textContent = button;
    overlay.classList.remove("hidden");
}

function start() {
    if (state === "playing") return;
    const resuming = state === "paused";
    if (state === "gameover") reset();
    state = "playing";
    if (!resuming) vy = FLAP;
    overlay.classList.add("hidden");
    $("pauseBtn").textContent = "⏸ Pause";
}

function flap() {
    if (state === "ready") start();
    if (state !== "playing") return; // after a crash, use Play Again or R
    vy = FLAP;
    burst(0xfde047, 4);
}

function togglePause() {
    if (state === "paused") return start();
    if (state !== "playing") return;
    state = "paused";
    $("pauseBtn").textContent = "▶ Resume";
    showPanel("PAUSED", "Take a break! Press Resume when you are ready.", "RESUME");
}

function endGame() {
    state = "gameover";
    shake = 0.8;
    playSound(hitSound);
    burst(0xfb7185, 30);
    showBest(score);
    showPanel("GAME OVER!", `Your score: <b>${score}</b><br>Best score: <b>${best}</b>`, "PLAY AGAIN");
    api("/api/flappy/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ score })
    }, "Score saved to Java backend", "Score could not be saved");
}

// ---------- update ----------
function update(dt) {
    if (state === "paused") return;
    time += dt;
    wings.forEach(w => w.pivot.rotation.x = w.side * Math.sin(time * 14) * 0.6);

    particles = particles.filter(p => {
        p.life -= dt;
        p.m.position.addScaledVector(p.v, dt);
        p.m.rotation.x += dt * 8;
        if (p.life <= 0) scene.remove(p.m);
        return p.life > 0;
    });

    if (state === "gameover") return;

    const speed = 8.5 + Math.min(score, 30) * 0.12;
    scenery.forEach(s => {
        s.obj.position.x -= speed * s.speed * dt;
        if (s.obj.position.x < -s.span / 2) s.obj.position.x += s.span;
    });

    if (state === "ready") {
        bird.position.y = 10 + Math.sin(time * 3) * 0.4;
        return;
    }

    vy -= GRAVITY * dt;
    const y = bird.position.y += vy * dt;
    bird.rotation.z = THREE.MathUtils.clamp(vy / 25, -0.9, 0.45);

    for (const p of pipes) {
        const x = p.group.position.x -= speed * dt;
        if (!p.passed && x + PIPE_R < -R) {
            p.passed = true;
            $("score").textContent = ++score;
            playSound(passSound);
            burst(0x4ade80, 12);
        }
        // forgiving circle-vs-pipe collision
        if (Math.abs(x) < PIPE_R + R * 0.75 && (y - R * 0.75 < p.low || y + R * 0.75 > p.high)) {
            return endGame();
        }
    }

    if (pipes[0].group.position.x < -30) {
        scene.remove(pipes.shift().group);
        addPipe(pipes[pipes.length - 1].group.position.x + SPACING);
    }

    if (y - R <= GROUND || y + R >= CEIL) endGame();
}

// ---------- camera and loop ----------
function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
}

function loop(t) {
    const dt = Math.min((t - last) / 1000, 0.033);
    last = t;
    update(dt);
    fx(dt);

    // pull back on narrow (phone) screens, follow the bird a little
    const d = Math.max(1, 1.3 / camera.aspect);
    const lift = (bird.position.y - 10) * 0.3;
    shake = Math.max(0, shake - dt * 2);
    camera.position.set(-9 * d + rand(-shake, shake), 12 + lift + rand(-shake, shake), 21 * d);
    camera.lookAt(5, 9.5 + lift, 0);

    renderer.render(scene, camera);
    requestAnimationFrame(loop);
}

// ---------- controls ----------
$("startBtn").onclick = e => { e.currentTarget.blur(); start(); };
$("pauseBtn").onclick = e => { e.currentTarget.blur(); togglePause(); };
$("soundBtn").onclick = e => {
    soundEnabled = !soundEnabled;
    e.currentTarget.textContent = soundEnabled ? "🔊 Sound" : "🔇 Muted";
    e.currentTarget.blur();
};
$("fullscreenBtn").onclick = e => {
    e.currentTarget.blur();
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
};
document.addEventListener("fullscreenchange", () => {
    $("fullscreenBtn").textContent = document.fullscreenElement ? "⛶ Exit Fullscreen" : "⛶ Fullscreen";
});
document.addEventListener("keydown", e => {
    if (e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        if (!e.repeat) flap();
    }
    if (e.code === "KeyP") togglePause();
    if (e.code === "KeyR" && state === "gameover") start();
});
canvas.addEventListener("pointerdown", flap);
addEventListener("resize", resize);

resize();
reset();
api("/api/flappy/best", undefined, "Java backend connected", "Backend offline - game still playable");
requestAnimationFrame(loop);

// ================= WEATHER AND EFFECTS =================
// sky (4 stops), fog, sunlight, ambient, ground, cloud, sun/moon, rain, snow, stars, rainbow
const WEATHER = [
    ["☀️ Sunny day", "#1e6fd9 #4aa8f0 #9ad8ff #e8f7ff", 0xbfe6ff, 1.1, .8, 0x4d9e38, 0xffffff, 0xfff2b0, 0,0,0,0],
    ["🌇 Sunset", "#0b1450 #5b3f9e #ff8a65 #ffd180", 0xd9849a, .9, .7, 0x6f8f35, 0xffc1a0, 0xffa050, 0,0,0,0],
    ["⛈️ Thunderstorm", "#0c1018 #202a3a #3b4757 #606b78", 0x465160, .3, .5, 0x2f5a35, 0x4a5262, 0x55606e, 1,0,0,0],
    ["🌈 After the rain", "#2b7de0 #6fc0f5 #bfe9ff #fff3d6", 0xcceaff, 1, .8, 0x44a83e, 0xffffff, 0xfff2b0, 0,0,0,1],
    ["🌙 Starry night", "#01020a #07103a #142a66 #2c4a8a", 0x14224d, .35, .45, 0x1f4a3a, 0x39467a, 0xdfe8ff, 0,0,1,0],
    ["❄️ Snowfall", "#5d7390 #8ea4bf #c3d3e4 #eef4fa", 0xd5e2ee, .7, .85, 0xe8f1f8, 0xf4f8ff, 0xf0f4ff, 0,1,0,0]
];
const WEATHER_SECONDS = 15;

const dot = document.createElement("canvas");
dot.width = dot.height = 64;
const dc = dot.getContext("2d"), halo = dc.createRadialGradient(32, 32, 0, 32, 32, 32);
halo.addColorStop(0, "#fff");
halo.addColorStop(.3, "rgba(255,255,255,.7)");
halo.addColorStop(1, "rgba(255,255,255,0)");
dc.fillStyle = halo;
dc.fillRect(0, 0, 64, 64);
const dotTex = new THREE.CanvasTexture(dot);

function points(n, size, color, x, y, z, glow) {
    const pos = [];
    for (let i = 0; i < n; i++) pos.push(rand(...x), rand(...y), rand(...z));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({
        color, size, map: dotTex, transparent: true, depthWrite: false,
        fog: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending
    }));
    p.frustumCulled = false;
    scene.add(p);
    return p;
}
const snow = points(1500, .35, 0xffffff, [-30, 45], [0, 30], [-30, 14]);
const stars = points(700, 1.2, 0xffffff, [-120, 140], [8, 80], [-120, -100], true);
const flies = points(70, .5, 0xd8ff6a, [-20, 35], [.5, 6], [-15, 6], true);
const trail = points(30, 1.1, 0xffc83d, [0, 0], [-99, -99], [0, 0], true);
points(260, .5, 0xff9ecb, [-30, 45], [.2, .5], [-6.5, 12]); // flowers

const rainPos = [];
for (let i = 0; i < 900; i++) {
    const x = rand(-30, 45), y = rand(0, 30), z = rand(-30, 14);
    rainPos.push(x, y, z, x + .25, y + 1.2, z);
}
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute("position", new THREE.Float32BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo,
    new THREE.LineBasicMaterial({ color: 0xaecbff, transparent: true }));
rain.frustumCulled = false;
scene.add(rain);

const rainbow = new THREE.Group();
[0xff4d4d, 0xff9f43, 0xffe14d, 0x4dd66a, 0x4db8ff, 0x8b6dff].forEach((color, i) =>
    rainbow.add(new THREE.Mesh(new THREE.TorusGeometry(40 - i * 1.1, .55, 8, 80, Math.PI),
        new THREE.MeshBasicMaterial({ color, transparent: true, fog: false }))));
rainbow.position.set(15, -6, -90);
scene.add(rainbow);

const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xffd34d,
    transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending }));
glow.scale.set(4, 4, 1);
glow.position.z = -.5;
bird.add(glow);

const orb = scene.children.find(o => o.geometry?.parameters?.radius === 7);
const hemi = scene.children.find(o => o.isHemisphereLight);

const badge = document.createElement("div");
badge.style.cssText = "position:fixed;top:175px;left:50%;transform:translateX(-50%);z-index:4;" +
    "padding:7px 18px;border-radius:20px;background:rgba(0,0,0,.4);color:#fff;font-weight:bold;pointer-events:none;white-space:nowrap";
document.body.appendChild(badge);

const skyNow = WEATHER[0][1].split(" ").map(c => new THREE.Color(c));
const amount = [0, 0, 0, 0]; // rain, snow, stars, rainbow
let weather = 0, weatherClock = 0, flash = 0;

function nextWeather() { weather = (weather + 1) % WEATHER.length; weatherClock = 0; }
document.addEventListener("keydown", e => { if (e.code === "KeyW") nextWeather(); });

function fall(obj, speed, drift, dt, stride) {
    const a = obj.geometry.attributes.position;
    for (let i = 0; i < a.count; i += stride) {
        let x = a.getX(i) - drift * dt, y = a.getY(i) - speed * dt;
        if (y < 0) y += 30;
        if (x < -30) x += 75;
        for (let j = 0; j < stride; j++) a.setXYZ(i + j, x + j * .25, y + j * 1.2, a.getZ(i + j));
    }
    a.needsUpdate = true;
}

function fx(dt) {
    if (state === "paused") return;
    if ((weatherClock += dt) > WEATHER_SECONDS) nextWeather();
    const [name, colors, fog, light, ambient, ground, cloud, orbColor, ...want] = WEATHER[weather];
    const k = Math.min(1, dt * .9), target = new THREE.Color();
    badge.textContent = name;

    // smooth blend into the new weather
    colors.split(" ").forEach((c, i) => {
        skyNow[i].lerp(target.set(c), k);
    });
    const gr = g.createLinearGradient(0, 0, 0, 256);
    [0, .45, .7, 1].forEach((stop, i) => gr.addColorStop(stop, skyNow[i].getStyle()));
    g.fillStyle = gr;
    g.fillRect(0, 0, 2, 256);
    scene.background.needsUpdate = true;
    scene.fog.color.lerp(target.set(fog), k);
    floor.material.color.lerp(target.set(ground), k);
    stripeMat.color.copy(floor.material.color).offsetHSL(0, 0, .06);
    cloudMat.color.lerp(target.set(cloud), k);
    cloudMat.emissive.copy(cloudMat.color).multiplyScalar(.3);
    orb.material.color.lerp(target.set(orbColor), k);
    amount.forEach((v, i) => amount[i] += (want[i] - v) * k);

    // lightning
    flash = Math.max(0, flash - dt * 4);
    if (weather === 2 && Math.random() < dt * .35) flash = 1;
    sun.intensity += (light - sun.intensity) * k;
    hemi.intensity = ambient + flash * 2;

    [rain, snow, stars].forEach((o, i) => {
        o.material.opacity = amount[i];
        o.visible = amount[i] > .02;
    });
    flies.visible = amount[2] > .5;
    flies.position.y = Math.sin(time * 2) * .5;
    rainbow.visible = amount[3] > .02;
    rainbow.children.forEach(m => m.material.opacity = amount[3] * .6);
    if (rain.visible) fall(rain, 35, 6, dt, 2);
    if (snow.visible) fall(snow, 3, 4, dt, 1);
    stars.material.size = 1.2 + Math.sin(time * 4) * .2;

    // glowing trail behind the bird
    const t = trail.geometry.attributes.position;
    for (let i = t.count - 1; i > 0; i--) t.setXYZ(i, t.getX(i - 1) - 9 * dt, t.getY(i - 1), -.6);
    t.setXYZ(0, -.8, bird.position.y, -.6);
    t.needsUpdate = true;
    trail.visible = state === "playing";
}
