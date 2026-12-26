(function () {
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width;   // 720
    const H = canvas.height;  // 1280

    // UI Elements
    const speedSlider = document.getElementById('speedSlider');
    const speedValue = document.getElementById('speedValue');
    const resetBtn = document.getElementById('resetBtn');
    const recordBtn = document.getElementById('recordBtn');
    const recordBtnLabel = document.getElementById('recordBtnLabel');
    const recBadge = document.getElementById('recBadge');
    const recTimerText = document.getElementById('recTimerText');
    const toastMsg = document.getElementById('toastMsg');
    const bgUpload = document.getElementById('bgUpload');
    const bgFileName = document.getElementById('bgFileName');
    const restoreDefaultBtn = document.getElementById('restoreDefaultBtn');
    const addObjBtn = document.getElementById('addObjBtn');
    const objCountLabel = document.getElementById('objCountLabel');
    const objectSlotsContainer = document.getElementById('objectSlotsContainer');
    const modeSelector = document.getElementById('modeSelector');
    const modeBadge = document.getElementById('modeBadge');
    const outlineToggleBtn = document.getElementById('outlineToggleBtn');
    const soundToggleBtn = document.getElementById('soundToggleBtn');

    let customBgImg = null;
    let soundEnabled = true;
    let audioCtx = null;

    // ---------- RECORDING STATE (module scope, shared by all handlers) ----------
    let mediaRecorder = null;
    let recordedChunks = [];
    let recordInterval = null;
    let recordCountdown = 15;
    let isRecording = false;

    const MODE_NAMES = {
        split: 'Split Match',
        outline: 'Outline Fill',
        scale: 'Zoom Fit',
        rotate: 'Spin Lock',
        slide: 'Side Snap',
        hsplit: 'Top-Bottom',
        orbit: 'Orbit Lock',
        mirror: 'Mirror Flip',
        diagonal: 'Diagonal',
        skew: 'Jelly Skew',
        fade: 'Ghost Sync',
        stretch: 'Squash',
        pendulum: 'Pendulum',
        wave: 'Wave Drift',
        quad: '4-Way Split',
        vslice: '3-Slice V',
        hslice: '3-Row H',
        spiral: 'Spiral In',
        bounce: 'Drop Bounce',
        blur: 'Focus Blur',
        zigzag: 'Zig-Zag',
        random: 'Random Mix'
    };

    const ALL_MODES = Object.keys(MODE_NAMES).filter(m => m !== 'random');

    function assignRandomModes() {
        const pool = [...ALL_MODES].sort(() => Math.random() - 0.5);
        gameObjects.forEach((obj, i) => {
            obj.assignedMode = pool[i % pool.length];
        });
    }

    // ---------- WEB AUDIO SFX ----------
    function playSFX(type) {
        if (!soundEnabled) return;
        try {
            if (!audioCtx) {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
            if (audioCtx.state === 'suspended') audioCtx.resume();
            const now = audioCtx.currentTime;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);

            if (type === 'start') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(420, now);
                osc.frequency.exponentialRampToValueAtTime(680, now + 0.08);
                gain.gain.setValueAtTime(0.15, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
            } else if (type === 'perfect') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(523.25, now);
                osc.frequency.setValueAtTime(659.25, now + 0.07);
                osc.frequency.setValueAtTime(783.99, now + 0.14);
                osc.frequency.setValueAtTime(1046.5, now + 0.21);
                gain.gain.setValueAtTime(0.25, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
                osc.start(now);
                osc.stop(now + 0.45);
            } else if (type === 'good') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(440, now);
                osc.frequency.setValueAtTime(587.33, now + 0.08);
                gain.gain.setValueAtTime(0.2, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
                osc.start(now);
                osc.stop(now + 0.25);
            } else if (type === 'miss') {
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(180, now);
                osc.frequency.linearRampToValueAtTime(110, now + 0.22);
                gain.gain.setValueAtTime(0.15, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
                osc.start(now);
                osc.stop(now + 0.25);
            }
        } catch (e) { }
    }

    function showToast(msg, type = 'info') {
        toastMsg.textContent = msg;
        toastMsg.className = 'rounded-xl px-4 py-2.5 text-sm font-semibold text-center transition-all ';
        if (type === 'success') {
            toastMsg.className += 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        } else if (type === 'error') {
            toastMsg.className += 'bg-red-500/20 text-red-300 border border-red-500/40';
        } else {
            toastMsg.className += 'bg-sky-500/20 text-sky-300 border border-sky-500/40';
        }
        toastMsg.classList.remove('hidden');
        clearTimeout(toastMsg._timer);
        toastMsg._timer = setTimeout(() => toastMsg.classList.add('hidden'), 2600);
    }

    // ---------- BUILT-IN VECTOR/CANVAS SPRITES ----------
    function createDuckSprite() {
        const c = document.createElement('canvas');
        c.width = 400; c.height = 400;
        const g = c.getContext('2d');
        g.translate(200, 215);
        g.fillStyle = '#ea580c';
        g.beginPath(); g.roundRect(-45, 95, 16, 48, 8); g.roundRect(22, 95, 16, 48, 8); g.fill();
        g.fillStyle = '#f97316';
        g.beginPath(); g.ellipse(-37, 145, 24, 10, 0, 0, Math.PI * 2); g.ellipse(30, 145, 24, 10, 0, 0, Math.PI * 2); g.fill();
        const bodyGrad = g.createLinearGradient(-150, -60, 140, 140);
        bodyGrad.addColorStop(0, '#fef08a'); bodyGrad.addColorStop(0.6, '#facc15'); bodyGrad.addColorStop(1, '#eab308');
        g.fillStyle = bodyGrad; g.strokeStyle = '#ca8a04'; g.lineWidth = 6;
        g.beginPath(); g.ellipse(0, 35, 130, 88, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(-110, 15); g.quadraticCurveTo(-170, -35, -145, -75); g.quadraticCurveTo(-95, -45, -80, -10); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#fde047'; g.beginPath(); g.ellipse(-10, 38, 72, 48, -0.15, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#facc15'; g.beginPath(); g.arc(72, -62, 66, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#f97316'; g.strokeStyle = '#c2410c'; g.lineWidth = 5;
        g.beginPath(); g.moveTo(126, -72); g.quadraticCurveTo(185, -62, 180, -40); g.quadraticCurveTo(165, -24, 122, -36); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#0f172a'; g.beginPath(); g.arc(92, -76, 13, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(96, -80, 4.5, 0, Math.PI * 2); g.fill();
        return c;
    }

    function createCowSprite() {
        const c = document.createElement('canvas');
        c.width = 400; c.height = 400;
        const g = c.getContext('2d');
        g.translate(200, 210);
        g.fillStyle = '#b45309'; g.strokeStyle = '#78350f'; g.lineWidth = 5;
        [[-80, 80], [-40, 80], [35, 80], [75, 80]].forEach(([lx, ly]) => {
            g.beginPath(); g.roundRect(lx, ly, 24, 65, 8); g.fill(); g.stroke();
        });
        g.fillStyle = '#f8fafc'; g.strokeStyle = '#334155'; g.lineWidth = 6;
        g.beginPath(); g.roundRect(-125, -45, 240, 145, 55); g.fill(); g.stroke();
        g.fillStyle = '#1e293b';
        g.beginPath(); g.ellipse(-45, 5, 38, 28, 0.3, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(35, 45, 30, 22, -0.4, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#f8fafc'; g.beginPath(); g.roundRect(45, -105, 118, 110, 42); g.fill(); g.stroke();
        g.fillStyle = '#cbd5e1';
        g.beginPath(); g.moveTo(65, -102); g.quadraticCurveTo(50, -142, 75, -135); g.quadraticCurveTo(85, -118, 85, -102); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(135, -102); g.quadraticCurveTo(152, -142, 128, -135); g.quadraticCurveTo(118, -118, 118, -102); g.fill(); g.stroke();
        g.fillStyle = '#fda4af'; g.strokeStyle = '#e11d48'; g.lineWidth = 4;
        g.beginPath(); g.ellipse(104, -22, 54, 34, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#be123c';
        g.beginPath(); g.ellipse(84, -24, 7, 10, -0.2, 0, Math.PI * 2); g.ellipse(124, -24, 7, 10, 0.2, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#0f172a';
        g.beginPath(); g.arc(78, -68, 10, 0, Math.PI * 2); g.arc(130, -68, 10, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(81, -71, 3.5, 0, Math.PI * 2); g.arc(133, -71, 3.5, 0, Math.PI * 2); g.fill();
        return c;
    }

    function createRocketSprite() {
        const c = document.createElement('canvas');
        c.width = 400; c.height = 400;
        const g = c.getContext('2d');
        g.translate(200, 200);
        g.fillStyle = '#f97316';
        g.beginPath(); g.moveTo(-25, 110); g.lineTo(0, 175); g.lineTo(25, 110); g.closePath(); g.fill();
        g.fillStyle = '#facc15';
        g.beginPath(); g.moveTo(-14, 110); g.lineTo(0, 148); g.lineTo(14, 110); g.closePath(); g.fill();
        g.fillStyle = '#ef4444'; g.strokeStyle = '#991b1b'; g.lineWidth = 5;
        g.beginPath(); g.moveTo(-55, 45); g.lineTo(-105, 120); g.lineTo(-45, 105); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(55, 45); g.lineTo(105, 120); g.lineTo(45, 105); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#f8fafc'; g.strokeStyle = '#334155'; g.lineWidth = 6;
        g.beginPath(); g.ellipse(0, 0, 58, 130, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#ef4444';
        g.beginPath(); g.arc(0, -55, 52, Math.PI, 0); g.closePath(); g.fill();
        g.fillStyle = '#38bdf8'; g.strokeStyle = '#0284c7'; g.lineWidth = 6;
        g.beginPath(); g.arc(0, -5, 28, 0, Math.PI * 2); g.fill(); g.stroke();
        return c;
    }

    function createGemSprite() {
        const c = document.createElement('canvas');
        c.width = 400; c.height = 400;
        const g = c.getContext('2d');
        g.translate(200, 200);
        g.fillStyle = '#06b6d4'; g.strokeStyle = '#0e7490'; g.lineWidth = 6;
        g.beginPath();
        g.moveTo(-90, -55); g.lineTo(90, -55); g.lineTo(140, 10); g.lineTo(0, 145); g.lineTo(-140, 10); g.closePath();
        g.fill(); g.stroke();
        g.fillStyle = '#67e8f9';
        g.beginPath(); g.moveTo(-50, -55); g.lineTo(50, -55); g.lineTo(0, 145); g.closePath(); g.fill();
        g.fillStyle = '#cffafe';
        g.beginPath(); g.moveTo(-90, -55); g.lineTo(-50, -55); g.lineTo(-60, 10); g.lineTo(-140, 10); g.closePath(); g.fill();
        return c;
    }

    function createCrownSprite() {
        const c = document.createElement('canvas');
        c.width = 400; c.height = 400;
        const g = c.getContext('2d');
        g.translate(200, 210);
        g.fillStyle = '#facc15'; g.strokeStyle = '#b45309'; g.lineWidth = 6;
        g.beginPath();
        g.moveTo(-130, 80); g.lineTo(-145, -70); g.lineTo(-65, -10); g.lineTo(0, -105);
        g.lineTo(65, -10); g.lineTo(145, -70); g.lineTo(130, 80); g.closePath();
        g.fill(); g.stroke();
        g.fillStyle = '#ef4444';
        g.beginPath(); g.arc(0, 25, 18, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#38bdf8';
        g.beginPath(); g.arc(-75, 35, 14, 0, Math.PI * 2); g.arc(75, 35, 14, 0, Math.PI * 2); g.fill();
        return c;
    }

    function createStarSprite() {
        const c = document.createElement('canvas');
        c.width = 400; c.height = 400;
        const g = c.getContext('2d');
        g.translate(200, 205);
        g.fillStyle = '#fbbf24'; g.strokeStyle = '#d97706'; g.lineWidth = 6;
        g.beginPath();
        for (let i = 0; i < 10; i++) {
            const r = i % 2 === 0 ? 145 : 62;
            const a = (Math.PI / 5) * i - Math.PI / 2;
            if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#0f172a';
        g.beginPath(); g.arc(-28, -10, 11, 0, Math.PI * 2); g.arc(28, -10, 11, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#0f172a'; g.lineWidth = 6;
        g.beginPath(); g.arc(0, 12, 22, 0.2, Math.PI - 0.2); g.stroke();
        return c;
    }

    const DEFAULT_PRESETS = [
        { name: 'Default Duck', fn: createDuckSprite },
        { name: 'Default Cow', fn: createCowSprite },
        { name: 'Default Rocket', fn: createRocketSprite },
        { name: 'Default Gem', fn: createGemSprite },
        { name: 'Default Crown', fn: createCrownSprite },
        { name: 'Default Star', fn: createStarSprite }
    ];

    function createRedSilhouette(img, color = 'rgba(239, 68, 68, 0.55)') {
        const c = document.createElement('canvas');
        c.width = img.width || 400;
        c.height = img.height || 400;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0, c.width, c.height);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = color;
        g.fillRect(0, 0, c.width, c.height);
        return c;
    }

    function createBorderOutline(img, color = '#ef4444', thickness = 6) {
        const w = img.width || 400;
        const h = img.height || 400;
        const solid = createRedSilhouette(img, color);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const g = c.getContext('2d');

        // Draw solid silhouette at radial offsets to form outer border
        const steps = 12;
        for (let i = 0; i < steps; i++) {
            const a = (Math.PI * 2 * i) / steps;
            g.drawImage(solid, Math.cos(a) * thickness, Math.sin(a) * thickness, w, h);
        }
        // Cut out the interior so only the crisp border remains
        g.globalCompositeOperation = 'destination-out';
        g.drawImage(solid, 0, 0, w, h);
        g.globalCompositeOperation = 'source-over';
        return c;
    }

    // ---------- DYNAMIC OBJECTS LIST (1..6) ----------
    let gameObjects = [];

    function makeSlotObject(presetIndex, customImg = null, customName = null) {
        const preset = DEFAULT_PRESETS[presetIndex % DEFAULT_PRESETS.length];
        const img = customImg || preset.fn();
        return {
            id: Math.random().toString(36).slice(2, 9),
            name: customName || preset.name,
            img: img,
            silhouetteFilled: createRedSilhouette(img),
            silhouetteBorder: createBorderOutline(img)
        };
    }

    function initDefaultObjects() {
        gameObjects = [
            makeSlotObject(0),
            makeSlotObject(1)
        ];
        renderObjectSlotsUI();
    }

    function renderObjectSlotsUI() {
        objCountLabel.textContent = gameObjects.length;
        addObjBtn.disabled = gameObjects.length >= 6;
        addObjBtn.classList.toggle('opacity-40', gameObjects.length >= 6);
        objectSlotsContainer.innerHTML = '';

        gameObjects.forEach((obj, idx) => {
            const row = document.createElement('div');
            row.className = 'flex items-center justify-between bg-slate-900/80 border border-slate-700/80 rounded-xl px-3 py-2 gap-2';
            row.innerHTML = `
                <label class="flex items-center gap-2.5 flex-1 cursor-pointer min-w-0">
                    <span class="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xs shrink-0">P${idx + 1}</span>
                    <div class="min-w-0 flex-1">
                        <div class="text-xs font-semibold text-white truncate">Object ${idx + 1}</div>
                        <div class="text-[11px] text-slate-400 truncate">${obj.name}</div>
                    </div>
                    <span class="text-[11px] font-bold bg-slate-700 hover:bg-slate-600 text-slate-200 px-2.5 py-1 rounded-lg shrink-0">PNG</span>
                    <input type="file" accept="image/*" class="hidden obj-file-input" data-idx="${idx}">
                </label>
                ${gameObjects.length > 1 ? `<button data-remove="${idx}" class="remove-obj-btn w-7 h-7 rounded-lg bg-red-500/15 hover:bg-red-500/30 text-red-400 font-bold text-sm flex items-center justify-center shrink-0" title="Remove">&times;</button>` : ''}
            `;
            objectSlotsContainer.appendChild(row);
        });

        objectSlotsContainer.querySelectorAll('.obj-file-input').forEach(input => {
            input.addEventListener('change', (e) => {
                const idx = parseInt(e.target.dataset.idx, 10);
                const file = e.target.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (ev) => {
                    const img = new Image();
                    img.onload = () => {
                        gameObjects[idx].img = img;
                        gameObjects[idx].silhouetteFilled = createRedSilhouette(img);
                        gameObjects[idx].silhouetteBorder = createBorderOutline(img);
                        gameObjects[idx].name = file.name;
                        renderObjectSlotsUI();
                        showToast(`Object ${idx + 1} updated!`, 'success');
                    };
                    img.src = ev.target.result;
                };
                reader.readAsDataURL(file);
            });
        });

        objectSlotsContainer.querySelectorAll('.remove-obj-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.remove, 10);
                if (gameObjects.length <= 1) return;
                gameObjects.splice(idx, 1);
                renderObjectSlotsUI();
                resetRound(false);
            });
        });
    }

    // ---------- LAYOUT ENGINE FOR 1..6 OBJECTS ----------
    function getSlotLayouts(count) {
        if (count === 1) {
            return [{ cx: W / 2, cy: H / 2 + 20, size: 460 }];
        }
        if (count === 2) {
            return [
                { cx: W / 2, cy: 370, size: 390 },
                { cx: W / 2, cy: 920, size: 390 }
            ];
        }
        if (count === 3) {
            return [
                { cx: W / 2, cy: 290, size: 280 },
                { cx: W / 2, cy: 640, size: 280 },
                { cx: W / 2, cy: 990, size: 280 }
            ];
        }
        if (count === 4) {
            return [
                { cx: W * 0.27, cy: 420, size: 270 },
                { cx: W * 0.73, cy: 420, size: 270 },
                { cx: W * 0.27, cy: 870, size: 270 },
                { cx: W * 0.73, cy: 870, size: 270 }
            ];
        }
        const positions = [
            { cx: W * 0.27, cy: 320, size: 240 },
            { cx: W * 0.73, cy: 320, size: 240 },
            { cx: W * 0.27, cy: 660, size: 240 },
            { cx: W * 0.73, cy: 660, size: 240 },
            { cx: W * 0.27, cy: 1000, size: 240 },
            { cx: W * 0.73, cy: 1000, size: 240 }
        ];
        return positions.slice(0, count);
    }

    // ---------- GAME STATE & PARTICLES ----------
    const state = {
        mode: 'split', // split | outline | scale | rotate | slide
        outlineStyle: 'border', // border (default) | filled
        isRunning: false,
        hasResult: false,
        speed: 5,
        phase: -1, // normalized -1 .. +1 (0 is exact match!)
        dir: 1,
        accuracy: 0,
        streak: 0,
        bestAccuracy: 0,
        shakeTime: 0,
        resultText: '',
        resultColor: '#ffffff',
        resultPop: 0,
        lastTime: 0
    };

    const particles = [];

    function spawnConfetti(count, cx, cy) {
        const colors = ['#facc15', '#38bdf8', '#4ade80', '#f472b6', '#fb923c', '#ffffff'];
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const spd = 150 + Math.random() * 520;
            particles.push({
                x: cx,
                y: cy,
                vx: Math.cos(angle) * spd,
                vy: Math.sin(angle) * spd - 120,
                size: 6 + Math.random() * 10,
                color: colors[Math.floor(Math.random() * colors.length)],
                life: 0.7 + Math.random() * 0.6,
                maxLife: 1.3,
                rot: Math.random() * Math.PI * 2,
                vRot: (Math.random() - 0.5) * 10
            });
        }
    }

    // ---------- BACKGROUND ----------
    function drawDefaultBackground() {
        const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
        skyGrad.addColorStop(0, '#0f172a');
        skyGrad.addColorStop(0.55, '#1e3a8a');
        skyGrad.addColorStop(1, '#0284c7');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, W, H);

        const rad = ctx.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H * 0.45, 520);
        rad.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
        rad.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 2;
        for (let y = 0; y < H; y += 80) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        }
        for (let x = 0; x < W; x += 80) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
        }
    }

    function drawBackground() {
        if (customBgImg) {
            const imgRatio = customBgImg.width / customBgImg.height;
            const canvasRatio = W / H;
            let dw, dh, dx, dy;
            if (imgRatio > canvasRatio) {
                dh = H; dw = H * imgRatio; dx = (W - dw) / 2; dy = 0;
            } else {
                dw = W; dh = W / imgRatio; dx = 0; dy = (H - dh) / 2;
            }
            ctx.drawImage(customBgImg, dx, dy, dw, dh);
        } else {
            drawDefaultBackground();
        }
    }

    // ---------- PATTERN RENDERERS ----------
    function drawObjectPattern(obj, layout) {
        const { cx, cy, size } = layout;
        const half = size / 2;
        const p = state.phase;
        const targetOutline = state.outlineStyle === 'border' ? obj.silhouetteBorder : obj.silhouetteFilled;
        const activeMode = state.mode === 'random' ? (obj.assignedMode || 'split') : state.mode;

        if (activeMode === 'split') {
            ctx.save();
            ctx.beginPath();
            ctx.rect(cx - half - 40, cy - half - 40, half + 40, size + 80);
            ctx.clip();
            ctx.drawImage(obj.img, cx - half, cy - half, size, size);
            ctx.restore();

            ctx.save();
            ctx.beginPath();
            ctx.rect(cx, cy - half - 40, half + 40, size + 80);
            ctx.clip();
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            ctx.restore();

            const offsetY = p * (size * 0.58);
            ctx.save();
            ctx.beginPath();
            ctx.rect(cx, cy + offsetY - half - 40, half + 40, size + 80);
            ctx.clip();
            ctx.drawImage(obj.img, cx - half, cy + offsetY - half, size, size);
            ctx.restore();
        }
        else if (activeMode === 'outline') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const offsetY = p * (size * 0.65);
            ctx.drawImage(obj.img, cx - half, cy + offsetY - half, size, size);
        }
        else if (activeMode === 'scale') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const scale = Math.max(0.25, 1 + p * 0.65);
            const sSize = size * scale;
            ctx.drawImage(obj.img, cx - sSize / 2, cy - sSize / 2, sSize, sSize);
        }
        else if (activeMode === 'rotate') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(p * Math.PI);
            ctx.drawImage(obj.img, -half, -half, size, size);
            ctx.restore();
        }
        else if (activeMode === 'slide') {
            ctx.save();
            ctx.beginPath();
            ctx.rect(cx - half - 40, cy - half - 40, half + 40, size + 80);
            ctx.clip();
            ctx.drawImage(obj.img, cx - half, cy - half, size, size);
            ctx.restore();

            ctx.save();
            ctx.beginPath();
            ctx.rect(cx, cy - half - 40, half + 40, size + 80);
            ctx.clip();
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            ctx.restore();

            const offsetX = p * (size * 0.65);
            ctx.save();
            ctx.beginPath();
            ctx.rect(cx + offsetX, cy - half - 40, half + 40, size + 80);
            ctx.clip();
            ctx.drawImage(obj.img, cx + offsetX - half, cy - half, size, size);
            ctx.restore();
        }
        else if (activeMode === 'hsplit') {
            // Top half fixed
            ctx.save();
            ctx.beginPath();
            ctx.rect(cx - half - 40, cy - half - 40, size + 80, half + 40);
            ctx.clip();
            ctx.drawImage(obj.img, cx - half, cy - half, size, size);
            ctx.restore();

            // Bottom half outline
            ctx.save();
            ctx.beginPath();
            ctx.rect(cx - half - 40, cy, size + 80, half + 40);
            ctx.clip();
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            ctx.restore();

            // Bottom half slides horizontally
            const offsetX = p * (size * 0.65);
            ctx.save();
            ctx.beginPath();
            ctx.rect(cx + offsetX - half - 40, cy, size + 80, half + 40);
            ctx.clip();
            ctx.drawImage(obj.img, cx + offsetX - half, cy - half, size, size);
            ctx.restore();
        }
        else if (activeMode === 'orbit') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const angle = p * Math.PI;
            const radius = size * 0.35;
            const ox = Math.sin(angle) * radius;
            const oy = (1 - Math.cos(angle)) * radius * 0.6 * (p >= 0 ? 1 : -1);
            ctx.drawImage(obj.img, cx + ox - half, cy + oy - half, size, size);
        }
        else if (activeMode === 'mirror') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const flipX = Math.cos(p * Math.PI * 0.85);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(flipX, 1);
            ctx.drawImage(obj.img, -half, -half, size, size);
            ctx.restore();
        }
        else if (activeMode === 'diagonal') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const off = p * (size * 0.55);
            ctx.drawImage(obj.img, cx + off - half, cy + off - half, size, size);
        }
        else if (activeMode === 'skew') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.transform(1, 0, p * 0.75, 1, 0, 0);
            ctx.drawImage(obj.img, -half, -half, size, size);
            ctx.restore();
        }
        else if (activeMode === 'fade') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const alpha = Math.max(0.15, 1 - Math.abs(p) * 0.85);
            const offsetY = p * (size * 0.35);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.drawImage(obj.img, cx - half, cy + offsetY - half, size, size);
            ctx.restore();
        }
        else if (activeMode === 'stretch') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const sx = Math.max(0.35, 1 + p * 0.55);
            const sy = Math.max(0.35, 1 - p * 0.45);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(sx, sy);
            ctx.drawImage(obj.img, -half, -half, size, size);
            ctx.restore();
        }
        else if (activeMode === 'pendulum') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const ang = p * 0.85;
            const pivotY = cy - size * 0.9;
            const arm = size * 0.9;
            const px = cx + Math.sin(ang) * arm;
            const py = pivotY + Math.cos(ang) * arm;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(-ang * 0.5);
            ctx.drawImage(obj.img, -half, -half, size, size);
            ctx.restore();
        }
        else if (activeMode === 'wave') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const wx = p * (size * 0.55);
            const wy = Math.sin(p * Math.PI * 2) * (size * 0.28);
            ctx.drawImage(obj.img, cx + wx - half, cy + wy - half, size, size);
        }
        else if (activeMode === 'quad') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const spread = Math.abs(p) * (size * 0.42);
            const quads = [
                { sx: 0, sy: 0, dx: -spread, dy: -spread },
                { sx: half, sy: 0, dx: spread, dy: -spread },
                { sx: 0, sy: half, dx: -spread, dy: spread },
                { sx: half, sy: half, dx: spread, dy: spread }
            ];
            quads.forEach(q => {
                ctx.save();
                ctx.beginPath();
                ctx.rect(cx - half + q.sx + q.dx, cy - half + q.sy + q.dy, half, half);
                ctx.clip();
                ctx.drawImage(obj.img, cx - half + q.dx, cy - half + q.dy, size, size);
                ctx.restore();
            });
        }
        else if (activeMode === 'vslice') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const third = size / 3;
            const offY = p * (size * 0.55);
            [0, 1, 2].forEach(i => {
                const dy = i === 1 ? offY : 0;
                ctx.save();
                ctx.beginPath();
                ctx.rect(cx - half + i * third, cy - half + dy - 40, third, size + 80);
                ctx.clip();
                ctx.drawImage(obj.img, cx - half, cy - half + dy, size, size);
                ctx.restore();
            });
        }
        else if (activeMode === 'hslice') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const third = size / 3;
            const offX = p * (size * 0.55);
            [0, 1, 2].forEach(i => {
                const dx = i === 1 ? offX : 0;
                ctx.save();
                ctx.beginPath();
                ctx.rect(cx - half + dx - 40, cy - half + i * third, size + 80, third);
                ctx.clip();
                ctx.drawImage(obj.img, cx - half + dx, cy - half, size, size);
                ctx.restore();
            });
        }
        else if (activeMode === 'spiral') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const scale = Math.max(0.3, 1 + Math.abs(p) * 0.65);
            const sSize = size * scale;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(p * Math.PI * 1.5);
            ctx.drawImage(obj.img, -sSize / 2, -sSize / 2, sSize, sSize);
            ctx.restore();
        }
        else if (activeMode === 'bounce') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const drop = -(p * p) * (size * 0.75);
            ctx.drawImage(obj.img, cx - half, cy + drop - half, size, size);
        }
        else if (activeMode === 'blur') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const px = Math.abs(p) * 18;
            ctx.save();
            ctx.filter = `blur(${px.toFixed(1)}px)`;
            ctx.drawImage(obj.img, cx - half, cy - half, size, size);
            ctx.restore();
        }
        else if (activeMode === 'zigzag') {
            ctx.drawImage(targetOutline, cx - half, cy - half, size, size);
            const zy = p * (size * 0.55);
            const zx = Math.sin(p * Math.PI * 3) * (size * 0.25);
            ctx.drawImage(obj.img, cx + zx - half, cy + zy - half, size, size);
        }
    }

    // ---------- HUD & OVERLAYS ----------
    function drawHUD() {
        // Main preview kept completely clean without text overlays
    }

    // ---------- MAIN LOOP ----------
    function update(dt) {
        if (state.isRunning) {
            const speedFactor = 0.65 + (state.speed / 10) * 2.4;
            state.phase += state.dir * speedFactor * dt;
            if (state.phase >= 1) {
                state.phase = 1;
                state.dir = -1;
            } else if (state.phase <= -1) {
                state.phase = -1;
                state.dir = 1;
            }
        }

        if (state.hasResult && state.resultPop < 1) {
            state.resultPop = Math.min(1, state.resultPop + dt * 7);
        }

        if (state.shakeTime > 0) {
            state.shakeTime = Math.max(0, state.shakeTime - dt);
        }

        for (let i = particles.length - 1; i >= 0; i--) {
            const pt = particles[i];
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.vy += 680 * dt;
            pt.rot += pt.vRot * dt;
            pt.life -= dt;
            if (pt.life <= 0) particles.splice(i, 1);
        }
    }

    function render() {
        ctx.save();
        if (state.shakeTime > 0) {
            const mag = state.shakeTime * 35;
            ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
        }

        drawBackground();

        const layouts = getSlotLayouts(gameObjects.length);
        gameObjects.forEach((obj, i) => {
            drawObjectPattern(obj, layouts[i]);
        });

        particles.forEach(pt => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
            ctx.translate(pt.x, pt.y);
            ctx.rotate(pt.rot);
            ctx.fillStyle = pt.color;
            ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
            ctx.restore();
        });

        drawHUD();
        ctx.restore();
    }

    function loop(timestamp) {
        if (!state.lastTime) state.lastTime = timestamp;
        const dt = Math.min((timestamp - state.lastTime) / 1000, 0.05);
        state.lastTime = timestamp;

        update(dt);
        render();
        requestAnimationFrame(loop);
    }

    // ---------- INTERACTION ----------
    function resetRound(autoStart = false) {
        state.phase = -1;
        state.dir = 1;
        state.hasResult = false;
        state.resultText = '';
        state.resultPop = 0;
        state.isRunning = autoStart;
        if (state.mode === 'random') assignRandomModes();
    }

    function handleCanvasTap() {
        if (state.hasResult) {
            resetRound(true);
            playSFX('start');
            return;
        }
        if (!state.isRunning) {
            state.isRunning = true;
            playSFX('start');
            return;
        }

        state.isRunning = false;
        state.hasResult = true;
        state.resultPop = 0.1;

        const err = Math.abs(state.phase);
        const acc = Math.max(0, Math.round((1 - err) * 100));
        state.accuracy = acc;
        if (acc > state.bestAccuracy) state.bestAccuracy = acc;

        // Snap all objects cleanly to 0 when locked near the sweet spot
        if (acc >= 90) {
            state.phase = 0;
        }

        if (acc >= 96) {
            state.resultText = 'LEGENDARY!';
            state.resultColor = '#facc15';
            state.streak++;
            state.shakeTime = 0.22;
            playSFX('perfect');
            spawnConfetti(65, W / 2, H / 2);
        } else if (acc >= 85) {
            state.resultText = 'GREAT!';
            state.resultColor = '#4ade80';
            state.streak++;
            playSFX('good');
            spawnConfetti(30, W / 2, H / 2);
        } else if (acc >= 65) {
            state.resultText = 'CLOSE!';
            state.resultColor = '#38bdf8';
            state.streak = 0;
            playSFX('good');
        } else {
            state.resultText = 'MISS!';
            state.resultColor = '#ef4444';
            state.streak = 0;
            state.shakeTime = 0.25;
            playSFX('miss');
        }
    }

    canvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        handleCanvasTap();
    });

    resetBtn.addEventListener('click', () => {
        resetRound(false);
        showToast('Round reset!', 'info');
    });

    modeSelector.querySelectorAll('.mode-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            modeSelector.querySelectorAll('.mode-btn').forEach(b => {
                b.className = 'mode-btn bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs py-2 px-2.5 rounded-xl border border-slate-600 transition';
            });
            btn.className = 'mode-btn active bg-sky-500 text-white font-bold text-xs py-2 px-2.5 rounded-xl border border-sky-400 transition';
            state.mode = btn.dataset.mode;
            modeBadge.textContent = MODE_NAMES[state.mode];
            resetRound(false);
        });
    });

    addObjBtn.addEventListener('click', () => {
        if (gameObjects.length >= 6) return;
        gameObjects.push(makeSlotObject(gameObjects.length));
        renderObjectSlotsUI();
        resetRound(false);
        showToast(`Added Object ${gameObjects.length}!`, 'success');
    });

    speedSlider.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        state.speed = v;
        let label = 'Medium';
        if (v <= 3) label = 'Slow';
        else if (v >= 7.5) label = 'Fast';
        speedValue.textContent = `${label} (${v}x)`;
    });

    soundToggleBtn.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        soundToggleBtn.textContent = soundEnabled ? 'SFX ON' : 'SFX OFF';
        soundToggleBtn.className = soundEnabled
            ? 'text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
            : 'text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-700 text-slate-400 border border-slate-600';
    });

    outlineToggleBtn.addEventListener('click', () => {
        state.outlineStyle = state.outlineStyle === 'border' ? 'filled' : 'border';
        outlineToggleBtn.textContent = state.outlineStyle === 'border' ? 'Target: Border' : 'Target: Filled';
        outlineToggleBtn.className = state.outlineStyle === 'border'
            ? 'text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/40 transition'
            : 'text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/40 transition';
    });

    bgUpload.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            const img = new Image();
            img.onload = () => {
                customBgImg = img;
                bgFileName.textContent = file.name;
                showToast('Background updated!', 'success');
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    });

    restoreDefaultBtn.addEventListener('click', () => {
        customBgImg = null;
        bgFileName.textContent = 'Default Farm & Sky';
        initDefaultObjects();
        resetRound(false);
        showToast('Reset to defaults!', 'info');
    });

    // ---------- 15-SECOND CANVAS VIDEO RECORDING (9:16) ----------
    function startRecording() {
        if (isRecording) return;
        if (!canvas.captureStream || typeof MediaRecorder === 'undefined') {
            showToast('Recording not supported in this browser.', 'error');
            return;
        }

        const stream = canvas.captureStream(60);
        let mimeType = 'video/webm;codecs=vp9';
        if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = 'video/webm;codecs=vp8';
        if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = 'video/webm';

        recordedChunks = [];
        try {
            mediaRecorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6000000 });
        } catch (err) {
            mediaRecorder = new MediaRecorder(stream);
        }

        mediaRecorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) recordedChunks.push(e.data);
        };

        mediaRecorder.onstop = () => {
            isRecording = false;
            const blob = new Blob(recordedChunks, { type: mimeType });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            a.download = `pattern-match-${state.mode}-${Date.now()}.webm`;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            }, 200);
            showToast('15s Video saved! Check downloads.', 'success');
        };

        mediaRecorder.start();
        isRecording = true;
        recordCountdown = 15;
        recBadge.classList.remove('hidden');
        recTimerText.textContent = `REC ${recordCountdown}s`;
        recordBtnLabel.textContent = `STOP (${recordCountdown}s)`;

        clearInterval(recordInterval);
        recordInterval = setInterval(() => {
            recordCountdown--;
            if (recordCountdown <= 0) {
                stopRecording();
            } else {
                recTimerText.textContent = `REC ${recordCountdown}s`;
                recordBtnLabel.textContent = `STOP (${recordCountdown}s)`;
            }
        }, 1000);
    }

    function stopRecording() {
        if (!isRecording) return;
        clearInterval(recordInterval);
        recordInterval = null;
        isRecording = false;
        recBadge.classList.add('hidden');
        recordBtnLabel.textContent = 'REC 15s';
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
        }
    }

    recordBtn.addEventListener('click', () => {
        if (isRecording) stopRecording();
        else startRecording();
    });

    initDefaultObjects();
    window.addEventListener('load', () => {
        requestAnimationFrame(loop);
    });
})();
