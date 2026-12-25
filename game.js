(() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // HUD & UI elements
  const hudScore = document.getElementById('hud-score');
  const hudSpeed = document.getElementById('hud-speed');
  const hudTempo = document.getElementById('hud-tempo');
  const hudBest = document.getElementById('hud-best');
  const calloutEl = document.getElementById('callout');

  const startOverlay = document.getElementById('start-overlay');
  const pauseOverlay = document.getElementById('pause-overlay');
  const settingsOverlay = document.getElementById('settings-overlay');
  const gameoverOverlay = document.getElementById('gameover-overlay');
  const btnStart = document.getElementById('btn-start');
  const btnRestart = document.getElementById('btn-restart');
  const btnMenu = document.getElementById('btn-menu');
  const btnPause = document.getElementById('btn-pause');
  const btnSettings = document.getElementById('btn-settings');
  const btnOpenSettingsMenu = document.getElementById('btn-open-settings-menu');
  const btnResume = document.getElementById('btn-resume');
  const btnPauseSettings = document.getElementById('btn-pause-settings');
  const btnPauseRestart = document.getElementById('btn-pause-restart');
  const btnPauseMenu = document.getElementById('btn-pause-menu');
  const btnSettingsClose = document.getElementById('btn-settings-close');
  const themeChips = document.querySelectorAll('.theme-chip');
  const btnLeft = document.getElementById('btn-left');
  const btnRight = document.getElementById('btn-right');

  const customFileWrap = document.getElementById('custom-file-wrap');
  const customAudioInput = document.getElementById('custom-audio-input');
  const customFileName = document.getElementById('custom-file-name');

  const finalScore = document.getElementById('final-score');
  const finalSpeed = document.getElementById('final-speed');
  const finalTempo = document.getElementById('final-tempo');
  const finalNearMiss = document.getElementById('final-nearmiss');

  const audio = new window.RhythmAudioEngine();

  // Road & 3D projection constants
  const LANES = 3; // Lanes 0 (Left), 1 (Center), 2 (Right)
  const LANE_WIDTH = 3.2;
  const ROAD_WIDTH = LANES * LANE_WIDTH;
  const DRAW_DISTANCE = 150;
  let playerZ = 5.5;
  const CAMERA_HEIGHT = 4.2;
  let fov = 360;
  let isMobileViewport = false;

  let width = 0;
  let height = 0;
  let horizonY = 0;

  // Game state
  let state = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'
  let settingsReturnState = 'menu';
  let currentThemeKey = localStorage.getItem('neon_highway_theme') || 'midnight';
  const rawBest = parseInt(localStorage.getItem('neon_highway_best') || '0', 10);
  let bestScore = Number.isFinite(rawBest) && rawBest > 0 ? rawBest : 0;
  hudBest.textContent = bestScore.toLocaleString();
  let cachedGradients = null;
  let gameoverTimer = null;

  const THEMES = {
    midnight: {
      skyTop: '#040511',
      skyMid: '#0b0e26',
      horizon: '#141333',
      groundMid: '#0b0c20',
      groundBot: '#04050c',
      moonColor: '#eaf2ff',
      moonHalo: 'rgba(200, 225, 255, 0.25)',
      moonShadow: '#080b1d',
      roadEdge: '0, 240, 255',
    },
    sunset: {
      skyTop: '#12061c',
      skyMid: '#2a0c36',
      horizon: '#45123d',
      groundMid: '#1c0924',
      groundBot: '#08040e',
      moonColor: '#ffd4a3',
      moonHalo: 'rgba(255, 110, 140, 0.28)',
      moonShadow: '#21092b',
      roadEdge: '255, 94, 126',
    },
    aurora: {
      skyTop: '#031017',
      skyMid: '#07222b',
      horizon: '#0d363b',
      groundMid: '#071a21',
      groundBot: '#03080d',
      moonColor: '#d8fff4',
      moonHalo: 'rgba(16, 185, 129, 0.28)',
      moonShadow: '#051a22',
      roadEdge: '16, 185, 129',
    },
    eclipse: {
      skyTop: '#050307',
      skyMid: '#14090c',
      horizon: '#29110d',
      groundMid: '#12080a',
      groundBot: '#050305',
      moonColor: '#ffb84d',
      moonHalo: 'rgba(255, 123, 0, 0.34)',
      moonShadow: '#090406',
      roadEdge: '255, 123, 0',
    },
  };

  function applyTheme(key) {
    if (!THEMES[key]) key = 'midnight';
    currentThemeKey = key;
    localStorage.setItem('neon_highway_theme', key);
    cachedGradients = null;
    themeChips.forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.theme === key);
    });
  }
  applyTheme(currentThemeKey);

  let score = 0;
  let distance = 0;
  let nearMisses = 0;
  let elapsed = 0;
  let speedMultiplier = 1.0;
  let baseScrollSpeed = 42; // world units/sec
  let currentScrollSpeed = baseScrollSpeed;
  let roadOffset = 0;
  let buildingDist = 0;
  const BUILDING_SPACING = 22;
  const BUILDING_DEPTH = 9;
  const BUILDING_PRESETS = [
    { h: 14, w: 6.5, accent: '#00f0ff' },
    { h: 20, w: 7.2, accent: '#ff2e93' },
    { h: 11, w: 5.8, accent: '#7c3aed' },
    { h: 17, w: 6.8, accent: '#00f0ff' },
    { h: 23, w: 7.5, accent: '#ffb800' },
    { h: 13, w: 6.0, accent: '#ff2e93' },
  ];

  // Static stars generated once
  const STARS = Array.from({ length: 75 }, (_, i) => ({
    nx: ((i * 73 + 19) % 100) / 100,
    ny: ((i * 41 + 7) % 92) / 100,
    r: 0.7 + (i % 3) * 0.55,
    alpha: 0.35 + (i % 5) * 0.13,
  }));

  // Player state
  let targetLane = 1;
  let playerX = 0; // world X, center lane = 0
  let playerTilt = 0;
  let beatPulse = 0;
  let shakeTime = 0;
  let calloutTimer = null;

  // Entities
  let traffic = [];
  let particles = [];
  let spawnCooldown = 0;
  let wavesSincePlayerLaneBlocked = 0;
  let lastFrameTime = 0;

  const CAR_PALETTES = [
    { body: '#ff2e93', accent: '#ff85c0', type: 'sports' },
    { body: '#ffb800', accent: '#ffe066', type: 'coupe' },
    { body: '#7c3aed', accent: '#c4b5fd', type: 'suv' },
    { body: '#10b981', accent: '#6ee7b7', type: 'sedan' },
  ];

  function resize() {
    isMobileViewport = window.innerWidth < 640 || window.matchMedia('(pointer: coarse)').matches;
    const maxDpr = isMobileViewport ? 1.25 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    horizonY = height * 0.38;
    fov = Math.min(360, Math.max(210, width * 0.52));
    playerZ = isMobileViewport ? 3.5 : 5.5;
    cachedGradients = null;
  }

  function ensureGradients() {
    if (cachedGradients) return cachedGradients;
    const theme = THEMES[currentThemeKey] || THEMES.midnight;

    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, theme.skyTop);
    skyGrad.addColorStop(0.65, theme.skyMid);
    skyGrad.addColorStop(1, theme.horizon);

    const groundGrad = ctx.createLinearGradient(0, horizonY, 0, height);
    groundGrad.addColorStop(0, theme.horizon);
    groundGrad.addColorStop(0.25, theme.groundMid);
    groundGrad.addColorStop(1, theme.groundBot);

    const halfRoad = ROAD_WIDTH * 0.5;
    const groundWidth = 14;
    const leftIn = project(-halfRoad, 0, 1.5);
    const leftOut = project(-(halfRoad + groundWidth), 0, 1.5);
    const leftSideGrad = ctx.createLinearGradient(leftIn.x, 0, leftOut.x, 0);
    leftSideGrad.addColorStop(0, '#1b203a');
    leftSideGrad.addColorStop(0.35, '#13172c');
    leftSideGrad.addColorStop(1, '#0a0d1c');

    const rightIn = project(halfRoad, 0, 1.5);
    const rightOut = project(halfRoad + groundWidth, 0, 1.5);
    const rightSideGrad = ctx.createLinearGradient(rightIn.x, 0, rightOut.x, 0);
    rightSideGrad.addColorStop(0, '#1b203a');
    rightSideGrad.addColorStop(0.35, '#13172c');
    rightSideGrad.addColorStop(1, '#0a0d1c');

    cachedGradients = { skyGrad, groundGrad, leftSideGrad, rightSideGrad };
    return cachedGradients;
  }

  window.addEventListener('resize', resize);
  resize();

  // Track mode UI
  document.querySelectorAll('input[name="track-mode"]').forEach((radio) => {
    radio.addEventListener('change', (e) => {
      customFileWrap.classList.toggle('hidden', e.target.value !== 'custom');
    });
  });

  customAudioInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      customFileName.textContent = 'Unsupported file type (please choose an audio file)';
      return;
    }
    audio.setCustomFile(file);
    customFileName.textContent = file.name;
  });

  function getSelectedTrackMode() {
    const checked = document.querySelector('input[name="track-mode"]:checked');
    return checked ? checked.value : 'synth';
  }

  function laneToWorldX(laneIndex) {
    return (laneIndex - 1) * LANE_WIDTH;
  }

  function project(x, y, z) {
    const safeZ = Math.max(0.5, z);
    const scale = fov / safeZ;
    return {
      x: width * 0.5 + x * scale,
      y: horizonY + (CAMERA_HEIGHT - y) * scale,
      scale,
    };
  }

  function steer(dir) {
    if (state !== 'playing') return;
    const nextLane = Math.max(0, Math.min(LANES - 1, targetLane + dir));
    if (nextLane !== targetLane) {
      targetLane = nextLane;
      playerTilt = dir * 0.28;
      audio.playSteerSfx();
      spawnTireSparks(playerX, dir);
    }
  }

  function spawnTireSparks(x, dir) {
    for (let i = 0; i < 6; i++) {
      particles.push({
        x: x + (Math.random() - 0.5) * 1.1,
        y: 0.15,
        z: playerZ - 1.2,
        vx: -dir * (2 + Math.random() * 4),
        vy: 1 + Math.random() * 2.5,
        vz: -8 - Math.random() * 6,
        life: 0.35,
        maxLife: 0.35,
        color: '#00f0ff',
      });
    }
  }

  function spawnCrashExplosion(x, z) {
    for (let i = 0; i < 42; i++) {
      particles.push({
        x,
        y: 0.8,
        z,
        vx: (Math.random() - 0.5) * 18,
        vy: 3 + Math.random() * 12,
        vz: (Math.random() - 0.5) * 18,
        life: 0.8 + Math.random() * 0.4,
        maxLife: 1.2,
        color: i % 2 === 0 ? '#ff2e93' : '#ffb800',
      });
    }
  }

  function showCallout(text) {
    calloutEl.textContent = text;
    calloutEl.classList.remove('hidden');
    if (calloutTimer) clearTimeout(calloutTimer);
    calloutTimer = setTimeout(() => {
      calloutEl.classList.add('hidden');
    }, 850);
  }

  function startGame() {
    if (gameoverTimer) {
      clearTimeout(gameoverTimer);
      gameoverTimer = null;
    }
    score = 0;
    distance = 0;
    nearMisses = 0;
    elapsed = 0;
    roadOffset = 0;
    buildingDist = 0;
    speedMultiplier = 1.0;
    currentScrollSpeed = baseScrollSpeed;
    targetLane = 1;
    playerX = laneToWorldX(1);
    playerTilt = 0;
    traffic = [];
    particles = [];
    spawnCooldown = 0.35;
    wavesSincePlayerLaneBlocked = 0;
    shakeTime = 0;

    startOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    settingsOverlay.classList.add('hidden');
    gameoverOverlay.classList.add('hidden');
    btnPause.classList.remove('hidden');
    state = 'playing';

    audio.start(getSelectedTrackMode(), () => {
      beatPulse = 1.0;
    });
  }

  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    audio.pause();
    btnPause.classList.add('hidden');
    pauseOverlay.classList.remove('hidden');
  }

  function resumeGame() {
    if (state !== 'paused') return;
    pauseOverlay.classList.add('hidden');
    settingsOverlay.classList.add('hidden');
    btnPause.classList.remove('hidden');
    state = 'playing';
    audio.resume(getSelectedTrackMode());
  }

  function openSettings() {
    if (state === 'playing') {
      pauseGame();
      settingsReturnState = 'paused';
    } else {
      settingsReturnState = state;
    }
    startOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    gameoverOverlay.classList.add('hidden');
    settingsOverlay.classList.remove('hidden');
  }

  function closeSettings() {
    settingsOverlay.classList.add('hidden');
    if (settingsReturnState === 'paused') {
      pauseOverlay.classList.remove('hidden');
    } else if (settingsReturnState === 'gameover') {
      gameoverOverlay.classList.remove('hidden');
    } else {
      startOverlay.classList.remove('hidden');
    }
  }

  function goToMenu() {
    audio.stop();
    pauseOverlay.classList.add('hidden');
    gameoverOverlay.classList.add('hidden');
    settingsOverlay.classList.add('hidden');
    btnPause.classList.add('hidden');
    startOverlay.classList.remove('hidden');
    state = 'menu';
  }

  function triggerGameOver() {
    state = 'gameover';
    btnPause.classList.add('hidden');
    shakeTime = 0.45;
    audio.playCrashSfx();
    audio.stop();
    spawnCrashExplosion(playerX, playerZ);

    const finalScoreInt = Math.floor(score);
    if (finalScoreInt > bestScore) {
      bestScore = finalScoreInt;
      localStorage.setItem('neon_highway_best', String(bestScore));
      hudBest.textContent = bestScore.toLocaleString();
    }

    finalScore.textContent = finalScoreInt.toLocaleString();
    finalSpeed.textContent = `${Math.round(120 * speedMultiplier)} km/h`;
    finalTempo.textContent = `${speedMultiplier.toFixed(2)}x`;
    finalNearMiss.textContent = String(nearMisses);

    gameoverTimer = setTimeout(() => {
      if (state === 'gameover') {
        gameoverOverlay.classList.remove('hidden');
      }
    }, 520);
  }

  function spawnTrafficWave() {
    // Pick 1 or 2 lanes to block, always leaving at least 1 lane open
    const twoCarChance = Math.min(0.82, 0.48 + (speedMultiplier - 1.0) * 0.35);
    const maxCars = Math.random() < twoCarChance ? 2 : 1;

    const lanes = [0, 1, 2];
    for (let i = lanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
    }

    let chosenLanes = lanes.slice(0, maxCars);
    if (!chosenLanes.includes(targetLane)) {
      wavesSincePlayerLaneBlocked += 1;
      if (wavesSincePlayerLaneBlocked >= 2) {
        chosenLanes[0] = targetLane;
        wavesSincePlayerLaneBlocked = 0;
      }
    } else {
      wavesSincePlayerLaneBlocked = 0;
    }

    for (let i = 0; i < chosenLanes.length; i++) {
      const lane = chosenLanes[i];
      const palette = CAR_PALETTES[Math.floor(Math.random() * CAR_PALETTES.length)];
      // Uniform closing speed so waves never catch up and form 3-lane walls
      const relativeSpeedFactor = 0.68;
      traffic.push({
        lane,
        x: laneToWorldX(lane),
        z: DRAW_DISTANCE,
        width: 1.75,
        length: palette.type === 'suv' ? 4.4 : 3.8,
        speedFactor: relativeSpeedFactor,
        palette,
        nearMissed: false,
      });
    }
  }

  function update(dt) {
    // Decay visual effects even during gameover
    beatPulse = Math.max(0, beatPulse - dt * 3.8);
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 14 * dt;
      if (p.y < 0) p.y = 0;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (state !== 'playing') return;

    elapsed += dt;

    // Continuously ramp car speed & song tempo gradually as the player drives
    speedMultiplier = Math.min(2.1, 1.0 + elapsed * 0.0055);
    currentScrollSpeed = baseScrollSpeed * speedMultiplier;
    audio.setTempoMultiplier(speedMultiplier);

    // Sync beat pulse to audio bass energy when using custom music
    const bassEnergy = audio.getBassEnergy();
    if (bassEnergy > beatPulse) {
      beatPulse = bassEnergy;
    }

    roadOffset = (roadOffset + currentScrollSpeed * dt) % 12;
    buildingDist += currentScrollSpeed * dt;
    distance += currentScrollSpeed * dt;
    score += currentScrollSpeed * dt * 0.6;

    // Smooth lateral steering toward targetLane
    const targetX = laneToWorldX(targetLane);
    playerX += (targetX - playerX) * Math.min(1, dt * 16);
    playerTilt *= Math.pow(0.05, dt);

    // Spawn traffic waves with a speed-scaled Z gap for fair dodging
    spawnCooldown -= dt;
    if (spawnCooldown <= 0) {
      let maxCarZ = 0;
      for (const car of traffic) {
        if (car.z > maxCarZ) maxCarZ = car.z;
      }
      const minZGap = 20 + (speedMultiplier - 1.0) * 10;
      if (traffic.length === 0 || DRAW_DISTANCE - maxCarZ >= minZGap) {
        spawnTrafficWave();
        spawnCooldown = 0.2;
      }
    }

    // Move traffic & check collisions / near misses
    for (let i = traffic.length - 1; i >= 0; i--) {
      const car = traffic[i];
      car.z -= currentScrollSpeed * car.speedFactor * dt;

      const dz = Math.abs(car.z - playerZ);
      const dx = Math.abs(car.x - playerX);

      // Collision check
      if (dz < 2.6 && dx < 1.35) {
        triggerGameOver();
        return;
      }

      // Near-miss bonus when passing closely in adjacent lane
      if (!car.nearMissed && car.z < playerZ - 1.5 && dz < 4.5 && dx < 3.6) {
        car.nearMissed = true;
        nearMisses += 1;
        score += 50;
        audio.playNearMissSfx();
        showCallout('CLOSE CALL! +50');
      }

      if (car.z < -4) {
        traffic.splice(i, 1);
      }
    }

    // Update HUD
    hudScore.textContent = Math.floor(score).toLocaleString();
    hudSpeed.textContent = `${Math.round(120 * speedMultiplier)} km/h`;
    const bpm = audio.getCurrentBpm();
    hudTempo.textContent = `${speedMultiplier.toFixed(2)}x · ${bpm} BPM`;
  }

  function drawSkyAndMoon() {
    const theme = THEMES[currentThemeKey] || THEMES.midnight;
    const { skyGrad } = ensureGradients();
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, horizonY + 2);

    // Static stars in the night sky
    for (const s of STARS) {
      ctx.fillStyle = `rgba(235, 244, 255, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.nx * width, s.ny * horizonY, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Static moon in the upper-right corner
    const moonR = Math.max(22, Math.min(width, height) * 0.045);
    const moonX = width * 0.86;
    const moonY = Math.max(moonR + 24, horizonY * 0.34);

    ctx.save();
    const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.6, moonX, moonY, moonR * 3.2);
    halo.addColorStop(0, theme.moonHalo);
    halo.addColorStop(1, 'rgba(200, 225, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Moon disc
    ctx.fillStyle = theme.moonColor;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crescent shadow for depth
    ctx.fillStyle = theme.moonShadow;
    ctx.beginPath();
    ctx.arc(moonX - moonR * 0.36, moonY - moonR * 0.14, moonR * 0.86, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBuildings() {
    const halfRoad = ROAD_WIDTH * 0.5;
    const count = Math.ceil(DRAW_DISTANCE / BUILDING_SPACING) + 1;
    const buildingOffset = buildingDist % BUILDING_SPACING;
    const buildingScrollIndex = Math.floor(buildingDist / BUILDING_SPACING);

    for (let i = count; i >= 0; i--) {
      const zFront = i * BUILDING_SPACING - buildingOffset;
      const zBack = zFront + BUILDING_DEPTH;
      if (zBack <= 0.8 || zFront > DRAW_DISTANCE) continue;

      const zClampedFront = Math.max(0.8, zFront);
      const presetIdx = (i + buildingScrollIndex) % BUILDING_PRESETS.length;
      const presetLeft = BUILDING_PRESETS[presetIdx];
      const presetRight = BUILDING_PRESETS[(presetIdx + 2) % BUILDING_PRESETS.length];
      const depthFade = Math.max(0, Math.min(1, (DRAW_DISTANCE - zClampedFront) / (DRAW_DISTANCE * 0.28)));

      for (const [side, preset] of [
        [-1, presetLeft],
        [1, presetRight],
      ]) {
        const innerX = side * (halfRoad + 0.75);
        const outerX = side * (halfRoad + 0.75 + preset.w);

        const baseInnerF = project(innerX, 0, zClampedFront);
        const topInnerF = project(innerX, preset.h, zClampedFront);
        const baseOuterF = project(outerX, 0, zClampedFront);
        const topOuterF = project(outerX, preset.h, zClampedFront);

        const baseInnerB = project(innerX, 0, zBack);
        const topInnerB = project(innerX, preset.h, zBack);

        const leftX = Math.min(baseInnerF.x, baseOuterF.x);
        const rightX = Math.max(baseInnerF.x, baseOuterF.x);
        const bw = rightX - leftX;
        const bh = baseInnerF.y - topInnerF.y;

        ctx.save();
        ctx.globalAlpha = depthFade;

        // 3D inner side wall facing the highway
        ctx.fillStyle = '#0f1533';
        ctx.beginPath();
        ctx.moveTo(baseInnerF.x, baseInnerF.y);
        ctx.lineTo(topInnerF.x, topInnerF.y);
        ctx.lineTo(topInnerB.x, topInnerB.y);
        ctx.lineTo(baseInnerB.x, baseInnerB.y);
        ctx.closePath();
        ctx.fill();

        // Front face
        ctx.fillStyle = '#080b1d';
        ctx.fillRect(leftX, topInnerF.y, bw, bh);

        // Neon rooftop, inner edge, and ground base outline
        ctx.strokeStyle = preset.accent;
        ctx.lineWidth = Math.max(1, baseInnerF.scale * 0.07);
        ctx.beginPath();
        ctx.moveTo(baseInnerF.x, baseInnerF.y);
        ctx.lineTo(topInnerF.x, topInnerF.y);
        ctx.lineTo(topOuterF.x, topOuterF.y);
        ctx.moveTo(topInnerF.x, topInnerF.y);
        ctx.lineTo(topInnerB.x, topInnerB.y);
        ctx.stroke();

        // Ground contact line so buildings sit firmly on the shoulder
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = Math.max(1, baseInnerF.scale * 0.05);
        ctx.beginPath();
        ctx.moveTo(baseInnerF.x, baseInnerF.y);
        ctx.lineTo(baseInnerB.x, baseInnerB.y);
        ctx.moveTo(baseInnerF.x, baseInnerF.y);
        ctx.lineTo(baseOuterF.x, baseOuterF.y);
        ctx.stroke();

        // Lit window rows on front face
        const rows = isMobileViewport ? 4 : 5;
        const cols = 2;
        ctx.fillStyle = preset.accent;
        ctx.globalAlpha = depthFade * 0.35;
        for (let r = 1; r <= rows; r++) {
          const wy = topInnerF.y + (bh * r) / (rows + 1.5);
          const wh = Math.max(1.5, bh * 0.05);
          for (let c = 0; c < cols; c++) {
            const wx = leftX + bw * (0.22 + c * 0.42);
            const ww = Math.max(2, bw * 0.16);
            ctx.fillRect(wx, wy, ww, wh);
          }
        }

        // Lit 3D perspective windows on the visible inner side wall (skip far distant ones on mobile)
        if (!isMobileViewport || zClampedFront < DRAW_DISTANCE * 0.65) {
          const sideCols = isMobileViewport ? 2 : 3;
          const zStep = (BUILDING_DEPTH - 1.6) / sideCols;
          const winH = (preset.h * 0.72) / (rows + 1.2) * 0.55;
          ctx.globalAlpha = depthFade * 0.28;
          for (let sc = 0; sc < sideCols; sc++) {
            const wz1 = zFront + 1.0 + sc * zStep;
            const wz2 = wz1 + zStep * 0.58;
            if (wz2 <= 0.8) continue;
            const cz1 = Math.max(0.8, wz1);
            for (let r = 1; r <= rows; r++) {
              const wyBot = preset.h * (0.12 + (r - 0.5) * (0.76 / rows));
              const wyTop = wyBot + winH;
              const p1 = project(innerX, wyBot, cz1);
              const p2 = project(innerX, wyTop, cz1);
              const p3 = project(innerX, wyTop, wz2);
              const p4 = project(innerX, wyBot, wz2);
              ctx.beginPath();
              ctx.moveTo(p1.x, p1.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.lineTo(p3.x, p3.y);
              ctx.lineTo(p4.x, p4.y);
              ctx.closePath();
              ctx.fill();
            }
          }
        }
        ctx.restore();
      }
    }
  }

  function drawRoad() {
    const theme = THEMES[currentThemeKey] || THEMES.midnight;
    const { groundGrad, leftSideGrad, rightSideGrad } = ensureGradients();
    // Ground below horizon (blended smoothly from sky horizon)
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, horizonY, width, height - horizonY);

    // Solid 3D ground / sidewalk base under the buildings on both sides of the highway
    const halfRoad = ROAD_WIDTH * 0.5;
    const groundWidth = 14;
    for (const side of [-1, 1]) {
      const sInFar = project(side * halfRoad, 0, DRAW_DISTANCE);
      const sOutFar = project(side * (halfRoad + groundWidth), 0, DRAW_DISTANCE);
      const sInNear = project(side * halfRoad, 0, 1.5);
      const sOutNear = project(side * (halfRoad + groundWidth), 0, 1.5);

      ctx.beginPath();
      ctx.moveTo(sInFar.x, sInFar.y);
      ctx.lineTo(sOutFar.x, sOutFar.y);
      ctx.lineTo(sOutNear.x, sOutNear.y);
      ctx.lineTo(sInNear.x, sInNear.y);
      ctx.closePath();

      ctx.fillStyle = side === -1 ? leftSideGrad : rightSideGrad;
      ctx.fill();

      // Curb / sidewalk inner edge
      const curbFar = project(side * (halfRoad + 0.65), 0, DRAW_DISTANCE);
      const curbNear = project(side * (halfRoad + 0.65), 0, 1.5);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(curbFar.x, curbFar.y);
      ctx.lineTo(curbNear.x, curbNear.y);
      ctx.stroke();
    }

    // Scrolling pavement lines on the building ground base
    const segLen = 12;
    for (let z = DRAW_DISTANCE; z > 2; z -= segLen) {
      const zLine = z - roadOffset;
      if (zLine <= 2) continue;
      for (const side of [-1, 1]) {
        const pIn = project(side * (halfRoad + 0.65), 0, zLine);
        const pOut = project(side * (halfRoad + groundWidth), 0, zLine);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.lineWidth = Math.max(1, pIn.scale * 0.04);
        ctx.beginPath();
        ctx.moveTo(pIn.x, pIn.y);
        ctx.lineTo(pOut.x, pOut.y);
        ctx.stroke();
      }
    }

    // Road trapezoid
    const farLeft = project(-halfRoad, 0, DRAW_DISTANCE);
    const farRight = project(halfRoad, 0, DRAW_DISTANCE);
    const nearLeft = project(-halfRoad, 0, 1.5);
    const nearRight = project(halfRoad, 0, 1.5);

    ctx.beginPath();
    ctx.moveTo(farLeft.x, farLeft.y);
    ctx.lineTo(farRight.x, farRight.y);
    ctx.lineTo(nearRight.x, nearRight.y);
    ctx.lineTo(nearLeft.x, nearLeft.y);
    ctx.closePath();
    ctx.fillStyle = '#121528';
    ctx.fill();

    // Neon road edges
    ctx.lineWidth = 3 + beatPulse * 2;
    ctx.strokeStyle = `rgba(${theme.roadEdge}, ${0.65 + beatPulse * 0.35})`;
    ctx.beginPath();
    ctx.moveTo(farLeft.x, farLeft.y);
    ctx.lineTo(nearLeft.x, nearLeft.y);
    ctx.moveTo(farRight.x, farRight.y);
    ctx.lineTo(nearRight.x, nearRight.y);
    ctx.stroke();

    // Dashed lane dividers & roadside neon light poles
    const segmentLen = 12;
    for (let z = DRAW_DISTANCE; z > 2; z -= segmentLen) {
      const z1 = z - roadOffset;
      const z2 = z1 - segmentLen * 0.48;
      if (z1 <= 2 || z2 <= 1.5) continue;

      // Lane dividers (2 internal dividers for 3 lanes)
      for (const divX of [-LANE_WIDTH * 0.5, LANE_WIDTH * 0.5]) {
        const p1 = project(divX, 0, z1);
        const p2 = project(divX, 0, z2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = Math.max(1, p1.scale * 0.08);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }
  }

  function drawCar(x, z, palette, tilt = 0, isPlayer = false) {
    const p = project(x, 0, z);
    const w = 1.9 * p.scale;
    const h = 1.1 * p.scale;
    const cx = p.x;
    const cy = p.y - h * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);

    // Fast neon underglow ellipse (avoids expensive shadowBlur on mobile GPUs)
    if (isPlayer) {
      ctx.fillStyle = `rgba(0, 240, 255, ${0.22 + beatPulse * 0.16})`;
      ctx.beginPath();
      ctx.ellipse(0, h * 0.42, w * 0.65, h * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shadow on asphalt
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(-w * 0.55, h * 0.35, w * 1.1, h * 0.25);

    // Car main chassis
    ctx.fillStyle = palette.body;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.2, w, h * 0.65, w * 0.12);
    ctx.fill();

    // Cabin / windshield
    ctx.fillStyle = '#0c1224';
    ctx.beginPath();
    ctx.roundRect(-w * 0.34, -h * 0.58, w * 0.68, h * 0.45, w * 0.1);
    ctx.fill();

    // Accent roof highlight
    ctx.fillStyle = palette.accent;
    ctx.fillRect(-w * 0.26, -h * 0.52, w * 0.52, h * 0.08);

    // Glowing taillights (player) or headlights/taillights (traffic)
    ctx.fillStyle = isPlayer ? '#ff2e93' : '#ff4d4d';
    ctx.fillRect(-w * 0.44, h * 0.05, w * 0.2, h * 0.16);
    ctx.fillRect(w * 0.24, h * 0.05, w * 0.2, h * 0.16);

    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      const proj = project(p.x, p.y, p.z);
      const radius = Math.max(1.5, proj.scale * 0.16);
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      const mag = shakeTime * 22;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    drawSkyAndMoon();
    drawRoad();
    drawBuildings();

    // Sort traffic in-place far-to-near for proper painter's order
    traffic.sort((a, b) => b.z - a.z);
    for (const car of traffic) {
      if (car.z > playerZ) {
        drawCar(car.x, car.z, car.palette, 0, false);
      }
    }

    // Draw player car
    drawCar(playerX, playerZ, { body: '#00d4ff', accent: '#ffffff' }, playerTilt, true);

    // Draw any traffic that already passed player
    for (const car of traffic) {
      if (car.z <= playerZ) {
        drawCar(car.x, car.z, car.palette, 0, false);
      }
    }

    drawParticles();
    ctx.restore();
  }

  function loop(timestamp) {
    if (!lastFrameTime) lastFrameTime = timestamp;
    const dt = Math.min(0.05, (timestamp - lastFrameTime) / 1000);
    lastFrameTime = timestamp;

    update(dt);
    render();
    document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') {
      pauseGame();
    }
  });

  requestAnimationFrame(loop);
  }

  // Input bindings: Keyboard
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      btnLeft.classList.add('pressed');
      steer(-1);
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      btnRight.classList.add('pressed');
      steer(1);
    } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
      if (state === 'playing') {
        pauseGame();
      } else if (state === 'paused' && settingsOverlay.classList.contains('hidden')) {
        resumeGame();
      } else if (!settingsOverlay.classList.contains('hidden')) {
        closeSettings();
      }
    } else if (e.key === 'Enter' && (state === 'menu' || state === 'gameover') && settingsOverlay.classList.contains('hidden')) {
      e.preventDefault();
      startGame();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      btnLeft.classList.remove('pressed');
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      btnRight.classList.remove('pressed');
    }
  });

  // Input bindings: On-screen Left / Right buttons
  btnLeft.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    btnLeft.classList.add('pressed');
    steer(-1);
  });
  btnLeft.addEventListener('pointerup', () => btnLeft.classList.remove('pressed'));
  btnLeft.addEventListener('pointerleave', () => btnLeft.classList.remove('pressed'));

  btnRight.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    btnRight.classList.add('pressed');
    steer(1);
  });
  btnRight.addEventListener('pointerup', () => btnRight.classList.remove('pressed'));
  btnRight.addEventListener('pointerleave', () => btnRight.classList.remove('pressed'));

  // One-handed swipe left / right control on the canvas
  let swipeStartX = 0;
  let swipeStartY = 0;
  let swipeActive = false;
  let swipeHandled = false;
  const SWIPE_THRESHOLD = 28;

  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    swipeStartX = e.clientX;
    swipeStartY = e.clientY;
    swipeActive = true;
    swipeHandled = false;
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!swipeActive || swipeHandled || state !== 'playing') return;
    const dx = e.clientX - swipeStartX;
    const dy = e.clientY - swipeStartY;
    if (Math.abs(dx) >= SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
      steer(dx > 0 ? 1 : -1);
      swipeHandled = true;
    }
  });

  const endSwipe = () => {
    swipeActive = false;
    swipeHandled = false;
  };
  canvas.addEventListener('pointerup', endSwipe);
  canvas.addEventListener('pointercancel', endSwipe);

  btnStart.addEventListener('click', startGame);
  btnRestart.addEventListener('click', startGame);
  btnMenu.addEventListener('click', goToMenu);
  btnPause.addEventListener('click', pauseGame);
  btnResume.addEventListener('click', resumeGame);
  btnPauseRestart.addEventListener('click', startGame);
  btnPauseMenu.addEventListener('click', goToMenu);
  btnSettings.addEventListener('click', openSettings);
  btnOpenSettingsMenu.addEventListener('click', openSettings);
  btnPauseSettings.addEventListener('click', openSettings);
  btnSettingsClose.addEventListener('click', closeSettings);

  themeChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      applyTheme(chip.dataset.theme);
    });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') {
      pauseGame();
    }
  });

  requestAnimationFrame(loop);
})();
