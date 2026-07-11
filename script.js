/* ============================================================
   Fruit Slice — Game Fruit Ninja Sederhana
   HTML5 Canvas + JavaScript murni (tanpa framework)
   ============================================================ */

// ---------- Ambil elemen dari DOM ----------
const canvas      = document.getElementById('game');
const ctx         = canvas.getContext('2d');
const scoreEl     = document.getElementById('score');
const livesEl     = document.getElementById('lives');
const overlayEl   = document.getElementById('overlay');
const overlayTitle= document.getElementById('overlayTitle');
const overlayText = document.getElementById('overlayText');
const restartBtn  = document.getElementById('restartBtn');

// ---------- Konstanta game ----------
const GRAVITY     = 0.18;          // percepatan gravitasi (menarik buah ke bawah)
const MAX_LIVES   = 3;             // jumlah nyawa
const FRUIT_COLORS = [             // palet warna buah
  '#ef4444', // merah
  '#84cc16', // lime
  '#f97316', // oranye
  '#a855f7', // ungu
  '#eab308', // kuning
  '#06b6d4', // cyan
  '#ec4899'  // pink
];

// ---------- Variabel state ----------
let width, height, dpr;            // ukuran layar & pixel ratio
let fruits = [];                   // daftar buah aktif
let particles = [];                // daftar partikel percikan
let bladePoints = [];              // jejak posisi mouse (untuk garis pisau)
let score = 0;
let lives = MAX_LIVES;
let state = 'ready';               // 'ready' | 'playing' | 'over'
let spawnTimer = 0;                // hitung mundur menuju spawn buah berikutnya
let pointerDown = false;           // apakah mouse/jari sedang ditekan

// ============================================================
//  Ukuran canvas (menyesuaikan layar + tajam di layar retina)
// ============================================================
function resizeCanvas() {
  dpr = window.devicePixelRatio || 1;
  // Fallback rantai supaya tidak pernah 0 (mis. saat layout belum siap)
  width = window.innerWidth || document.documentElement.clientWidth || 800;
  height = window.innerHeight || document.documentElement.clientHeight || 600;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // skala agar koordinat pakai piksel CSS
}
window.addEventListener('resize', resizeCanvas);
window.addEventListener('load', resizeCanvas); // ukur ulang setelah layout siap
resizeCanvas();

// ============================================================
//  Membuat buah baru dari bawah layar
// ============================================================
function spawnFruit() {
  const radius = 26 + Math.random() * 16;        // ukuran acak
  const x = radius + Math.random() * (width - radius * 2);
  const color = FRUIT_COLORS[Math.floor(Math.random() * FRUIT_COLORS.length)];

  // Kecepatan vertikal ke atas (negatif) — makin tinggi buah makin naik.
  // Disesuaikan dengan tinggi layar agar buah selalu terlihat.
  const vy = -(Math.sqrt(2 * GRAVITY * height * (0.55 + Math.random() * 0.25)));
  const vx = (Math.random() - 0.5) * 5;          // sedikit melayang ke samping

  fruits.push({
    x, y: height + radius,   // mulai tepat di bawah layar
    vx, vy,
    radius, color,
    sliced: false
  });
}

// ============================================================
//  Efek percikan: partikel kecil yang menyembur saat buah diiris
// ============================================================
function spawnSplash(x, y, color) {
  const count = 10 + Math.floor(Math.random() * 4);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 2 + Math.random() * 4;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 3 + Math.random() * 3,
      color,
      life: 1               // 1 = penuh, berkurang menuju 0 lalu hilang
    });
  }
}

// ============================================================
//  Update posisi buah, deteksi buah yang lolos (mengurangi nyawa)
// ============================================================
function updateFruits() {
  for (let i = fruits.length - 1; i >= 0; i--) {
    const f = fruits[i];
    f.vy += GRAVITY;   // gravitasi menarik ke bawah
    f.x += f.vx;
    f.y += f.vy;

    // Buah jatuh melewati bawah layar tanpa diiris -> lolos
    if (f.y - f.radius > height) {
      fruits.splice(i, 1);
      if (!f.sliced) loseLife();
    }
  }
}

// ============================================================
//  Update partikel percikan
// ============================================================
function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.vy += GRAVITY * 0.5;
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.03;        // memudar perlahan
    if (p.life <= 0) particles.splice(i, 1);
  }
}

// ============================================================
//  Deteksi irisan: apakah gerakan mouse melintasi sebuah buah
//  (cek jarak titik buah ke ruas garis antara 2 titik mouse terakhir)
// ============================================================
function checkSlice() {
  if (bladePoints.length < 2) return;
  const a = bladePoints[bladePoints.length - 2];
  const b = bladePoints[bladePoints.length - 1];

  for (let i = fruits.length - 1; i >= 0; i--) {
    const f = fruits[i];
    if (f.sliced) continue;
    if (distToSegment(f.x, f.y, a.x, a.y, b.x, b.y) < f.radius) {
      // Kena! Buah diiris.
      f.sliced = true;
      fruits.splice(i, 1);
      score++;
      scoreEl.textContent = score;
      spawnSplash(f.x, f.y, f.color);
    }
  }
}

// Jarak titik (px,py) ke ruas garis (x1,y1)-(x2,y2)
function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq ? ((px - x1) * dx + (py - y1) * dy) / lenSq : 0;
  t = Math.max(0, Math.min(1, t));            // batasi di dalam ruas
  const cx = x1 + t * dx, cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

// ============================================================
//  Kehilangan nyawa & Game Over
// ============================================================
function loseLife() {
  lives--;
  renderLives();
  if (lives <= 0) gameOver();
}

function renderLives() {
  // Tandai lingkaran nyawa yang sudah hilang
  const dots = livesEl.querySelectorAll('.life');
  dots.forEach((dot, idx) => {
    dot.classList.toggle('lost', idx >= lives);
  });
}

function gameOver() {
  state = 'over';
  overlayTitle.textContent = 'Game Over';
  overlayText.textContent = 'Skor akhir kamu: ' + score;
  restartBtn.textContent = 'Main Lagi';
  overlayEl.classList.remove('hidden');
}

// ============================================================
//  Mulai / restart game
// ============================================================
function startGame() {
  fruits = [];
  particles = [];
  bladePoints = [];
  score = 0;
  lives = MAX_LIVES;
  spawnTimer = 0;
  state = 'playing';
  scoreEl.textContent = '0';
  renderLives();
  overlayEl.classList.add('hidden');
}
restartBtn.addEventListener('click', startGame);

// ============================================================
//  Menggambar semua elemen ke canvas
// ============================================================
function draw() {
  ctx.clearRect(0, 0, width, height);

  // --- Buah (lingkaran warna + sedikit highlight) ---
  for (const f of fruits) {
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
    ctx.fillStyle = f.color;
    ctx.fill();

    // highlight kilau di kiri-atas agar terlihat seperti bola
    ctx.beginPath();
    ctx.arc(f.x - f.radius * 0.3, f.y - f.radius * 0.3, f.radius * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fill();
  }

  // --- Partikel percikan ---
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // --- Garis pisau (jejak mouse) ---
  if (bladePoints.length > 1) {
    ctx.beginPath();
    ctx.moveTo(bladePoints[0].x, bladePoints[0].y);
    for (let i = 1; i < bladePoints.length; i++) {
      ctx.lineTo(bladePoints[i].x, bladePoints[i].y);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(255, 255, 255, 0.9)';
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}

// ============================================================
//  Loop utama game (requestAnimationFrame untuk animasi halus)
// ============================================================
function loop() {
  // Self-heal: jika canvas sempat ter-set 0 (layout belum siap), ukur ulang.
  if ((!width || !height) && (window.innerWidth || document.documentElement.clientWidth)) {
    resizeCanvas();
  }

  if (state === 'playing') {
    // Spawn buah secara berkala; interval sedikit mengecil seiring skor naik
    spawnTimer--;
    if (spawnTimer <= 0) {
      spawnFruit();
      const base = Math.max(28, 70 - score);      // makin tinggi skor makin cepat
      spawnTimer = base + Math.random() * 40;     // ~0.5–1.8 detik pada 60fps
    }

    updateFruits();
    updateParticles();
    checkSlice();
  } else {
    // Saat tidak bermain, partikel tetap dianimasikan agar mulus
    updateParticles();
  }

  // Perpendek jejak pisau tiap frame supaya memudar
  if (bladePoints.length > 0 && !pointerDown) bladePoints.shift();
  if (bladePoints.length > 12) bladePoints.shift();

  draw();
  requestAnimationFrame(loop);
}

// ============================================================
//  Input mouse & sentuh (menggeser = mengiris)
// ============================================================
function pointerPos(e) {
  const rect = canvas.getBoundingClientRect();
  const src = e.touches ? e.touches[0] : e;
  return { x: src.clientX - rect.left, y: src.clientY - rect.top };
}

function onDown(e) {
  pointerDown = true;
  bladePoints = [pointerPos(e)];
}
function onMove(e) {
  if (!pointerDown) return;
  bladePoints.push(pointerPos(e));
  if (bladePoints.length > 12) bladePoints.shift();
}
function onUp() {
  pointerDown = false;
}

// Mouse
canvas.addEventListener('mousedown', onDown);
window.addEventListener('mousemove', onMove);
window.addEventListener('mouseup', onUp);
// Sentuh (mobile)
canvas.addEventListener('touchstart', (e) => { e.preventDefault(); onDown(e); }, { passive: false });
canvas.addEventListener('touchmove',  (e) => { e.preventDefault(); onMove(e); }, { passive: false });
canvas.addEventListener('touchend', onUp);

// ============================================================
//  Jalankan loop (menu awal tampil dulu; game mulai saat klik tombol)
// ============================================================
requestAnimationFrame(loop);
