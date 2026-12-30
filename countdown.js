(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);

                                                                                                    
  document.addEventListener('selectstart', (event) => event.preventDefault());
  document.addEventListener('dragstart', (event) => event.preventDefault());
  document.querySelectorAll('[draggable="true"]').forEach((element) => {
    element.setAttribute('draggable', 'false');
  });
  const ui = {
    days: byId('days'),
    hours: byId('hours'),
    minutes: byId('minutes'),
    seconds: byId('seconds'),
    note: byId('timer-note'),
    targetYear: byId('target-year'),
    dateYear: byId('date-year'),
    skyCaption: byId('sky-caption'),
    canvas: byId('starfield'),
    skyCanvas: byId('sky-depth'),
    trailsCanvas: byId('motion-trails'),
    debugPanel: byId('debug-panel'),
    debugToggle: byId('debug-toggle'),
    debugFps: byId('debug-fps'),
    debugParticles: byId('debug-particles'),
    debugGlyphs: byId('debug-glyphs'),
    debugAmbient: byId('debug-ambient'),
    debugLimit: byId('debug-limit'),
    debugDpr: byId('debug-dpr'),
    debugMode: byId('debug-mode'),
    debugDevice: byId('debug-device'),
    debugMobilePreview: byId('debug-mobile-preview'),
    debugDensityLabel: byId('debug-density-label'),
    debugClock: byId('debug-clock'),
    debugPhrase: byId('debug-phrase'),
    captionText: byId('formed-caption-text'),
    formedCaption: byId('formed-caption'),
    debugDensity: byId('debug-density'),
    debugPause: byId('debug-pause'),
    debugDensityValue: byId('debug-density-value'),
    debugQuality: byId('debug-quality'),
    debugWarp: byId('debug-warp'),
    debugSkyProgress: byId('debug-sky-progress'),
    experienceToolbar: byId('experience-toolbar'),
    showButton: byId('show-button'),
    returnButton: byId('return-button'),
    fullscreenToggle: byId('fullscreen-toggle'),
    explosionSelect: byId('explosion-select'),
    personalStarCount: byId('personal-star-count'),
    debugPersonalStars: byId('debug-personal-stars'),
    debugExplosion: byId('debug-explosion'),
    debugPhraseAnimation: byId('debug-phrase-animation'),
    experienceStatus: byId('experience-status'),
    interactionHint: byId('interaction-hint'),
    starTooltip: byId('star-tooltip'),
    starTooltipName: byId('star-tooltip-name'),
    starTooltipDate: byId('star-tooltip-date'),
    palettePicker: byId('palette-picker'),
    paletteSelect: byId('palette-select'),
    paletteCurrentSwatch: byId('palette-current-swatch')
  };

  const params = new URLSearchParams(window.location.search);
  function getVisitorDisplayName() {
    const raw = (params.get('name') || 'Гость')
      .normalize('NFC')
      .replace(/[<>\u0000-\u001f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return raw.slice(0, 32) || 'Гость';
  }
  const visitorDisplayName = getVisitorDisplayName();
  const debugEnabled = params.get('debug') === '1' || params.has('debug');
  document.body.classList.toggle('debug-mode', debugEnabled);
  if (ui.palettePicker) ui.palettePicker.hidden = !debugEnabled;
  if (ui.paletteSelect) ui.paletteSelect.disabled = !debugEnabled;
  let reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobileMedia = window.matchMedia('(max-width: 760px)');
  const touchMobile = navigator.maxTouchPoints > 1 && Math.min(screen.width || 9999, screen.height || 9999) <= 900;
  const debugMobileRequested = debugEnabled && params.get('mobile') === '1';
                                                                                            
  let mobilePreviewEnabled = debugMobileRequested && window.innerWidth > 760;
  let mobileMode = debugMobileRequested || mobilePreviewEnabled || mobileMedia.matches || touchMobile;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  const lowEndDevice = cores <= 4 || memory <= 4 || saveData;
  const baseQuality = lowEndDevice ? 0.78 : 1;
  const frameInterval = 1000 / 30;
  const COUNTDOWN_INTERVAL = 1000;

                                                                                  
                                                             
  const CELEBRATION_PHRASES = [
    'С НОВЫМ {YEAR} ГОДОМ!',
    'ПУСТЬ СБУДУТСЯ МЕЧТЫ',
    'СЧАСТЬЯ, РАДОСТИ И ТЕПЛА!',
    'ДОБРА И ВОЛШЕБСТВА!'
  ];
                                                                                                
  const CELEBRATION_EXPLOSION_TYPES = ['supernova', 'spiral', 'ring'];
                                                                                     
  const PHRASE_ANIMATION_SEQUENCE = ['constellation', 'constellation', 'constellation', 'constellation'];
  const MAX_PERSONAL_STARS = 3;
  let starTooltipHideTimer = 0;
  const PHRASE_ASSEMBLY_MS = 2600;
  const PHRASE_HOLD_MS = 3100;
  let activePhraseAssemblyMs = PHRASE_ASSEMBLY_MS;
  const FINAL_MINUTE_MS = 60_000;
  const VORTEX_CONVERGENCE_START_MS = 15_000;
  const STAR_COUNTDOWN_START_MS = 10_000;
  const STAR_NUMBER_ASSEMBLY_MS = 560;
  const CELEBRATION_BURST_MS = 1120;
  const CELEBRATION_INTERLUDE_MS = 760;
  const SPATIAL_WARP_BUILD_MS = 2100;
  const SPATIAL_WARP_RELEASE_MS = 1380;
  const SPATIAL_WARP_RELEASE_IMPULSE_SCALE = 0.62;
  const DEMO_SHOW_RATE = 2;                                                 
  const DEPTH_STAR_COUNT_DESKTOP = 280;
  const DEPTH_STAR_COUNT_MOBILE = 156;

  const pad = (value) => String(value).padStart(2, '0');
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const random = (min, max) => min + Math.random() * (max - min);

  function getSpatialWarpRadius() {
                                                                          
                                                                                
    const diagonal = Math.hypot(width, height);
    return mobileMode
      ? clamp(diagonal * 0.28, 160, 290)
      : clamp(diagonal * 0.22, 240, 460);
  }

  function getSpatialWarpStrength(timestamp = performance.now()) {
    if (!spatialWarpActive) return 0;
    const progress = clamp((timestamp - warpStartedAt) / SPATIAL_WARP_BUILD_MS, 0, 1);
    const eased = progress * progress * (3 - 2 * progress);
    return 0.24 + eased * 0.76;
  }

  function getSpatialWarpFieldAt(x, y, maxAcceleration = 0.5) {
    if (!spatialWarpActive) return null;
    const dx = warpX - x;
    const dy = warpY - y;
    const distance = Math.hypot(dx, dy);
    const radius = getSpatialWarpRadius();
    if (distance < 0.5 || distance >= radius) return null;
    const edge = clamp(1 - distance / radius, 0, 1);
    const influence = Math.pow(edge, 1.45) * getSpatialWarpStrength();
    const acceleration = maxAcceleration * influence;
    const nx = dx / distance;
    const ny = dy / distance;
    const swirl = 0.34 + influence * 0.3;
    return {
      distance,
      influence,
      ax: (nx - ny * swirl) * acceleration,
      ay: (ny + nx * swirl) * acceleration
    };
  }

  function releaseSpatialWarp(x, y, heldFor, timestamp = performance.now()) {
    const charge = clamp(0.74 + heldFor / 2400, 0.78, 1.72);
    const radius = Math.max(1, Math.hypot(width, height) * 1.18);
    const baseImpulse = (mobileMode ? 14.5 : 18.5) * charge * SPATIAL_WARP_RELEASE_IMPULSE_SCALE;
    const tangentialImpulse = (mobileMode ? 3.4 : 4.8) * charge * SPATIAL_WARP_RELEASE_IMPULSE_SCALE;
    interactionWaves.push({ x, y, bornAt: timestamp, duration: SPATIAL_WARP_RELEASE_MS, maxRadius: radius * 0.98 });
    interactionWaves.push({ x, y, bornAt: timestamp + 115, duration: 1120, maxRadius: radius * 0.72 });
    while (interactionWaves.length > 8) interactionWaves.shift();

                                                                                
                                                                    
    for (const particle of particles) {
      const dx = particle.x - x;
      const dy = particle.y - y;
      const distance = Math.hypot(dx, dy);
      const angle = distance > 0.5 ? Math.atan2(dy, dx) : random(0, Math.PI * 2);
      const falloff = 0.46 + 0.54 * Math.pow(clamp(1 - distance / radius, 0, 1), 0.62);
      const impulse = baseImpulse * falloff;
      const twist = tangentialImpulse * falloff * (Math.random() < 0.5 ? -1 : 1);
      particle.interactionVX += Math.cos(angle) * impulse - Math.sin(angle) * twist;
      particle.interactionVY += Math.sin(angle) * impulse + Math.cos(angle) * twist;
      const speed = Math.hypot(particle.interactionVX, particle.interactionVY);
      const maxSpeed = mobileMode ? 17 : 20;
      if (speed > maxSpeed) {
        particle.interactionVX *= maxSpeed / speed;
        particle.interactionVY *= maxSpeed / speed;
      }
      particle.warpVX = 0;
      particle.warpVY = 0;
      particle.warpBoost = 0;
    }

                                                                               
    for (const star of depthStars) {
      const sx = star.x * width + star.offsetX + parallaxX * star.depth;
      const sy = star.y * height + star.offsetY + parallaxY * star.depth;
      const dx = sx - x;
      const dy = sy - y;
      const distance = Math.hypot(dx, dy);
      const angle = distance > 0.5 ? Math.atan2(dy, dx) : random(0, Math.PI * 2);
      const falloff = 0.42 + 0.58 * Math.pow(clamp(1 - distance / radius, 0, 1), 0.7);
      const impulse = (mobileMode ? 10.5 : 13.5) * charge * falloff * SPATIAL_WARP_RELEASE_IMPULSE_SCALE;
      const twist = (mobileMode ? 2.4 : 3.2) * charge * falloff * SPATIAL_WARP_RELEASE_IMPULSE_SCALE;
      star.vx += Math.cos(angle) * impulse - Math.sin(angle) * twist;
      star.vy += Math.sin(angle) * impulse + Math.cos(angle) * twist;
      const speed = Math.hypot(star.vx, star.vy);
      const maxSpeed = mobileMode ? 21 : 25;
      if (speed > maxSpeed) {
        star.vx *= maxSpeed / speed;
        star.vy *= maxSpeed / speed;
      }
    }

    clearMotionTrails();
  }

                                                                                   
                                                                                       
  function makeDepthStar() {
    const depth = random(0.18, 1);
    return {
      x: random(0, 1),
      y: random(0, 1),
      offsetX: 0,
      offsetY: 0,
      vx: 0,
      vy: 0,
      depth,
      radius: random(0.35, mobileMode ? 0.95 : 1.25) * (0.65 + depth * 0.55),
      alpha: random(0.12, 0.44) * (0.55 + depth * 0.5),
      phase: random(0, Math.PI * 2),
      twinkle: random(0.35, 1.1),
      revealAt: random(0.04, 0.96),
      tint: getPalette().depth[Math.floor(Math.random() * getPalette().depth.length)]
    };
  }

  function buildDepthStars() {
    const desiredCount = mobileMode ? DEPTH_STAR_COUNT_MOBILE : DEPTH_STAR_COUNT_DESKTOP;
    depthStars = Array.from({ length: desiredCount }, makeDepthStar);
    if (!nextMeteorAt) nextMeteorAt = performance.now() + random(2800, 6500);
  }

  function recoverDepthStars(timestamp) {
    if (document.hidden || timestamp - lastDepthRecoveryAt < (mobileMode ? 150 : 95)) return;
    const target = mobileMode ? DEPTH_STAR_COUNT_MOBILE : DEPTH_STAR_COUNT_DESKTOP;
    if (depthStars.length < target) {
      depthStars.push(makeDepthStar());
      lastDepthRecoveryAt = timestamp;
    }
  }

  function clearMotionTrails() {
    if (trailsCtx) trailsCtx.clearRect(0, 0, width, height);
  }

  function triggerMeteor(timestamp = performance.now()) {
    if (!skyCtx) return;
    const angle = random(0.42, 0.72);
    const speed = random(mobileMode ? 6.5 : 8, mobileMode ? 10 : 13);
    const startX = random(width * 0.08, width * 0.88);
    const startY = random(-height * 0.08, height * 0.3);
    meteors.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0,
      maxLife: random(900, 1450),
      length: random(mobileMode ? 42 : 65, mobileMode ? 78 : 128),
      width: random(1, mobileMode ? 1.45 : 1.9),
      bornAt: timestamp
    });
    if (meteors.length > 3) meteors.shift();
  }

  function drawSkyDepth(timestamp, delta) {
    if (!skyCtx) return;
    skyCtx.clearRect(0, 0, width, height);
    const activeFinale = finalMinuteStarted || isCelebrationLocked();
    const motionAllowed = !reduceMotion && !document.hidden;
    const yearProgress = getYearProgress();
    const remainingDays = Math.max(0, (targetTime - nowTime()) / 86400000);
    const nearNewYear = clamp((30 - remainingDays) / 30, 0, 1);
    const skyIntensity = 0.42 + 0.58 * Math.pow(yearProgress, 0.76) + nearNewYear * 0.12;
    if (motionAllowed && !activeFinale) {
      parallaxX += (targetParallaxX - parallaxX) * 0.035;
      parallaxY += (targetParallaxY - parallaxY) * 0.035;
      if (timestamp >= nextMeteorAt) {
        if (meteors.length < (mobileMode ? 1 : 2)) triggerMeteor(timestamp);
        const earlyMin = mobileMode ? 18500 : 13500;
        const earlyMax = mobileMode ? 30000 : 23500;
        const lateMin = mobileMode ? 11500 : 8200;
        const lateMax = mobileMode ? 20500 : 15500;
        nextMeteorAt = timestamp + random(
          earlyMin + (lateMin - earlyMin) * nearNewYear,
          earlyMax + (lateMax - earlyMax) * nearNewYear
        );
      }
    } else {
      targetParallaxX = 0;
      targetParallaxY = 0;
    }

    recoverDepthStars(timestamp);
    for (let starIndex = depthStars.length - 1; starIndex >= 0; starIndex -= 1) {
      const star = depthStars[starIndex];
                                                                               
                                                                        
      let x = star.x * width + star.offsetX + parallaxX * star.depth;
      let y = star.y * height + star.offsetY + parallaxY * star.depth;
      if (motionAllowed && spatialWarpActive) {
        const field = getSpatialWarpFieldAt(x, y, mobileMode ? 0.055 : 0.065);
        if (field) {
          star.vx += field.ax * delta;
          star.vy += field.ay * delta;
        }
      }
      if (motionAllowed && (star.vx || star.vy)) {
        const speed = Math.hypot(star.vx, star.vy);
        const maxSpeed = spatialWarpActive ? (mobileMode ? 2.5 : 3) : (mobileMode ? 18 : 22);
        if (speed > maxSpeed) { star.vx *= maxSpeed / speed; star.vy *= maxSpeed / speed; }
        star.offsetX += star.vx * delta;
        star.offsetY += star.vy * delta;
        const drag = Math.pow(spatialWarpActive ? 0.985 : 0.94, delta);
        star.vx *= drag;
        star.vy *= drag;
        x = star.x * width + star.offsetX + parallaxX * star.depth;
        y = star.y * height + star.offsetY + parallaxY * star.depth;
      }
                                                                                                 
      const reveal = clamp((yearProgress - star.revealAt * 0.88 + 0.1) / 0.12, 0, 1);
      if (reveal <= 0.015) continue;
      const twinkle = reduceMotion ? 1 : 0.72 + 0.28 * Math.sin(timestamp * 0.001 * star.twinkle + star.phase);
      let radius = star.radius * (mobileMode ? 0.85 : 1) * (0.86 + yearProgress * 0.16);
      let starAlpha = star.alpha * twinkle * reveal * Math.min(1.12, skyIntensity);
      let drawX = x;
      let drawY = y;
      let blurInsideWarp = false;
      if (spatialWarpActive) {
        const dx = x - warpX;
        const dy = y - warpY;
        const lensDistance = Math.hypot(dx, dy);
        const lensRadius = Math.min(mobileMode ? 88 : 132, Math.hypot(width, height) * 0.12);
        if (lensDistance > 0.5 && lensDistance < lensRadius) {
          blurInsideWarp = true;
          const lensProgress = clamp(1 - lensDistance / lensRadius, 0, 1);
          const bend = Math.pow(lensProgress, 1.55) * getSpatialWarpStrength(timestamp);
          const angle = Math.atan2(dy, dx) + bend * 0.58;
          const radial = lensDistance + bend * (mobileMode ? 9 : 13);
          drawX = warpX + Math.cos(angle) * radial;
          drawY = warpY + Math.sin(angle) * radial;
        }
      }
      skyCtx.globalAlpha = starAlpha;
      skyCtx.filter = blurInsideWarp ? (mobileMode ? 'blur(0.45px)' : 'blur(0.7px)') : 'none';
      skyCtx.fillStyle = star.tint;
      skyCtx.beginPath();
      skyCtx.arc(drawX, drawY, radius, 0, Math.PI * 2);
      skyCtx.fill();
      skyCtx.filter = 'none';
                                                                          
      if (!mobileMode && star.depth > 0.83 && star.radius > 0.8) {
        skyCtx.globalAlpha = starAlpha * 0.32;
        skyCtx.lineWidth = 0.55;
        skyCtx.beginPath();
        skyCtx.moveTo(drawX - 3, drawY);
        skyCtx.lineTo(drawX + 3, drawY);
        skyCtx.moveTo(drawX, drawY - 3);
        skyCtx.lineTo(drawX, drawY + 3);
        skyCtx.strokeStyle = star.tint;
        skyCtx.stroke();
      }
    }
    skyCtx.globalAlpha = 1;
    if (spatialWarpActive) drawSpatialDistortionOnContext(skyCtx, timestamp, true);

    if (meteors.length) {
      for (let i = meteors.length - 1; i >= 0; i -= 1) {
        const meteor = meteors[i];
        if (motionAllowed) {
          meteor.life += 16.67 * delta;
          meteor.x += meteor.vx * delta;
          meteor.y += meteor.vy * delta;
        }
        const lifeRatio = clamp(meteor.life / meteor.maxLife, 0, 1);
        const fadeIn = clamp(lifeRatio / 0.12, 0, 1);
        const fadeOut = clamp((1 - lifeRatio) / 0.3, 0, 1);
        const alpha = fadeIn * fadeOut * (activeFinale ? 0.18 : 0.82);
        const norm = Math.hypot(meteor.vx, meteor.vy) || 1;
        const tailX = meteor.x - (meteor.vx / norm) * meteor.length;
        const tailY = meteor.y - (meteor.vy / norm) * meteor.length;
        const gradient = skyCtx.createLinearGradient(tailX, tailY, meteor.x, meteor.y);
        const meteorTint = getPalette().meteor;
        gradient.addColorStop(0, `rgba(${meteorTint[0]},${meteorTint[1]},${meteorTint[2]},0)`);
        gradient.addColorStop(0.68, `rgba(${meteorTint[0]},${meteorTint[1]},${meteorTint[2]},${alpha * 0.22})`);
        gradient.addColorStop(1, `rgba(255,255,255,${alpha})`);
        skyCtx.globalAlpha = 1;
        skyCtx.strokeStyle = gradient;
        skyCtx.lineWidth = meteor.width;
        skyCtx.lineCap = 'round';
        skyCtx.beginPath();
        skyCtx.moveTo(tailX, tailY);
        skyCtx.lineTo(meteor.x, meteor.y);
        skyCtx.stroke();
        skyCtx.fillStyle = `rgba(255,255,255,${alpha})`;
        skyCtx.beginPath();
        skyCtx.arc(meteor.x, meteor.y, mobileMode ? 1.1 : 1.45, 0, Math.PI * 2);
        skyCtx.fill();
        if (meteor.life >= meteor.maxLife || meteor.x > width + 160 || meteor.y > height + 160) meteors.splice(i, 1);
      }
    }
                                                                             
    if (!activeFinale && interactionWaves.length) {
      for (let i = interactionWaves.length - 1; i >= 0; i -= 1) {
        const wave = interactionWaves[i];
        const progress = clamp((timestamp - wave.bornAt) / wave.duration, 0, 1);
        if (progress >= 1) {
          interactionWaves.splice(i, 1);
          continue;
        }
        const radius = progress * wave.maxRadius;
        const alpha = Math.sin(progress * Math.PI) * (mobileMode ? 0.23 : 0.3);
        skyCtx.save();
        skyCtx.globalCompositeOperation = 'screen';
        skyCtx.globalAlpha = alpha;
        skyCtx.strokeStyle = getPalette().shockwave;
        skyCtx.lineWidth = mobileMode ? 0.8 : 1.15;
        skyCtx.beginPath();
        skyCtx.arc(wave.x, wave.y, radius, 0, Math.PI * 2);
        skyCtx.stroke();
        skyCtx.restore();
      }
    }

    skyCtx.globalAlpha = 1;

                                                                                                
    if (celebrationStarted && (celebrationPhase === 'burst' || celebrationPhase === 'final-burst')) {
      const elapsed = timestamp - celebrationAt;
      const flash = Math.max(0, 1 - elapsed / 250) * (mobileMode ? 0.12 : 0.18);
      if (flash > 0) {
        skyCtx.globalAlpha = flash;
        skyCtx.fillStyle = getPalette().flash;
        skyCtx.fillRect(0, 0, width, height);
        skyCtx.globalAlpha = 1;
      }
    }
  }

  function fadeMotionTrails(explosionActive, interludeActive, formationActive, vortexActive) {
    if (!trailsCtx) return;
                                                                                     
    const fade = formationActive ? 0.22 : (interludeActive ? 0.24 : (explosionActive ? 0.035 : (vortexActive ? 0.055 : 0.12)));
    trailsCtx.save();
    trailsCtx.globalCompositeOperation = 'destination-out';
    trailsCtx.globalAlpha = 1;
    trailsCtx.fillStyle = `rgba(0,0,0,${fade})`;
    trailsCtx.fillRect(0, 0, width, height);
    trailsCtx.restore();
  }

  function drawShockwave(timestamp) {
    if (!trailsCtx || !celebrationStarted || !['burst', 'final-burst'].includes(celebrationPhase)) return;
    const elapsed = timestamp - celebrationAt;
    const progress = clamp(elapsed / CELEBRATION_BURST_MS, 0, 1);
    trailsCtx.save();
    trailsCtx.globalCompositeOperation = 'screen';
    trailsCtx.strokeStyle = getPalette().shockwave;
    trailsCtx.lineCap = 'round';

    if (activeExplosionEffect === 'ring') {
                                                                                
      [0, 0.24].forEach((offset, index) => {
        const p = clamp((progress - offset) / (1 - offset), 0, 1);
        const radius = 10 + p * Math.max(width, height) * (index ? 0.52 : 0.64);
        trailsCtx.globalAlpha = (1 - p) * (mobileMode ? 0.38 : 0.48) * (index ? 0.62 : 1);
        trailsCtx.lineWidth = mobileMode ? (index ? 0.8 : 1.25) : (index ? 1.1 : 1.8);
        trailsCtx.beginPath();
        trailsCtx.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
        trailsCtx.stroke();
      });
    } else if (activeExplosionEffect === 'spiral') {
      const arms = mobileMode ? 2 : 3;
      for (let arm = 0; arm < arms; arm += 1) {
        trailsCtx.globalAlpha = (1 - progress) * (mobileMode ? 0.28 : 0.36);
        trailsCtx.lineWidth = mobileMode ? 0.9 : 1.3;
        trailsCtx.beginPath();
        const turns = 1.5;
        const endAngle = progress * Math.PI * 2 * turns;
        for (let step = 0; step <= 48; step += 1) {
          const t = step / 48;
          const angle = arm * (Math.PI * 2 / arms) + endAngle * t;
          const radius = 8 + t * progress * Math.max(width, height) * 0.42;
          const x = width / 2 + Math.cos(angle) * radius;
          const y = height / 2 + Math.sin(angle) * radius * 0.72;
          if (step === 0) trailsCtx.moveTo(x, y); else trailsCtx.lineTo(x, y);
        }
        trailsCtx.stroke();
      }
    } else {
      const radius = 12 + progress * Math.max(width, height) * 0.62;
      trailsCtx.globalAlpha = (1 - progress) * (mobileMode ? 0.34 : 0.42);
      trailsCtx.lineWidth = mobileMode ? 1.05 : 1.45;
      trailsCtx.beginPath();
      trailsCtx.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
      trailsCtx.stroke();
    }
    trailsCtx.restore();
  }

  const bootTime = Date.now();
  const bootDate = new Date(bootTime);
  const targetYear = bootDate.getFullYear() + 1;
  const targetTime = new Date(targetYear, 0, 1, 0, 0, 0, 0).getTime();
  const cycleStart = new Date(targetYear - 1, 0, 1, 0, 0, 0, 0).getTime();
  const cycleDuration = targetTime - cycleStart;

  function getYearProgress() {
    return clamp((nowTime() - cycleStart) / cycleDuration, 0, 1);
  }

  function updateDynamicSkyAtmosphere() {
    const progress = getYearProgress();
    const remainingDays = Math.max(0, (targetTime - nowTime()) / 86400000);
    const finalApproach = clamp((30 - remainingDays) / 30, 0, 1);
    const intensity = clamp(0.16 + 0.84 * Math.pow(progress, 0.82) + finalApproach * 0.12, 0.16, 1);
    const root = document.documentElement;
    root.style.setProperty('--sky-grain-opacity', (0.075 + intensity * 0.18).toFixed(3));
    root.style.setProperty('--sky-glow-one-opacity', (0.035 + intensity * 0.13).toFixed(3));
    root.style.setProperty('--sky-glow-two-opacity', (0.025 + intensity * 0.09).toFixed(3));
    root.style.setProperty('--sky-horizon-opacity', (0.045 + intensity * 0.15).toFixed(3));
    root.style.setProperty('--sky-aura-speed', `${Math.round(27 - intensity * 9)}s`);
  }

                                                                                                  
  const REPLAY_STORAGE_KEY = 'after-midnight-replay-year';
  function readReplayYear() {
    if (bootDate.getMonth() === 0) return bootDate.getFullYear();
    try {
      const saved = Number(window.localStorage.getItem(REPLAY_STORAGE_KEY));
      return saved === bootDate.getFullYear() ? saved : null;
    } catch (_) {
      return null;
    }
  }
  function persistReplayYear(year) {
    try { window.localStorage.setItem(REPLAY_STORAGE_KEY, String(year)); } catch (_) {                                                   }
  }
  let replayAvailableYear = readReplayYear();
  if (bootDate.getMonth() === 0 && replayAvailableYear) persistReplayYear(replayAvailableYear);
  let replayDemoYear = null;

  function showCountdownYear(year = targetYear, replay = false) {
    if (ui.targetYear) ui.targetYear.textContent = String(year);
    ui.dateYear.textContent = String(year);
    document.title = replay
      ? `Повтор новогоднего шоу ${year} | After Midnight`
      : `До Нового года ${year} | After Midnight`;
  }
  showCountdownYear(targetYear);

  const canvas = ui.canvas;
  const ctx = canvas && canvas.getContext('2d', { alpha: true, desynchronized: true });
  const skyCtx = ui.skyCanvas && ui.skyCanvas.getContext('2d', { alpha: true, desynchronized: true });
  const trailsCtx = ui.trailsCanvas && ui.trailsCanvas.getContext('2d', { alpha: true, desynchronized: true });
  if (!ctx) {
    console.error('Canvas 2D is not available. Showing the text-only countdown fallback.');
    const updateFallbackCountdown = () => {
      const diff = targetTime - Date.now();
      if (diff <= 0) {
        ui.days.textContent = '00';
        ui.hours.textContent = '00';
        ui.minutes.textContent = '00';
        ui.seconds.textContent = '00';
        ui.captionText.textContent = (CELEBRATION_PHRASES[0] || 'С НОВЫМ ГОДОМ!').replaceAll('{YEAR}', String(targetYear));
        ui.skyCaption.textContent = 'С НОВЫМ ГОДОМ!';
        document.body.classList.add('canvas-fallback');
        return;
      }
      const totalSeconds = Math.ceil(diff / 1000);
      ui.days.textContent = String(Math.floor(totalSeconds / 86400)).padStart(2, '0');
      ui.hours.textContent = pad(Math.floor((totalSeconds % 86400) / 3600));
      ui.minutes.textContent = pad(Math.floor((totalSeconds % 3600) / 60));
      ui.seconds.textContent = pad(totalSeconds % 60);
    };
    updateFallbackCountdown();
    window.setInterval(updateFallbackCountdown, 1000);
    return;
  }

  let width = 0;
  let height = 0;
  let dpr = 1;
  let particles = [];
  let depthStars = [];
  let meteors = [];
  let nextMeteorAt = 0;
  let parallaxX = 0;
  let parallaxY = 0;
  let targetParallaxX = 0;
  let targetParallaxY = 0;
  let starSprites = [];
  let desktopGlyphStarSprites = [];
  let mobileStarSprites = [];
  let mobileGlyphStarSprites = [];
  let personalStarSprites = { desktop: null, mobile: null };
  let rafId = 0;
  let lastFrame = 0;
  let lastPaint = 0;
  let celebrationStarted = false;
  let celebrationAt = 0;
  let celebrationPhase = 'idle';                                                    
  let interludeAt = 0;
  let finalMinuteStarted = false;
  let starCountdownNumber = null;
  let starNumberStartedAt = 0;
  let phraseIndex = -1;
  let phraseStartedAt = 0;
  let phraseSequenceComplete = false;
  let phraseAnimationMode = 'scatter';
  let activeExplosionEffect = 'supernova';
  let activeExplosionDirection = 1;
  let targetPoints = [];
  let constellationEdges = [];
  let lastDensityUpdate = -Infinity;
  let qualityScale = baseQuality;
  let fps = 0;
  let fpsFrames = 0;
  let fpsWindowStart = 0;
  let userPaused = false;
  let debugClockBase = null;
  let debugClockRealStart = 0;
  let debugClockRate = 1;
                                                                            
                                                                        
  let desktopParticleLimit = lowEndDevice ? 600 : 900;
  let mobileParticleLimit = lowEndDevice ? 260 : 360;
  let lastDebugUpdate = 0;
  let demoShowMode = false;
  let pointerX = -10000;
  let pointerY = -10000;
  let pointerActiveUntil = 0;
  let interactionWaves = [];
  let warpPointerId = null;
  let spatialWarpActive = false;
  let warpX = -10000;
  let warpY = -10000;
  let warpStartedAt = 0;
  let warpDemoUntil = 0;
  let spatialWarpBurstVersion = 0;
  let lastSpatialWarpBurst = { x: 0, y: 0, strength: 0, at: 0 };
  let lastDepthRecoveryAt = 0;
  let finalBurstAt = 0;

  function isCelebrationLocked() {
    return celebrationStarted && celebrationPhase !== 'complete';
  }

                                                                                                 
                                                                               
  function colorToRgb(hex) {
    const value = String(hex).replace('#', '');
    const full = value.length === 3 ? value.split('').map((part) => part + part).join('') : value;
    const number = Number.parseInt(full, 16);
    return `${(number >> 16) & 255}, ${(number >> 8) & 255}, ${number & 255}`;
  }

  function createPalette(config) {
    const accentRgb = colorToRgb(config.accent);
    const panelRgb = config.panel;
    const [sceneTop, sceneMid, sceneBottom, glowOne, glowTwo] = config.scene;
    const [auroraOne, auroraTwo, auroraThree] = config.aurora;
    const [copy, muted, subtle] = config.text;
    const stars = config.stars;
    const css = {
      '--cream': copy,
      '--muted': muted,
      '--gold': config.accent,
      '--gold-bright': config.bright,
      '--mint': config.soft,
      '--scene-top': sceneTop,
      '--scene-mid': sceneMid,
      '--scene-bottom': sceneBottom,
      '--scene-glow-one': glowOne,
      '--scene-glow-two': glowTwo,
      '--grain-color': config.grain,
      '--aurora-primary': `linear-gradient(105deg, ${auroraOne}, ${auroraTwo} 54%, ${auroraThree})`,
      '--aurora-secondary': `linear-gradient(90deg, ${auroraTwo}, ${config.accent} 52%, ${auroraOne})`,
      '--horizon-tint': config.horizon,
      '--toolbar-accent': config.accent,
      '--toolbar-accent-soft': `rgba(${accentRgb}, .2)`,
      '--ui-line': `rgba(${accentRgb}, .23)`,
      '--ui-line-soft': `rgba(${accentRgb}, .13)`,
      '--ui-panel': `rgba(${panelRgb}, .82)`,
      '--ui-panel-strong': `rgba(${panelRgb}, .96)`,
      '--ui-copy': copy,
      '--ui-muted': muted,
      '--ui-subtle': subtle,
      '--ui-input': `rgba(${panelRgb}, .72)`,
      '--ui-focus': config.bright,
      '--theme-swatch-start': stars[0],
      '--theme-swatch-end': config.accent
    };
    return {
      label: config.label,
      themeColor: config.themeColor,
      desktop: stars,
      mobile: [stars[0], stars[2], stars[1]],
      depth: config.depth,
      trail: `rgba(${accentRgb}, .84)`,
      burst: `rgba(${colorToRgb(config.bright)}, .96)`,
      shockwave: `rgba(${accentRgb}, .94)`,
                                                                    
      constellationLine: config.accent,
      meteor: config.meteor || accentRgb.split(', ').map(Number),
      flash: config.bright,
      personal: config.bright,
      css
    };
  }

  const PALETTES = Object.fromEntries(Object.entries({
    ember: {
      label: 'Уголь и янтарь', themeColor: '#17100d', accent: '#f0ad68', bright: '#ffe3b5', soft: '#f0c49a',
      stars: ['#fff0d4', '#ffc078', '#ffe1a3', '#f6a36b', '#fff7e8'], depth: ['#e9ad72', '#f6d8ad', '#fff0d8'],
      scene: ['#271810', '#17100d', '#21140f', 'rgba(111,57,34,.34)', 'rgba(103,53,30,.32)'], aurora: ['#8b3f25', '#d77b43', '#e8ad69'],
      horizon: 'rgba(212,119,62,.22)', grain: 'rgba(255,221,185,.72)', text: ['#f5e6d6','#c1a48e','#a78d78'], panel: '40, 24, 17'
    },
    champagne: {
      label: 'Шампань', themeColor: '#1b130d', accent: '#e8c28b', bright: '#fff0d2', soft: '#ead4ae',
      stars: ['#fff8e8','#f4d9a7','#ffe9c2','#dcb879','#fff1d7'], depth: ['#e8c995','#f8e6c6','#fff4df'],
      scene: ['#241a13','#17110d','#21180f','rgba(127,86,52,.34)','rgba(95,62,42,.38)'], aurora: ['#8b6543','#d5ad72','#f0d9a9'],
      horizon: 'rgba(225,184,119,.23)', grain: 'rgba(255,236,201,.72)', text: ['#fff0dc','#cfb69a','#ae9376'], panel: '37, 25, 17'
    },
    rose: {
      label: 'Розовый кварц', themeColor: '#1c1015', accent: '#e5a89d', bright: '#ffe0d4', soft: '#edc0b5',
      stars: ['#fff0e9','#ffc1ac','#f5c2b9','#e99a91','#ffe0ca'], depth: ['#e8a69c','#f2c4b5','#ffe1d2'],
      scene: ['#28141a','#190e13','#241218','rgba(116,48,62,.36)','rgba(83,39,49,.4)'], aurora: ['#8e454e','#d78379','#e8b28e'],
      horizon: 'rgba(206,112,111,.24)', grain: 'rgba(255,218,210,.72)', text: ['#ffede7','#d0a9a4','#b28a8c'], panel: '39, 20, 26'
    },
    honey: {
      label: 'Мёд и корица', themeColor: '#1b1509', accent: '#e9b65e', bright: '#ffedb9', soft: '#e8ca91',
      stars: ['#fff2c9','#edbd67','#ffd98d','#c98745','#ffedbd'], depth: ['#d89c53','#f0ca82','#ffebbd'],
      scene: ['#241b0e','#171209','#21170b','rgba(117,78,28,.36)','rgba(85,57,22,.4)'], aurora: ['#88602c','#d69a43','#f0c76d'],
      horizon: 'rgba(215,157,65,.24)', grain: 'rgba(255,226,164,.72)', text: ['#fff2d6','#cbb28a','#a99168'], panel: '39, 29, 13'
    },
    arctic: {
      label: 'Арктика', themeColor: '#071522', accent: '#83d9f3', bright: '#e2faff', soft: '#a6eaf5',
      stars: ['#f1fdff','#8be4ff','#c6f5ff','#72b9e8','#ffffff'], depth: ['#73c9e8','#a8e7f2','#e4faff'],
      scene: ['#102d43','#071522','#0b2038','rgba(40,142,184,.34)','rgba(35,87,139,.32)'], aurora: ['#135b83','#299fc1','#7bdcf0'],
      horizon: 'rgba(90,197,229,.24)', grain: 'rgba(206,245,255,.7)', text: ['#e4f6ff','#a9c8d9','#7899ad'], panel: '8, 25, 41'
    },
    ocean: {
      label: 'Глубокий океан', themeColor: '#061a27', accent: '#49c5c5', bright: '#c8fff1', soft: '#83ded3',
      stars: ['#e8fffb','#5ee0d1','#9de9db','#4a9eb3','#d6faff'], depth: ['#459da8','#6bc8c7','#c9f3e9'],
      scene: ['#0a3441','#061a27','#071f34','rgba(18,119,126,.35)','rgba(15,66,104,.34)'], aurora: ['#075b62','#169b98','#45c9bd'],
      horizon: 'rgba(48,190,177,.23)', grain: 'rgba(185,255,241,.68)', text: ['#e0f8f3','#a2cbc2','#739d9b'], panel: '7, 31, 42'
    },
    aurora: {
      label: 'Северное сияние', themeColor: '#091526', accent: '#75e0bf', bright: '#d8ffe9', soft: '#b1e9c4',
      stars: ['#f3fff7','#78f0c4','#c4f3a6','#8acde9','#f0e6ff'], depth: ['#68c9b1','#9ee8bd','#c6d8f2'],
      scene: ['#132c3a','#091526','#171638','rgba(23,145,119,.32)','rgba(90,67,157,.3)'], aurora: ['#136d63','#3bba91','#8974cf'],
      horizon: 'rgba(88,202,158,.22)', grain: 'rgba(210,255,235,.7)', text: ['#e8fff4','#abd4c5','#7faaa5'], panel: '11, 27, 42'
    },
    amethyst: {
      label: 'Аметист', themeColor: '#170f29', accent: '#b998f5', bright: '#f0e4ff', soft: '#cbb8f1',
      stars: ['#fbf3ff','#c49cff','#e0c6ff','#9e83e8','#fff0e8'], depth: ['#9f83d6','#c7a9ed','#e8d8ff'],
      scene: ['#2b1744','#170f29','#1b1233','rgba(110,65,165,.35)','rgba(69,49,130,.34)'], aurora: ['#63388e','#9b61c7','#d3a4e8'],
      horizon: 'rgba(159,116,221,.24)', grain: 'rgba(237,221,255,.7)', text: ['#f2eaff','#c3b2d8','#9b8ab4'], panel: '30, 19, 49'
    },
    nebula: {
      label: 'Туманность', themeColor: '#100d28', accent: '#dc91f2', bright: '#ffe3ff', soft: '#b4a6f5',
      stars: ['#fff4ff','#ec9ff1','#b7a6ff','#ffb9d6','#e1dcff'], depth: ['#9a87e5','#d09de9','#f1c7ef'],
      scene: ['#281342','#100d28','#171536','rgba(130,55,149,.36)','rgba(48,72,150,.34)'], aurora: ['#62327f','#a84caa','#6377d7'],
      horizon: 'rgba(199,112,220,.24)', grain: 'rgba(238,218,255,.68)', text: ['#f4edff','#c2b5dc','#9389b8'], panel: '24, 17, 48'
    },
    emerald: {
      label: 'Изумрудный лес', themeColor: '#0b1b16', accent: '#78cf9c', bright: '#e0ffe8', soft: '#a8dfb6',
      stars: ['#f2fff4','#8fe0a4','#c5f2b7','#5caf8f','#f5f6d9'], depth: ['#579c7c','#9bcf9b','#d3e8c3'],
      scene: ['#17392b','#0b1b16','#10251c','rgba(41,120,78,.36)','rgba(31,86,67,.32)'], aurora: ['#1b6544','#3d9c63','#a4c86f'],
      horizon: 'rgba(89,174,113,.24)', grain: 'rgba(213,255,222,.68)', text: ['#e7f8e9','#b0cfb4','#829f89'], panel: '15, 39, 29'
    },
    sakura: {
      label: 'Сакура', themeColor: '#21111e', accent: '#ef9fbd', bright: '#ffe8f0', soft: '#f3c1d3',
      stars: ['#fff4f7','#ffb3cc','#f9d0df','#d88fb9','#fff0d6'], depth: ['#d58eaf','#efb4c9','#ffe0e8'],
      scene: ['#3a1b31','#21111e','#28152a','rgba(151,69,116,.34)','rgba(102,55,113,.32)'], aurora: ['#873c69','#c76a91','#efaeae'],
      horizon: 'rgba(226,131,166,.24)', grain: 'rgba(255,223,237,.7)', text: ['#fff0f5','#d8b4c5','#b18ca2'], panel: '42, 21, 38'
    },
    crimson: {
      label: 'Рубиновая ночь', themeColor: '#210d18', accent: '#f06f88', bright: '#ffe0e6', soft: '#e9a5b1',
      stars: ['#fff0f2','#ff8799','#ffc0c8','#dc6177','#ffe6cf'], depth: ['#b84c68','#e58a9a','#ffd0d8'],
      scene: ['#3b1425','#210d18','#2a101d','rgba(145,39,72,.38)','rgba(99,28,57,.34)'], aurora: ['#80243e','#bd3b5a','#e97880'],
      horizon: 'rgba(222,70,104,.25)', grain: 'rgba(255,211,222,.7)', text: ['#ffedf1','#d4a7b3','#ad8190'], panel: '42, 15, 28'
    },
    lavender: {
      label: 'Лавандовый сумрак', themeColor: '#17172a', accent: '#aaa8ed', bright: '#f0efff', soft: '#c4c5f3',
      stars: ['#fbfaff','#b5b5fa','#d8d6ff','#9a9edb','#f8e8ff'], depth: ['#898cc8','#b9b8ed','#dedaff'],
      scene: ['#292947','#17172a','#1c2038','rgba(90,89,158,.34)','rgba(57,87,143,.3)'], aurora: ['#494a91','#7778bd','#b7a6e7'],
      horizon: 'rgba(147,145,220,.23)', grain: 'rgba(229,228,255,.7)', text: ['#eeefff','#b9bfdc','#8e96b7'], panel: '27, 28, 49'
    },
    midnight: {
      label: 'Лунная ночь', themeColor: '#111820', accent: '#b9c9d9', bright: '#f5fbff', soft: '#c6d7e5',
      stars: ['#ffffff','#d6e7f5','#b2c8df','#8ca4bd','#f4f7ff'], depth: ['#869eb5','#b8cad9','#f1f5fa'],
      scene: ['#263647','#111820','#182331','rgba(89,119,151,.3)','rgba(47,70,98,.3)'], aurora: ['#3c536b','#748ea8','#c1d2e3'],
      horizon: 'rgba(155,183,210,.2)', grain: 'rgba(230,242,255,.68)', text: ['#edf3fa','#bbc8d7','#8999aa'], panel: '25, 34, 46'
    },
    jade: {
      label: 'Нефрит', themeColor: '#091c1b', accent: '#65d6c1', bright: '#d8fff5', soft: '#9be7d2',
      stars: ['#f0fffb','#70e7cd','#b8f3d9','#55b5a9','#e0f5ff'], depth: ['#4ea99b','#8bd6c2','#d2f6e9'],
      scene: ['#123a35','#091c1b','#102b2a','rgba(25,130,112,.36)','rgba(33,84,99,.32)'], aurora: ['#0d6559','#299d85','#70c7a8'],
      horizon: 'rgba(69,190,160,.23)', grain: 'rgba(205,255,241,.7)', text: ['#e4fbf5','#a9d3c9','#7ea79e'], panel: '12, 39, 37'
    },
    copper: {
      label: 'Медный закат', themeColor: '#21120d', accent: '#db8b62', bright: '#ffe6d2', soft: '#e8b29a',
      stars: ['#fff4e9','#f2a276','#ffd0a8','#c87552','#fff0d4'], depth: ['#bd7554','#e4a17b','#f5d0a9'],
      scene: ['#3a2018','#21120d','#2b1710','rgba(154,77,48,.36)','rgba(111,53,40,.34)'], aurora: ['#813f2d','#bd6946','#e0a16d'],
      horizon: 'rgba(216,124,79,.24)', grain: 'rgba(255,225,203,.7)', text: ['#fff0e5','#d2b09c','#a88a78'], panel: '40, 23, 17'
    },
    solar: {
      label: 'Солнечная вспышка', themeColor: '#211507', accent: '#ffb52e', bright: '#fff1a8', soft: '#ffd36b',
      stars: ['#fffbe5','#ffd34f','#ff9f43','#ffe7a1','#fff1ca'], depth: ['#d68d32','#f4bd4f','#fff0a9'],
      scene: ['#432508','#211507','#301907','rgba(201,103,20,.4)','rgba(135,67,13,.34)'], aurora: ['#91420d','#e47b1e','#ffca50'],
      horizon: 'rgba(255,163,42,.27)', grain: 'rgba(255,232,174,.72)', text: ['#fff3d5','#d8b889','#b38d5d'], panel: '48, 27, 8'
    },
    monochrome: {
      label: 'Чёрное серебро', themeColor: '#111316', accent: '#b9c2cc', bright: '#ffffff', soft: '#d6dce3',
      stars: ['#ffffff','#d5dce5','#aeb9c7','#e9edf2','#8c9aaa'], depth: ['#788797','#b4c0cc','#eff3f7'],
      scene: ['#29313a','#111316','#191e24','rgba(117,137,158,.28)','rgba(65,76,91,.3)'], aurora: ['#46515f','#8795a5','#d8e0e8'],
      horizon: 'rgba(177,193,209,.18)', grain: 'rgba(230,237,245,.58)', text: ['#f0f3f6','#b8c1cb','#8d98a5'], panel: '23, 27, 32'
    },
    coral: {
      label: 'Коралловый риф', themeColor: '#101e25', accent: '#ff8e78', bright: '#ffe2bd', soft: '#75d9cb',
      stars: ['#fff2dc','#ff9d87','#79e0cf','#ffd19a','#b6f5ec'], depth: ['#df806e','#68bdb3','#ffe0b2'],
      scene: ['#24434b','#101e25','#172d38','rgba(211,100,83,.3)','rgba(29,139,133,.28)'], aurora: ['#a34e52','#e47c70','#62bcb2'],
      horizon: 'rgba(255,131,111,.21)', grain: 'rgba(255,226,206,.64)', text: ['#f2f7ef','#bad0cc','#91aaa9'], panel: '21, 42, 48'
    },
    ultraviolet: {
      label: 'Ультрафиолет', themeColor: '#100c20', accent: '#9b78ff', bright: '#f3eaff', soft: '#6ee4ff',
      stars: ['#fff7ff','#b48cff','#76ddff','#e1a4ff','#c4c8ff'], depth: ['#7664cf','#8ec9ee','#d6a6e7'],
      scene: ['#25164b','#100c20','#101b39','rgba(123,66,196,.34)','rgba(36,117,180,.3)'], aurora: ['#5b2c9b','#7654d3','#39b6db'],
      horizon: 'rgba(143,111,255,.22)', grain: 'rgba(230,220,255,.66)', text: ['#f0eaff','#bcb0dc','#9287b3'], panel: '24, 18, 45'
    },
    desert: {
      label: 'Пустынные сумерки', themeColor: '#1c1a13', accent: '#c9a56c', bright: '#f8e2b2', soft: '#b6ad78',
      stars: ['#fff5dc','#e3c184','#c0b17b','#f5d7a0','#f4e9c8'], depth: ['#aa8955','#cdb47d','#f0ddb0'],
      scene: ['#383021','#1c1a13','#252317','rgba(146,111,61,.29)','rgba(95,102,65,.26)'], aurora: ['#79603a','#ae8c57','#b6a66d'],
      horizon: 'rgba(192,158,99,.2)', grain: 'rgba(244,224,184,.62)', text: ['#f4ecd9','#c8bda2','#9f957d'], panel: '38, 35, 25'
    }
  }).map(([id, config]) => [id, createPalette(config)]));

                                                                                          
  let activePalette = 'nebula';
  if (debugEnabled) {
    try {
      const savedPalette = window.localStorage.getItem('after-midnight-palette');
      if (savedPalette && PALETTES[savedPalette]) activePalette = savedPalette;
      else if (savedPalette) window.localStorage.setItem('after-midnight-palette', 'nebula');
    } catch (_) {                                                         }
  }
  const getPalette = () => PALETTES[activePalette] || PALETTES.nebula;
  function applyPaletteTheme() {
    const palette = getPalette();
    Object.entries(palette.css).forEach(([property, value]) => {
      document.body.style.setProperty(property, value);
    });
    document.documentElement.style.setProperty('--night', palette.themeColor);
    document.documentElement.style.backgroundColor = palette.themeColor;
    if (ui.paletteSelect) ui.paletteSelect.value = activePalette;
  }
  let selectedExplosionEffect = 'supernova';
  try {
                                                                                                
    const savedEffect = window.localStorage.getItem('after-midnight-explosion');
    if (replayAvailableYear === new Date().getFullYear() && CELEBRATION_EXPLOSION_TYPES.includes(savedEffect)) selectedExplosionEffect = savedEffect;
  } catch (_) {                                                               }
  activeExplosionEffect = selectedExplosionEffect;

  function nowTime() {
    if (debugClockBase === null) return Date.now();
    return debugClockBase + (Date.now() - debugClockRealStart) * debugClockRate;
  }

  function getRenderViewport() {
    const layoutWidth = Math.max(1, document.documentElement.clientWidth || window.innerWidth);
    const visualHeight = window.visualViewport && window.visualViewport.height
      ? window.visualViewport.height
      : (document.documentElement.clientHeight || window.innerHeight);
    if (mobilePreviewEnabled) {
      return {
        width: Math.min(390, Math.max(240, layoutWidth - 32)),
        height: Math.min(844, Math.max(360, visualHeight - 32))
      };
    }
    return { width: layoutWidth, height: Math.max(1, visualHeight) };
  }

  function getAreaFactor() {
                                                                                              
    const viewportRatio = Math.sqrt((width * height) / (1440 * 900));
    return mobileMode ? clamp(viewportRatio, 0.62, 0.92) : clamp(viewportRatio, 0.58, 1.12);
  }

  function getActiveParticleLimitSetting() {
    return mobileMode ? mobileParticleLimit : desktopParticleLimit;
  }

  function setActiveParticleLimitSetting(value) {
    if (mobileMode) mobileParticleLimit = clamp(Math.round(value), 100, 1200);
    else desktopParticleLimit = clamp(Math.round(value), 120, 3000);
  }

  function getParticleLimit() {
    const areaFactor = getAreaFactor();
    const baseLimit = getActiveParticleLimitSetting();
    const regularLimit = Math.max(mobileMode ? 80 : 90, Math.round(baseLimit * areaFactor * qualityScale));

                                                                                
                                                                            
                                                  
    if (celebrationStarted) {
      const readableFloor = mobileMode ? 460 : 600;
      const qualityRatio = clamp(qualityScale / baseQuality, 0.72, 1);
      return Math.min(baseLimit, Math.max(regularLimit, Math.round(readableFloor * qualityRatio)));
    }
    return regularLimit;
  }

                                                                                                     
  function buildStarSprites() {
    starSprites = getPalette().desktop.map((color, index) => {
      const sprite = document.createElement('canvas');
      sprite.width = 64;
      sprite.height = 64;
      const spriteCtx = sprite.getContext('2d');
      const cx = 32;
      const cy = 32;

                                                 
      const halo = spriteCtx.createRadialGradient(cx, cy, 0, cx, cy, 30);
      halo.addColorStop(0, 'rgba(255,255,255,1)');
      halo.addColorStop(0.07, color);
      halo.addColorStop(0.19, `${color}dd`);
      halo.addColorStop(0.43, `${color}65`);
      halo.addColorStop(1, `${color}00`);
      spriteCtx.fillStyle = halo;
      spriteCtx.fillRect(0, 0, 64, 64);

                                                                          
      const rayWidth = index === 2 || index === 4 ? 2.3 : 1.55;
      const verticalRay = spriteCtx.createLinearGradient(32, 3, 32, 61);
      verticalRay.addColorStop(0, `${color}00`);
      verticalRay.addColorStop(0.38, `${color}bb`);
      verticalRay.addColorStop(0.5, '#ffffff');
      verticalRay.addColorStop(0.62, `${color}bb`);
      verticalRay.addColorStop(1, `${color}00`);
      spriteCtx.strokeStyle = verticalRay;
      spriteCtx.lineCap = 'round';
      spriteCtx.lineWidth = rayWidth;
      spriteCtx.beginPath();
      spriteCtx.moveTo(32, 4);
      spriteCtx.lineTo(32, 60);
      spriteCtx.stroke();

      const horizontalRay = spriteCtx.createLinearGradient(3, 32, 61, 32);
      horizontalRay.addColorStop(0, `${color}00`);
      horizontalRay.addColorStop(0.38, `${color}bb`);
      horizontalRay.addColorStop(0.5, '#ffffff');
      horizontalRay.addColorStop(0.62, `${color}bb`);
      horizontalRay.addColorStop(1, `${color}00`);
      spriteCtx.strokeStyle = horizontalRay;
      spriteCtx.beginPath();
      spriteCtx.moveTo(4, 32);
      spriteCtx.lineTo(60, 32);
      spriteCtx.stroke();

                                                                                               
      spriteCtx.globalAlpha = index === 2 || index === 4 ? 0.82 : 0.48;
      spriteCtx.strokeStyle = '#fff8e7';
      spriteCtx.lineWidth = 1.05;
      spriteCtx.beginPath();
      spriteCtx.moveTo(14, 14);
      spriteCtx.lineTo(50, 50);
      spriteCtx.moveTo(50, 14);
      spriteCtx.lineTo(14, 50);
      spriteCtx.stroke();
      spriteCtx.globalAlpha = 1;

                                    
      spriteCtx.fillStyle = '#ffffff';
      spriteCtx.shadowColor = color;
      spriteCtx.shadowBlur = 0;                                                
      spriteCtx.beginPath();
      spriteCtx.moveTo(32, 24);
      spriteCtx.lineTo(36, 32);
      spriteCtx.lineTo(32, 40);
      spriteCtx.lineTo(28, 32);
      spriteCtx.closePath();
      spriteCtx.fill();
      return sprite;
    });
  }

                                                                              
                                                                              
  function buildDesktopGlyphStarSprites() {
    desktopGlyphStarSprites = getPalette().desktop.map((color, index) => {
      const sprite = document.createElement('canvas');
      sprite.width = 48;
      sprite.height = 48;
      const spriteCtx = sprite.getContext('2d');
      const cx = 24;
      const cy = 24;

      const halo = spriteCtx.createRadialGradient(cx, cy, 0, cx, cy, 18.5);
      halo.addColorStop(0, 'rgba(255,255,255,1)');
      halo.addColorStop(0.12, 'rgba(255,255,255,1)');
      halo.addColorStop(0.27, `${color}ff`);
      halo.addColorStop(0.53, `${color}b8`);
      halo.addColorStop(0.82, `${color}42`);
      halo.addColorStop(1, `${color}00`);
      spriteCtx.fillStyle = halo;
      spriteCtx.fillRect(0, 0, 48, 48);

                                                                             
      spriteCtx.save();
      spriteCtx.strokeStyle = color;
      spriteCtx.lineCap = 'round';
      spriteCtx.lineWidth = index === 2 || index === 4 ? 3.3 : 2.9;
      spriteCtx.shadowColor = color;
      spriteCtx.shadowBlur = 5.2;
      spriteCtx.beginPath();
      spriteCtx.moveTo(cx, 4);
      spriteCtx.lineTo(cx, 44);
      spriteCtx.moveTo(4, cy);
      spriteCtx.lineTo(44, cy);
      spriteCtx.stroke();
      spriteCtx.restore();

                                                                                
      spriteCtx.strokeStyle = 'rgba(255,255,255,1)';
      spriteCtx.lineCap = 'round';
      spriteCtx.lineWidth = 1.12;
      spriteCtx.beginPath();
      spriteCtx.moveTo(cx, 7);
      spriteCtx.lineTo(cx, 41);
      spriteCtx.moveTo(7, cy);
      spriteCtx.lineTo(41, cy);
      spriteCtx.stroke();

      spriteCtx.globalAlpha = 0.56;
      spriteCtx.strokeStyle = '#ffffff';
      spriteCtx.lineWidth = 0.85;
      spriteCtx.beginPath();
      spriteCtx.moveTo(12, 12);
      spriteCtx.lineTo(36, 36);
      spriteCtx.moveTo(36, 12);
      spriteCtx.lineTo(12, 36);
      spriteCtx.stroke();
      spriteCtx.globalAlpha = 1;

      const core = spriteCtx.createRadialGradient(cx, cy, 0, cx, cy, 7.2);
      core.addColorStop(0, '#ffffff');
      core.addColorStop(0.44, 'rgba(255,255,255,1)');
      core.addColorStop(0.76, `${color}ff`);
      core.addColorStop(1, `${color}00`);
      spriteCtx.fillStyle = core;
      spriteCtx.beginPath();
      spriteCtx.arc(cx, cy, 7.2, 0, Math.PI * 2);
      spriteCtx.fill();
      spriteCtx.fillStyle = '#ffffff';
      spriteCtx.beginPath();
      spriteCtx.arc(cx, cy, index === 2 || index === 4 ? 4.7 : 4.35, 0, Math.PI * 2);
      spriteCtx.fill();
      return sprite;
    });
  }

                                                                         
  function buildMobileStarSprites() {
    mobileStarSprites = getPalette().mobile.map((color) => {
      const sprite = document.createElement('canvas');
      sprite.width = 32;
      sprite.height = 32;
      const spriteCtx = sprite.getContext('2d');
      const glow = spriteCtx.createRadialGradient(16, 16, 0, 16, 16, 15);
      glow.addColorStop(0, 'rgba(255,255,255,.98)');
      glow.addColorStop(.16, `${color}dd`);
      glow.addColorStop(.42, `${color}55`);
      glow.addColorStop(1, `${color}00`);
      spriteCtx.fillStyle = glow;
      spriteCtx.fillRect(0, 0, 32, 32);

      spriteCtx.strokeStyle = color;
      spriteCtx.lineCap = 'round';
      spriteCtx.lineWidth = 1.55;
      spriteCtx.globalAlpha = .78;
      spriteCtx.beginPath();
      spriteCtx.moveTo(16, 3);
      spriteCtx.lineTo(16, 29);
      spriteCtx.moveTo(3, 16);
      spriteCtx.lineTo(29, 16);
      spriteCtx.stroke();
      spriteCtx.globalAlpha = 1;

      spriteCtx.fillStyle = '#ffffff';
      spriteCtx.beginPath();
      spriteCtx.arc(16, 16, 2.7, 0, Math.PI * 2);
      spriteCtx.fill();
      return sprite;
    });

                                                                              
                                                                              
    mobileGlyphStarSprites = getPalette().mobile.map((color) => {
      const sprite = document.createElement('canvas');
      sprite.width = 32;
      sprite.height = 32;
      const spriteCtx = sprite.getContext('2d');
      const glow = spriteCtx.createRadialGradient(16, 16, 0, 16, 16, 11.8);
      glow.addColorStop(0, 'rgba(255,255,255,1)');
      glow.addColorStop(.18, 'rgba(255,255,255,1)');
      glow.addColorStop(.36, `${color}ff`);
      glow.addColorStop(.62, `${color}a0`);
      glow.addColorStop(1, `${color}00`);
      spriteCtx.fillStyle = glow;
      spriteCtx.fillRect(0, 0, 32, 32);

                                                                                     
      spriteCtx.save();
      spriteCtx.strokeStyle = color;
      spriteCtx.lineCap = 'round';
      spriteCtx.lineWidth = 3.6;
      spriteCtx.shadowColor = color;
      spriteCtx.shadowBlur = 4.0;
      spriteCtx.beginPath();
      spriteCtx.moveTo(16, 4);
      spriteCtx.lineTo(16, 28);
      spriteCtx.moveTo(4, 16);
      spriteCtx.lineTo(28, 16);
      spriteCtx.stroke();
      spriteCtx.restore();

                                                                                             
      spriteCtx.strokeStyle = 'rgba(255,255,255,1)';
      spriteCtx.lineCap = 'round';
      spriteCtx.lineWidth = 1.25;
      spriteCtx.beginPath();
      spriteCtx.moveTo(16, 7);
      spriteCtx.lineTo(16, 25);
      spriteCtx.moveTo(7, 16);
      spriteCtx.lineTo(25, 16);
      spriteCtx.stroke();

      const core = spriteCtx.createRadialGradient(16, 16, 0, 16, 16, 6.2);
      core.addColorStop(0, '#ffffff');
      core.addColorStop(.58, 'rgba(255,255,255,1)');
      core.addColorStop(.84, `${color}ff`);
      core.addColorStop(1, `${color}00`);
      spriteCtx.fillStyle = core;
      spriteCtx.beginPath();
      spriteCtx.arc(16, 16, 6.2, 0, Math.PI * 2);
      spriteCtx.fill();
      spriteCtx.fillStyle = '#ffffff';
      spriteCtx.beginPath();
      spriteCtx.arc(16, 16, 5.0, 0, Math.PI * 2);
      spriteCtx.fill();
      return sprite;
    });
  }

  function buildPersonalStarSprites() {
    const makeSprite = (size, mobile) => {
      const sprite = document.createElement('canvas');
      sprite.width = size;
      sprite.height = size;
      const spriteCtx = sprite.getContext('2d');
      const center = size / 2;
      const color = getPalette().personal;
      const halo = spriteCtx.createRadialGradient(center, center, 0, center, center, size * 0.48);
      halo.addColorStop(0, '#ffffff');
      halo.addColorStop(0.14, `${color}ff`);
      halo.addColorStop(0.36, `${color}aa`);
      halo.addColorStop(1, `${color}00`);
      spriteCtx.fillStyle = halo;
      spriteCtx.fillRect(0, 0, size, size);
      spriteCtx.strokeStyle = color;
      spriteCtx.lineCap = 'round';
      spriteCtx.lineWidth = mobile ? 1.9 : 2.2;
      spriteCtx.beginPath();
      spriteCtx.moveTo(center, size * 0.1);
      spriteCtx.lineTo(center, size * 0.9);
      spriteCtx.moveTo(size * 0.1, center);
      spriteCtx.lineTo(size * 0.9, center);
      if (!mobile) {
        spriteCtx.moveTo(size * 0.27, size * 0.27);
        spriteCtx.lineTo(size * 0.73, size * 0.73);
        spriteCtx.moveTo(size * 0.73, size * 0.27);
        spriteCtx.lineTo(size * 0.27, size * 0.73);
      }
      spriteCtx.stroke();
      spriteCtx.fillStyle = '#ffffff';
      spriteCtx.beginPath();
      spriteCtx.arc(center, center, mobile ? 3 : 4, 0, Math.PI * 2);
      spriteCtx.fill();
      return sprite;
    };
    personalStarSprites = { desktop: makeSprite(64, false), mobile: makeSprite(40, true) };
  }

  function makeParticle(x = random(0, width), y = random(0, height)) {
    const roll = Math.random();
    const spriteIndex = roll < 0.1 ? 2 + Math.floor(Math.random() * 3) : Math.floor(Math.random() * 2);
    const brightFlare = Math.random() < 0.12;
    const particle = {
      x,
      y,
      vx: random(-0.045, 0.045),
      vy: random(-0.04, 0.04),
      brightFlare,
      isPersonalStar: false,
      alpha: random(0.72, 1),
      phase: random(0, Math.PI * 2),
      twinkleSpeed: random(0.65, 1.45),
      spriteIndex,
      targetX: null,
      targetY: null,
      isGlyphStar: false,
      ambientTargetX: null,
      ambientTargetY: null,
      swirlAngle: random(0, Math.PI * 2),
      swirlRadius: 0,
      swirlBaseRadius: 0,
      swirlSpeed: random(0.003, 0.018),
      swirlDirection: Math.random() < 0.22 ? -1 : 1,
      swirlWobble: random(7, 34),
      swirlPhase: random(0, Math.PI * 2),
      swirlMinRadius: random(7, 22),
      burstVX: 0,
      burstVY: 0,
      interactionVX: 0,
      interactionVY: 0,
      warpVX: 0,
      warpVY: 0,
      warpBoost: 0,
      pointerOffsetX: 0,
      pointerOffsetY: 0,
      burstDrag: random(0.982, 0.993),
      previousX: x,
      previousY: y,
      phraseStartX: null,
      phraseStartY: null,
      phraseDelay: 0,
      phraseArcAngle: 0,
      phraseArcRadius: 0,
      burstAngle: 0,
      burstStartRadius: 0,
      burstTargetRadius: 0
    };
    applyParticleSizing(particle);
    return particle;
  }

  function placeParticleOnOrbit(particle, randomizeMotion = false) {
    const centerX = width / 2;
    const centerY = height / 2;
    particle.swirlAngle = Math.atan2((particle.y - centerY) / 0.72, particle.x - centerX);
    particle.swirlRadius = Math.hypot(particle.x - centerX, (particle.y - centerY) / 0.72);
    particle.swirlBaseRadius = Math.max(18, particle.swirlRadius);
    if (randomizeMotion) {
      particle.swirlSpeed = random(0.0028, 0.017);
      if (Math.random() < 0.17) particle.swirlSpeed *= random(1.2, 1.55);
      particle.swirlDirection = Math.random() < 0.2 ? -1 : 1;
      particle.swirlWobble = random(7, 34);
      particle.swirlPhase = random(0, Math.PI * 2);
      particle.swirlMinRadius = random(7, 22);
    }
  }

  function initializeBurstParticle(particle) {
    const centerX = width / 2;
    const centerY = height / 2;
    let dx = particle.x - centerX;
    let dy = particle.y - centerY;
    if (Math.hypot(dx, dy) < 8) {
      const fallbackAngle = random(0, Math.PI * 2);
      dx = Math.cos(fallbackAngle);
      dy = Math.sin(fallbackAngle);
    }
    const radius = Math.max(1, Math.hypot(dx, dy));
    const radialAngle = Math.atan2(dy, dx);
    const radialX = dx / radius;
    const radialY = dy / radius;
    const tangentDirection = activeExplosionDirection;
    const tangentX = -radialY * tangentDirection;
    const tangentY = radialX * tangentDirection;
    const speed = mobileMode ? random(4.2, 8.2) : random(5.5, 10.8);

    particle.burstAngle = radialAngle + random(-0.025, 0.025);
    particle.burstStartRadius = radius;
    particle.burstTargetRadius = Math.min(width, height) * random(0.3, 0.52);

    if (activeExplosionEffect === 'spiral') {
                                                                                   
      const radialSpeed = speed * random(0.58, 0.76);
      const tangentSpeed = speed * random(0.58, 0.82);
      particle.burstVX = radialX * radialSpeed + tangentX * tangentSpeed;
      particle.burstVY = radialY * radialSpeed + tangentY * tangentSpeed;
    } else if (activeExplosionEffect === 'ring') {
                                                                                          
      const direction = particle.burstTargetRadius >= radius ? 1 : -1;
      const radialSpeed = Math.abs(particle.burstTargetRadius - radius) / (CELEBRATION_BURST_MS / 16.67);
      particle.burstVX = radialX * radialSpeed * direction + tangentX * 0.18;
      particle.burstVY = radialY * radialSpeed * direction + tangentY * 0.18;
    } else {
                                                                       
      const angle = radialAngle + random(-0.22, 0.22);
      particle.burstVX = Math.cos(angle) * speed + random(-0.8, 0.8);
      particle.burstVY = Math.sin(angle) * speed + random(-0.8, 0.8);
    }

    particle.burstDrag = random(0.982, 0.993);
    particle.previousX = particle.x;
    particle.previousY = particle.y;
  }

  function applyParticleSizing(particle) {
    if (mobileMode) {
      particle.size = particle.brightFlare ? random(7, 9) : random(4.5, 6.2);
                                                                             
      particle.formSize = particle.brightFlare ? random(5.9, 6.3) : random(5.0, 5.5);
    } else {
      particle.size = particle.brightFlare ? random(13, 17) : random(8, 12);
                                                                                       
      particle.formSize = particle.brightFlare ? random(8.8, 9.4) : random(7.5, 8.2);
    }
  }

  function refreshParticleSizing() {
    for (const particle of particles) applyParticleSizing(particle);
  }

                                                                               
                                                                      
  function resizeLayer(layer, layerCtx) {
    if (!layer || !layerCtx) return;
    const pixelWidth = Math.max(1, Math.round(width * dpr));
    const pixelHeight = Math.max(1, Math.round(height * dpr));
    if (layer.width !== pixelWidth) layer.width = pixelWidth;
    if (layer.height !== pixelHeight) layer.height = pixelHeight;
    layer.style.width = `${width}px`;
    layer.style.height = `${height}px`;
    layerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function applyCanvasResolution(force = false) {
    if (!canvas || !ctx) return false;
    const deviceCap = lowEndDevice ? 1.15 : 1.45;
    const qualityRatio = clamp(qualityScale / baseQuality, 0.45, 1);
                                                                              
                                                                                                
    const nextDpr = Math.min(window.devicePixelRatio || 1, deviceCap) * Math.max(0.68, Math.sqrt(qualityRatio));
    if (!force && Math.abs(nextDpr - dpr) < 0.035) return false;
    dpr = nextDpr;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    resizeLayer(ui.skyCanvas, skyCtx);
    resizeLayer(ui.trailsCanvas, trailsCtx);
    return true;
  }

  function resetFrameStats() {
    fpsFrames = 0;
    fpsWindowStart = 0;
    lastFrame = 0;
    lastPaint = 0;
  }

  function resizeCanvas() {
    const oldWidth = width || window.innerWidth;
    const oldHeight = height || window.innerHeight;
    const viewport = getRenderViewport();
    width = Math.max(1, viewport.width);
    height = Math.max(1, viewport.height);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    applyCanvasResolution(true);
    clearMotionTrails();
    if (!depthStars.length) buildDepthStars();

    if (particles.length) {
      const scaleX = width / oldWidth;
      const scaleY = height / oldHeight;
      for (const particle of particles) {
        particle.x *= scaleX;
        particle.y *= scaleY;
      }
    }
    if (celebrationStarted && celebrationPhase === 'gather' && phraseIndex >= 0) createTextTargets(getCelebrationPhrase());
    else if (!celebrationStarted && starCountdownNumber !== null) createCountdownNumberTargets(starCountdownNumber);
    else if (finalMinuteStarted && !celebrationStarted) {
      for (const particle of particles) placeParticleOnOrbit(particle, false);
    }
    renderFrame(performance.now(), 1);
    updateDebugPanel(true);
  }

  function desiredParticleCount() {
    const currentTime = nowTime();
    const remaining = Math.max(0, targetTime - currentTime);
    const elapsedRatio = clamp((currentTime - cycleStart) / cycleDuration, 0, 1);
    const gradualGrowth = Math.pow(elapsedRatio, 1.62);
    const lastDaysBoost = remaining < 14 * 86400000
      ? 0.12 * Math.pow(1 - remaining / (14 * 86400000), 2.2)
      : 0;
    const minCount = Math.round((mobileMode ? 38 : 65) * getAreaFactor() * qualityScale);
    const maxCount = getParticleLimit();
    return Math.round(minCount + (maxCount - minCount) * clamp(gradualGrowth + lastDaysBoost, 0, 1));
  }

  function getPersonalStarCount() {
    const localCount = particles.reduce((count, particle) => count + (particle.isPersonalStar ? 1 : 0), 0);
    return Math.min(MAX_PERSONAL_STARS, localCount);
  }

  function updatePersonalStarCounter() {
    if (!ui.personalStarCount) return;
    const count = getPersonalStarCount();
    ui.personalStarCount.textContent = `${count}/${MAX_PERSONAL_STARS} ✦`;
    ui.personalStarCount.setAttribute('aria-label', `Личные звёзды: ${count} из ${MAX_PERSONAL_STARS}`);
    ui.personalStarCount.title = count >= MAX_PERSONAL_STARS
      ? 'Все три именные звёзды уже зажжены'
      : `Можно зажечь ещё ${MAX_PERSONAL_STARS - count} именные звёзды`;
    ui.personalStarCount.classList.toggle('is-full', count >= MAX_PERSONAL_STARS);
    if (ui.interactionHint && !reduceMotion) {
      if (count >= MAX_PERSONAL_STARS) {
        ui.interactionHint.textContent = 'ТРИ ИМЕННЫЕ ЗВЕЗДЫ УЖЕ ЗАЖЖЕНЫ · НАВЕДИ, ЧТОБЫ УВИДЕТЬ ИМЯ';
      } else {
        ui.interactionHint.textContent = mobileMode
          ? `КОСНИСЬ: ИМЕННАЯ ЗВЕЗДА · КОСНИСЬ ЕЁ, ЧТОБЫ УВИДЕТЬ ИМЯ · ${count}/${MAX_PERSONAL_STARS}`
          : `КЛИК: ИМЕННАЯ ЗВЕЗДА · НАВЕДИ, ЧТОБЫ УВИДЕТЬ ИМЯ · ${count}/${MAX_PERSONAL_STARS}`;
      }
    }
  }

  function maintainDensity(force = false) {
    const baseTargetCount = celebrationStarted ? getParticleLimit() : desiredParticleCount();
    const targetCount = baseTargetCount + getPersonalStarCount();
    const previousCount = particles.length;
    if (targetCount > particles.length) {
                                                                                         
      const difference = targetCount - particles.length;
      const addCount = force ? difference : Math.min(difference, Math.max(6, Math.ceil(difference * 0.3)));
      for (let i = 0; i < addCount; i += 1) {
        const isBursting = celebrationStarted && (celebrationPhase === 'burst' || celebrationPhase === 'final-burst');
                                                                                  
                                                                            
        const particle = isBursting
          ? makeParticle(width / 2 + random(-3, 3), height / 2 + random(-3, 3))
          : makeParticle();
        if (finalMinuteStarted && !celebrationStarted && starCountdownNumber === null) {
          placeParticleOnOrbit(particle, false);
        } else if (isBursting) {
          initializeBurstParticle(particle);
        }
        particles.push(particle);
      }
    } else if (targetCount < particles.length) {
                                                                                      
      while (particles.length > targetCount) {
        let removableIndex = -1;
        for (let index = particles.length - 1; index >= 0; index -= 1) {
          if (!particles[index].isPersonalStar) { removableIndex = index; break; }
        }
        if (removableIndex < 0) break;
        particles.splice(removableIndex, 1);
      }
    }

    if (particles.length !== previousCount) {
      if (celebrationStarted && celebrationPhase === 'gather' && phraseIndex >= 0) {
        createTextTargets(getCelebrationPhrase());
      } else if (!celebrationStarted && starCountdownNumber !== null) {
        createCountdownNumberTargets(starCountdownNumber);
      }
    }

    if (!celebrationStarted && !finalMinuteStarted) {
      if (targetCount < 220) ui.skyCaption.textContent = 'ПЕРВЫЕ ЗВЁЗДЫ ЗАЖИГАЮТСЯ';
      else if (targetCount < 440) ui.skyCaption.textContent = 'НЕБО НАПОЛНЯЕТСЯ ЖЕЛАНИЯМИ';
      else if (targetCount < 650) ui.skyCaption.textContent = 'КАЖДУЮ НОЧЬ ВСЁ БОЛЬШЕ СВЕТА';
      else ui.skyCaption.textContent = 'ВСЁ ГОТОВО К ВОЛШЕБСТВУ';
    }
    updatePersonalStarCounter();
    return targetCount;
  }

  function getCelebrationPhrase(index = phraseIndex) {
    const rawPhrase = CELEBRATION_PHRASES[index] || CELEBRATION_PHRASES[0] || 'С НОВЫМ ГОДОМ!';
    const phraseYear = demoShowMode && replayDemoYear ? replayDemoYear : targetYear;
    return rawPhrase.replaceAll('{YEAR}', String(phraseYear));
  }

  function wrapPhrase(text, maxWidth, fontSize, textCtx) {
    const words = text.trim().split(/\s+/);
    const lines = [];
    let line = '';

    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && textCtx.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function assignParticleTargets(points, keepExtrasVisible = false, edgeDefinitions = [], glyphGroups = []) {
    targetPoints = [];
    constellationEdges = [];
    const glyphCount = Math.min(points.length, particles.length);
    const pointToParticle = new Map();
    const selectedPointIndexes = [];
    for (let i = 0; i < glyphCount; i += 1) {
      const pointIndex = Math.min(points.length - 1, Math.floor((i + 0.5) * points.length / glyphCount));
      targetPoints.push(points[pointIndex]);
      selectedPointIndexes.push(pointIndex);
    }

                                                                               
                                                                                   
    const personalOrder = [];
    const ambientOrder = [];
    particles.forEach((particle, index) => (particle.isPersonalStar ? personalOrder : ambientOrder).push(index));
                                                                                 
                                                                                  
    for (let i = ambientOrder.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [ambientOrder[i], ambientOrder[j]] = [ambientOrder[j], ambientOrder[i]];
    }
    const particleOrder = personalOrder.concat(ambientOrder);

    for (const particle of particles) {
      particle.targetX = null;
      particle.targetY = null;
      particle.isGlyphStar = false;
      particle.hiddenForPhrase = !keepExtrasVisible;
      particle.ambientTargetX = null;
      particle.ambientTargetY = null;
      particle.phraseStartX = null;
      particle.phraseStartY = null;
      particle.phraseDelay = 0;
      particle.phraseStarRevealAt = 0;
      particle.phraseStarRevealDuration = 0.025;
      particle.phraseArcAngle = random(0, Math.PI * 2);
      particle.phraseArcRadius = 0;
    }

    for (let i = 0; i < glyphCount; i += 1) {
      const particle = particles[particleOrder[i]];
      const point = targetPoints[i];
      pointToParticle.set(selectedPointIndexes[i], particle);
      particle.isGlyphStar = true;
      particle.hiddenForPhrase = false;
      particle.targetX = point.x;
      particle.targetY = point.y;
      particle.phraseStartX = particle.x;
      particle.phraseStartY = particle.y;
      const nx = width > 0 ? clamp(point.x / width, 0, 1) : 0.5;
      const ny = height > 0 ? clamp(point.y / height, 0, 1) : 0.5;
      if (phraseAnimationMode === 'center-out') {
        const distance = Math.hypot(point.x - width / 2, point.y - height / 2);
        particle.phraseDelay = clamp(distance / Math.max(1, Math.hypot(width / 2, height / 2)), 0, 1) * 0.34;
      } else if (phraseAnimationMode === 'letter-sweep') {
        particle.phraseDelay = (nx * 0.72 + ny * 0.28) * 0.42;
      } else if (phraseAnimationMode === 'spiral') {
        const angle = Math.atan2(point.y - height / 2, point.x - width / 2);
        particle.phraseDelay = ((angle + Math.PI) / (Math.PI * 2)) * 0.2;
        particle.phraseArcRadius = (mobileMode ? 13 : 27) * random(0.72, 1.28);
        particle.phraseArcAngle = angle + Math.PI / 2;
      } else if (phraseAnimationMode === 'constellation') {
                                                                              
                                                                                     
        particle.phraseDelay = 0;
        particle.phraseStarRevealAt = 1.1;
        particle.phraseStarRevealDuration = 0.01;
      }
    }

    if (phraseAnimationMode === 'constellation' && glyphGroups.length) {
                                                                                
                                                                                    
      const letterGroups = [];
      for (const definition of glyphGroups) {
        const groupParticles = [];
        for (const pointIndex of selectedPointIndexes) {
          if (pointIndex >= definition.pointStart && pointIndex < definition.pointEnd) {
            const particle = pointToParticle.get(pointIndex);
            if (particle) groupParticles.push(particle);
          }
        }

        const groupEdges = [];
        for (let edgeIndex = definition.edgeStart; edgeIndex < definition.edgeEnd; edgeIndex += 1) {
          const [fromIndex, toIndex] = edgeDefinitions[edgeIndex];
          const from = pointToParticle.get(fromIndex);
          const to = pointToParticle.get(toIndex);
          if (from && to && from !== to) groupEdges.push({ from, to });
        }
        if (groupParticles.length) letterGroups.push({ particles: groupParticles, edges: groupEdges });
      }

      const letterGap = letterGroups.length > 1
        ? Math.min(0.012, 70 / Math.max(1, activePhraseAssemblyMs))
        : 0;
      const usableSpan = Math.max(0.08, 1 - letterGap * Math.max(0, letterGroups.length - 1));
      const totalWeight = letterGroups.reduce((sum, group) => (
        sum + Math.max(1, group.particles.length * 0.72 + group.edges.length * 0.9)
      ), 0);
      let letterCursor = 0;

      for (const group of letterGroups) {
        const weight = Math.max(1, group.particles.length * 0.72 + group.edges.length * 0.9);
        const letterSpan = usableSpan * (weight / Math.max(1, totalWeight));
        const starSpan = group.edges.length ? letterSpan * 0.38 : letterSpan;

        group.particles.forEach((particle, index) => {
          const nodeStep = starSpan / group.particles.length;
          particle.phraseStarRevealAt = letterCursor + index * nodeStep;
          particle.phraseStarRevealDuration = Math.max(0.0025, nodeStep * 0.86);
          particle.phraseDelay = 0;
        });

        if (group.edges.length) {
          const lineSpan = Math.max(0, letterSpan - starSpan);
          const edgeStep = lineSpan / group.edges.length;
          group.edges.forEach((edge, index) => {
            constellationEdges.push({
              from: edge.from,
              to: edge.to,
              revealAt: letterCursor + starSpan + index * edgeStep,
              revealDuration: Math.max(0.0025, edgeStep * 0.82)
            });
          });
        }
        letterCursor += letterSpan + letterGap;
      }
    }

    if (keepExtrasVisible) {
                                                                              
                                                                                 
      const extras = particleOrder.slice(glyphCount).map((index) => particles[index]);
      const columns = Math.max(1, Math.ceil(Math.sqrt(extras.length * (width / Math.max(1, height)))));
      const rows = Math.max(1, Math.ceil(extras.length / columns));
      extras.forEach((particle, index) => {
        const column = index % columns;
        const row = Math.floor(index / columns);
        particle.ambientTargetX = ((column + random(0.16, 0.84)) / columns) * width;
        particle.ambientTargetY = ((row + random(0.16, 0.84)) / rows) * height;
        particle.hiddenForPhrase = false;
      });
    }
  }

                                                                             
                                                                              
                                                                           
  const CONSTELLATION_GLYPH_PATHS = {
    'А': [[[0,6],[2,0],[4,6]], [[0.8,3.8],[3.2,3.8]]],
    'Б': [[[4,0],[0,0],[0,6]], [[0,3],[2.8,3],[4,4],[4,5],[3,6],[0,6]]],
    'В': [[[0,0],[0,6]], [[0,0],[3,0],[4,1],[3,3],[0,3]], [[3,3],[4,4],[4,5],[3,6],[0,6]]],
    'Г': [[[0,6],[0,0],[4,0]]],
    'Д': [[[0,4.8],[1,0],[3,0],[4,4.8],[0,4.8]], [[0,4.8],[0,6],[1,6]], [[3,6],[4,6],[4,4.8]]],
    'Е': [[[0,0],[0,6],[4,6]], [[0,0],[4,0]], [[0,3],[3,3]]],
    'Ё': [[[0,0.8],[0,6],[4,6]], [[0,0.8],[4,0.8]], [[0,3.4],[3,3.4]], [[1.25,-0.45]], [[2.75,-0.45]]],
    'Ж': [[[2,0],[2,6]], [[0,0],[2,3],[4,0]], [[0,6],[2,3],[4,6]]],
    'З': [[[0,0],[3,0],[4,1],[3,3],[2,3]], [[3,3],[4,4],[4,5],[3,6],[0,6]]],
    'И': [[[0,0],[0,6],[4,0],[4,6]]],
    'Й': [[[0,0.8],[0,6],[4,0.8],[4,6]], [[1,0],[2,-0.55],[3,0]]],
    'К': [[[0,0],[0,6]], [[4,0],[0,3],[4,6]]],
    'Л': [[[0,6],[2,0],[4,6]]],
    'М': [[[0,6],[0,0],[2,3],[4,0],[4,6]]],
    'Н': [[[0,0],[0,6]], [[4,0],[4,6]], [[0,3],[4,3]]],
    'О': [[[2,0],[3.5,1],[4,3],[3.5,5],[2,6],[0.5,5],[0,3],[0.5,1],[2,0]]],
    'П': [[[0,6],[0,0],[4,0],[4,6]]],
    'Р': [[[0,6],[0,0],[3,0],[4,1],[4,2],[3,3],[0,3]]],
    'С': [[[4,0],[1.3,0],[0,1.2],[0,4.8],[1.3,6],[4,6]]],
    'Т': [[[0,0],[4,0]], [[2,0],[2,6]]],
    'У': [[[0,0],[2,3],[4,0]], [[2,3],[1,6]]],
    'Ф': [[[2,0],[3.5,1],[4,3],[3.5,5],[2,6],[0.5,5],[0,3],[0.5,1],[2,0]], [[2,0],[2,6]]],
    'Х': [[[0,0],[4,6]], [[4,0],[0,6]]],
    'Ц': [[[0,0],[0,5.5],[4,5.5],[4,0]], [[4,5.5],[4,6.7]]],
    'Ч': [[[0,0],[0,3],[2,3],[4,2],[4,0]], [[4,2],[4,6]]],
    'Ш': [[[0,0],[0,6],[4,6],[4,0]], [[2,0],[2,6]]],
    'Щ': [[[0,0],[0,6],[4,6],[4,0]], [[2,0],[2,6]], [[4,6],[4,6.7]]],
    'Ъ': [[[0,0],[1,0],[1,6]], [[1,3],[3,3],[4,4],[4,5],[3,6],[1,6]]],
                                                                       
                                                                              
    'Ы': [[[0,0],[0,6]], [[0,3],[1.7,3],[2.7,4],[2.7,5],[1.7,6],[0,6]], [[4,0],[4,6]]],
    'Ь': [[[0,0],[0,6]], [[0,3],[3,3],[4,4],[4,5],[3,6],[0,6]]],
    'Э': [[[4,0],[1,0],[0,1],[0,5],[1,6],[4,6]], [[1,3],[4,3]]],
    'Ю': [[[0,0],[0,6]], [[0,3],[1,3]], [[2,0],[3.5,1],[4,3],[3.5,5],[2,6],[1,5],[1,1],[2,0]]],
    'Я': [[[4,6],[4,0],[1,0],[0,1],[0,2],[1,3],[4,3]], [[2,3],[0,6]]],
    '0': [[[2,0],[3.5,1],[4,3],[3.5,5],[2,6],[0.5,5],[0,3],[0.5,1],[2,0]]],
    '1': [[[1,1],[2.5,0],[2.5,6]], [[0.6,6],[4,6]]],
    '2': [[[0,1],[1,0],[3,0],[4,1],[4,2],[0,6],[4,6]]],
    '3': [[[0,0],[3,0],[4,1],[3,3],[2,3]], [[3,3],[4,4],[4,5],[3,6],[0,6]]],
    '4': [[[3.3,6],[3.3,0],[0,4],[4,4]]],
    '5': [[[4,0],[0,0],[0,3],[3,3],[4,4],[4,5],[3,6],[0,6]]],
    '6': [[[3.6,0],[1,0],[0,2],[0,5],[1,6],[3,6],[4,5],[4,4],[3,3],[0,3]]],
    '7': [[[0,0],[4,0],[1.5,6]]],
    '8': [[[2,3],[3.5,2],[3.5,1],[2.5,0],[1.5,0],[0.5,1],[0.5,2],[2,3],[3.5,4],[3.5,5],[2.5,6],[1.5,6],[0.5,5],[0.5,4],[2,3]]],
    '9': [[[4,3],[1,3],[0,2],[0,1],[1,0],[3,0],[4,1],[4,5],[3,6],[1,6]]],
    '!': [[[2,0],[2,4.5]], [[2,6]]],
    ',': [[[2,5],[1,6.5]]],
    '.': [[[2,6]]],
    '?': [[[0,1],[1,0],[3,0],[4,1],[4,2],[2,3],[2,4.5]], [[2,6]]],
    '-': [[[0.5,3],[3.5,3]]]
  };

  function sampleConstellationGlyphs(lines, maskWidth, maskHeight, firstY, lineHeight, fontSize, textCtx, mobile, offsetX = 0, offsetY = 0) {
    const cell = Math.max(3.1, Math.min(mobile ? 8.2 : 15.5, fontSize / 8.2));
    const glyphWidth = cell * 4.0;
    const charGap = cell * 1.4;
    const spaceWidth = cell * 2.9;
    const charAdvance = glyphWidth + charGap;
    const lineWidths = lines.map((line) => {
      let total = 0;
      for (const ch of line) total += ch === ' ' ? spaceWidth : charAdvance;
      return Math.max(0, total - (line.trimEnd().length ? charGap : 0));
    });
    const points = [];
    const edges = [];
    const glyphGroups = [];
    lines.forEach((line, lineIndex) => {
      let cursorX = offsetX + (maskWidth - lineWidths[lineIndex]) / 2;
      const topY = offsetY + firstY + lineIndex * lineHeight - cell * 3;
      for (const rawChar of line) {
        const ch = rawChar.toUpperCase();
        if (ch === ' ') {
          cursorX += spaceWidth;
          continue;
        }
        const strokes = CONSTELLATION_GLYPH_PATHS[ch] || CONSTELLATION_GLYPH_PATHS['.'];
        const glyphPointStart = points.length;
        const glyphEdgeStart = edges.length;
        const localNodes = new Map();
        const addNode = (x, y) => {
          const key = `${x},${y}`;
          if (localNodes.has(key)) return localNodes.get(key);
          const pointIndex = points.length;
          points.push({ x: cursorX + x * cell + cell / 2, y: topY + y * cell + cell / 2 });
          localNodes.set(key, pointIndex);
          return pointIndex;
        };
        for (const stroke of strokes) {
          let previous = -1;
          for (const [x, y] of stroke) {
            const current = addNode(x, y);
            if (previous >= 0 && previous !== current) {
              edges.push([previous, current]);
            }
            previous = current;
          }
        }
        glyphGroups.push({
          pointStart: glyphPointStart,
          pointEnd: points.length,
          edgeStart: glyphEdgeStart,
          edgeEnd: edges.length
        });
        cursorX += charAdvance;
      }
    });
    return { points, edges, glyphGroups };
  }

  function createTextTargets(phrase = getCelebrationPhrase()) {
    const mobile = mobileMode || width < 650;
    const maxWidth = width * (mobile ? 0.91 : 0.88);
    const maxLines = mobile ? 3 : 2;
    const offscreen = document.createElement('canvas');
    const textCtx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!textCtx) return;

    let fontSize = Math.round(Math.min(mobile ? width * 0.15 : width * 0.085, mobile ? 58 : 144));
    const phraseFontWeight = mobile ? 900 : 800;
    const phraseFontFamily = mobile ? 'Arial Black, Arial, sans-serif' : 'Arial, sans-serif';
    let lines = [];
    while (fontSize >= (mobile ? 18 : 28)) {
      textCtx.font = `${phraseFontWeight} ${fontSize}px ${phraseFontFamily}`;
      lines = wrapPhrase(phrase, maxWidth, fontSize, textCtx);
      const allLinesFit = lines.every((line) => textCtx.measureText(line).width <= maxWidth);
      const constellationLinesFit = phraseAnimationMode !== 'constellation' || lines.every((line) => {
        const cell = Math.max(3.1, Math.min(mobile ? 8.2 : 15.5, fontSize / 8.2));
        let estimate = 0;
        for (const ch of line) estimate += ch === ' ' ? cell * 2.9 : cell * 5.4;
        return estimate - (line.trimEnd().length ? cell * 1.4 : 0) <= maxWidth;
      });
      if (lines.length <= maxLines && allLinesFit && constellationLinesFit) break;
      fontSize = Math.floor(fontSize * 0.91);
    }

    if (lines.length > maxLines) {
      fontSize = Math.max(mobile ? 16 : 24, Math.floor(fontSize * 0.88));
      textCtx.font = `${phraseFontWeight} ${fontSize}px ${phraseFontFamily}`;
      lines = wrapPhrase(phrase, maxWidth, fontSize, textCtx).slice(0, 4);
    }

    const lineHeight = fontSize * (mobile ? 1.34 : 1.28);
    const blockHeight = Math.max(1, lines.length) * lineHeight;
    const maskWidth = Math.max(1, Math.ceil(maxWidth));
    const maskHeight = Math.max(1, Math.ceil(blockHeight + fontSize * 0.55));
    offscreen.width = maskWidth;
    offscreen.height = maskHeight;
    textCtx.textAlign = 'center';
    textCtx.textBaseline = 'middle';
    textCtx.font = `${phraseFontWeight} ${fontSize}px ${phraseFontFamily}`;
    textCtx.fillStyle = '#fff';
    textCtx.strokeStyle = '#fff';
    textCtx.lineJoin = 'round';
    textCtx.lineWidth = Math.max(1.2, fontSize * (mobile ? 0.035 : 0.027));
    const firstY = maskHeight / 2 - blockHeight / 2 + lineHeight / 2;
    lines.forEach((line, index) => {
      const y = firstY + index * lineHeight;
                                                                                        
      textCtx.strokeText(line, maskWidth / 2, y, maxWidth);
      textCtx.fillText(line, maskWidth / 2, y, maxWidth);
    });

                                                                                
                                                                             
                                                                              
    const offsetX = (width - maskWidth) / 2;
    if (phraseAnimationMode === 'constellation') {
      const constellation = sampleConstellationGlyphs(lines, maskWidth, maskHeight, firstY, lineHeight, fontSize, textCtx, mobile, offsetX, (height - maskHeight) / 2);
      const visibleLetterCount = phrase.replace(/\s/g, '').length;
      if (constellation.points.length >= Math.max(8, Math.floor(visibleLetterCount * 0.7))) {
        const edgeCount = constellation.edges.length;
        activePhraseAssemblyMs = clamp((edgeCount * 58 + visibleLetterCount * 110) / 0.62, 7200, 14000);
        assignParticleTargets(constellation.points, true, constellation.edges, constellation.glyphGroups);
        return;
      }
                                                                                  
    }
    const image = textCtx.getImageData(0, 0, maskWidth, maskHeight).data;
    const offsetY = (height - maskHeight) / 2;
    const particleTotal = particles.length;
    const ambientReserve = Math.min(
      mobile ? 180 : 420,
      Math.max(mobile ? 24 : 64, Math.round(particleTotal * (mobile ? 0.17 : 0.19)))
    );
    const maxGlyphBudget = mobile ? 760 : 1580;
    const glyphBudget = Math.max(1, Math.min(maxGlyphBudget, particleTotal - ambientReserve));

    const samplePhraseMask = (sampleStep) => {
      const sampled = [];
      let row = 0;
      for (let y = sampleStep / 2; y < maskHeight; y += sampleStep, row += 1) {
                                                                                        
        const rowOffset = row % 2 ? sampleStep * 0.5 : 0;
        for (let x = sampleStep / 2 + rowOffset; x < maskWidth; x += sampleStep) {
          const pixelX = Math.round(x);
          const pixelY = Math.round(y);
          if (pixelX < maskWidth && pixelY < maskHeight && image[(pixelY * maskWidth + pixelX) * 4 + 3] > 138) {
            sampled.push({ x: x + offsetX, y: y + offsetY });
          }
        }
      }
      return sampled;
    };

                                                                             
                                                                               
    let phraseStep = mobile ? 5.0 : 6.3;
    const maxPhraseStep = mobile ? 8.1 : 10.0;
    let points = samplePhraseMask(phraseStep);
    while (points.length > glyphBudget && phraseStep < maxPhraseStep) {
      phraseStep += 0.25;
      points = samplePhraseMask(phraseStep);
    }

                                                                                     
    if (points.length > glyphBudget) {
      const sparsePoints = [];
      for (let i = 0; i < glyphBudget; i += 1) {
        const pointIndex = Math.min(points.length - 1, Math.floor((i + 0.5) * points.length / glyphBudget));
        sparsePoints.push(points[pointIndex]);
      }
      points = sparsePoints;
    }
    assignParticleTargets(points, true);
  }

  function createCountdownNumberTargets(number) {
    const mobile = mobileMode || width < 650;
    const offscreen = document.createElement('canvas');
    const textCtx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!textCtx) return;

    const text = String(number);
    let fontSize = Math.round(Math.min(
      width * (mobile ? 0.44 : 0.29),
      height * (mobile ? 0.25 : 0.34),
      mobile ? 188 : 340
    ));
    const maxWidth = width * 0.84;
    textCtx.font = `900 ${fontSize}px Arial Black, Arial, sans-serif`;
    while (textCtx.measureText(text).width > maxWidth && fontSize > 64) {
      fontSize = Math.floor(fontSize * 0.92);
      textCtx.font = `900 ${fontSize}px Arial Black, Arial, sans-serif`;
    }

                                                                                    
    const measuredWidth = textCtx.measureText(text).width;
    const maskWidth = Math.max(1, Math.min(Math.ceil(maxWidth), Math.ceil(measuredWidth + fontSize * 0.22)));
    const maskHeight = Math.max(1, Math.ceil(fontSize * 1.28));
    offscreen.width = maskWidth;
    offscreen.height = maskHeight;
    textCtx.textAlign = 'center';
    textCtx.textBaseline = 'middle';
    textCtx.font = `900 ${fontSize}px Arial Black, Arial, sans-serif`;
    textCtx.fillStyle = '#fff';
    textCtx.fillText(text, maskWidth / 2, maskHeight / 2, maxWidth);

    const offsetX = (width - maskWidth) / 2;
    const image = textCtx.getImageData(0, 0, maskWidth, maskHeight).data;
    const offsetY = (height - maskHeight) / 2;
                                                                                              
    const step = mobile ? 5 : 7;
    const points = [];
    for (let y = 0; y < maskHeight; y += step) {
      for (let x = 0; x < maskWidth; x += step) {
        if (image[(y * maskWidth + x) * 4 + 3] > 100) {
          points.push({ x: x + offsetX, y: y + offsetY });
        }
      }
    }
    assignParticleTargets(points);
  }

  function startFinalMinute() {
    if (finalMinuteStarted || celebrationStarted) return;
    finalMinuteStarted = true;
    starCountdownNumber = null;
    spatialWarpActive = false;
    warpPointerId = null;
    document.body.classList.remove('is-spatial-warp');
    interactionWaves = [];
    pointerActiveUntil = 0;
    updateExperienceControls();
    document.body.classList.add('is-final-minute');
    for (const particle of particles) {
      particle.targetX = null;
      particle.targetY = null;
      particle.isGlyphStar = false;
      particle.ambientTargetX = null;
      particle.ambientTargetY = null;
      particle.hiddenForPhrase = false;
                                                                       
      placeParticleOnOrbit(particle, true);
    }
    if (ui.note) ui.note.textContent = 'Звёзды движутся каждая в своём ритме';
    if (ui.skyCaption) ui.skyCaption.textContent = 'ЗВЁЗДЫ ЗАКРУЧИВАЮТСЯ К ПОЛУНОЧИ';
    updateDebugPanel(true);
  }

  function setStarCountdownNumber(number, timestamp = performance.now()) {
    if (starCountdownNumber === number) return;
    starCountdownNumber = number;
    starNumberStartedAt = timestamp;
    createCountdownNumberTargets(number);
    if (ui.skyCaption) ui.skyCaption.textContent = `ДО ПОЛУНОЧИ · ${number}`;
    updateDebugPanel(true);
  }

  function setCelebrationPhrase(index, timestamp = performance.now()) {
    if (!CELEBRATION_PHRASES.length) return;
    phraseIndex = clamp(index, 0, CELEBRATION_PHRASES.length - 1);
    phraseAnimationMode = PHRASE_ANIMATION_SEQUENCE[phraseIndex % PHRASE_ANIMATION_SEQUENCE.length] || 'scatter';
    activePhraseAssemblyMs = PHRASE_ASSEMBLY_MS;
    phraseStartedAt = timestamp;
    phraseSequenceComplete = false;
    celebrationPhase = 'gather';
    interludeAt = 0;
    document.body.classList.remove('is-bursting', 'is-interlude');
    clearMotionTrails();
    const previousParticleCount = particles.length;
    maintainDensity(true);
                                                                                          
    if (particles.length === previousParticleCount) createTextTargets(getCelebrationPhrase(phraseIndex));

    const phrase = getCelebrationPhrase(phraseIndex);
    if (ui.captionText) ui.captionText.textContent = phrase;
    if (ui.skyCaption) ui.skyCaption.textContent = `ПОЗДРАВЛЕНИЕ ${phraseIndex + 1} / ${CELEBRATION_PHRASES.length}`;
    if (ui.formedCaption) {
      ui.formedCaption.classList.add('is-changing');
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        ui.formedCaption.classList.remove('is-changing');
      }));
    }
    updateExperienceControls();
    updateDebugPanel(true);
  }

  function advanceCelebrationPhrase(timestamp) {
    if (!celebrationStarted || celebrationPhase !== 'gather' || phraseSequenceComplete || phraseIndex < 0) return;
    if (timestamp - phraseStartedAt < activePhraseAssemblyMs + PHRASE_HOLD_MS) return;

    if (phraseIndex < CELEBRATION_PHRASES.length - 1) {
      setCelebrationPhrase(phraseIndex + 1, timestamp);
    } else {
      beginFinalPhraseBurst(timestamp);
    }
  }

  function beginFinalPhraseBurst(timestamp = performance.now()) {
    phraseSequenceComplete = true;
    constellationEdges = [];
    spatialWarpActive = false;
    warpPointerId = null;
    document.body.classList.remove('is-spatial-warp');
    celebrationPhase = 'final-burst';
    finalBurstAt = timestamp;
    celebrationAt = timestamp;
    activeExplosionDirection = Math.random() < 0.5 ? -1 : 1;
    document.body.classList.remove('is-celebration-complete', 'is-interlude');
    document.body.classList.add('is-bursting');
    clearMotionTrails();

    if (reduceMotion) {
      finishCelebration(timestamp);
      return;
    }

    for (const particle of particles) {
      particle.targetX = null;
      particle.targetY = null;
      particle.isGlyphStar = false;
      particle.ambientTargetX = null;
      particle.ambientTargetY = null;
      particle.hiddenForPhrase = false;
      initializeBurstParticle(particle);
    }
    if (ui.note) ui.note.textContent = 'Последняя фраза вспыхивает и разлетается по небу';
    if (ui.skyCaption) ui.skyCaption.textContent = 'ЗВЁЗДЫ СНОВА СТАНОВЯТСЯ СВОБОДНЫМИ';
    updateExperienceControls();
    updateDebugPanel(true);
  }

  function finishCelebration(timestamp = performance.now()) {
    celebrationPhase = 'complete';
    constellationEdges = [];
    finalBurstAt = 0;
    phraseSequenceComplete = true;
    document.body.classList.remove('is-bursting', 'is-interlude');
    document.body.classList.add('is-celebration-complete');

    for (const particle of particles) {
      particle.targetX = null;
      particle.targetY = null;
      particle.isGlyphStar = false;
      particle.hiddenForPhrase = false;
      particle.ambientTargetX = null;
      particle.ambientTargetY = null;
      particle.burstVX = 0;
      particle.burstVY = 0;
      particle.vx = random(-0.052, 0.052);
      particle.vy = random(-0.048, 0.048);
      particle.interactionVX = 0;
      particle.interactionVY = 0;
      particle.warpVX = 0;
      particle.warpVY = 0;
    }

    if (!demoShowMode && Date.now() >= targetTime) {
      replayAvailableYear = targetYear;
      persistReplayYear(targetYear);
    }
    if (ui.note) ui.note.textContent = 'Зажги именную звезду или удерживай, чтобы искривить пространство.';
    if (ui.skyCaption) ui.skyCaption.textContent = 'ТЕПЕРЬ ЗВЁЗДЫ СНОВА ОТКЛИКАЮТСЯ НА ТВОИ КАСАНИЯ';
    if (ui.experienceStatus) ui.experienceStatus.textContent = 'Поздравление завершено. Звёзды снова интерактивны: короткое нажатие зажигает именную звезду, удержание искривляет пространство.';
    updateExperienceControls();
    updateDebugPanel(true);
  }

  function startCelebration(isDemo = false) {
    if (celebrationStarted) return;
    demoShowMode = Boolean(isDemo);
    activeExplosionEffect = selectedExplosionEffect;
    activeExplosionDirection = Math.random() < 0.5 ? -1 : 1;
    celebrationStarted = true;
    spatialWarpActive = false;
    warpPointerId = null;
    document.body.classList.remove('is-spatial-warp');
    interactionWaves = [];
    pointerActiveUntil = 0;
    finalMinuteStarted = false;
    starCountdownNumber = null;
    starNumberStartedAt = 0;
    phraseIndex = -1;
    phraseStartedAt = 0;
    celebrationPhase = 'burst';
    document.body.classList.remove('is-final-minute');
    document.body.classList.add('is-celebrating', 'is-bursting');
    document.body.classList.remove('is-interlude');
    clearMotionTrails();
    celebrationAt = performance.now();
    interludeAt = 0;
    phraseSequenceComplete = false;
    finalBurstAt = 0;
    ui.note.textContent = 'Полночь! Звёзды взрываются светом';

                                                                                            
    maintainDensity(true);
    for (const particle of particles) {
      particle.targetX = null;
      particle.targetY = null;
      particle.isGlyphStar = false;
      particle.ambientTargetX = null;
      particle.ambientTargetY = null;
      particle.hiddenForPhrase = false;
    }
    if (reduceMotion) {
                                                                                                             
      setCelebrationPhrase(0, performance.now());
      renderFrame(performance.now(), 1);
      updateDebugPanel(true);
      return;
    }
    for (const particle of particles) initializeBurstParticle(particle);
    if (userPaused) renderFrame(performance.now(), 1);
    updateDebugPanel(true);
  }

  function advanceCelebrationPhase(timestamp) {
    if (!celebrationStarted) return;
    if (celebrationPhase === 'final-burst' && timestamp - finalBurstAt >= CELEBRATION_BURST_MS) {
      finishCelebration(timestamp);
      return;
    }
    if (celebrationPhase === 'burst' && timestamp - celebrationAt >= CELEBRATION_BURST_MS) {
                                                                                              
      celebrationPhase = 'interlude';
      interludeAt = timestamp;
      document.body.classList.remove('is-bursting');
      document.body.classList.add('is-interlude');
      if (ui.note) ui.note.textContent = 'Мгновение тишины перед новым началом';
      updateExperienceControls();
      updateDebugPanel(true);
      return;
    }
    if (celebrationPhase === 'interlude' && timestamp - interludeAt >= CELEBRATION_INTERLUDE_MS) {
      setCelebrationPhrase(0, timestamp);
    }
  }

  function resetCelebration() {
    celebrationStarted = false;
    demoShowMode = false;
    replayDemoYear = null;
    spatialWarpActive = false;
    warpPointerId = null;
    document.body.classList.remove('is-spatial-warp');
    finalBurstAt = 0;
    celebrationAt = 0;
    celebrationPhase = 'idle';
    interludeAt = 0;
    phraseIndex = -1;
    phraseStartedAt = 0;
    phraseSequenceComplete = false;
    targetPoints = [];
    constellationEdges = [];
    finalMinuteStarted = false;
    starCountdownNumber = null;
    starNumberStartedAt = 0;
    document.body.classList.remove('is-final-minute', 'is-bursting', 'is-interlude');
    clearMotionTrails();
    meteors = [];
    nextMeteorAt = performance.now() + random(2200, 6000);
    if (ui.captionText) ui.captionText.textContent = 'Пусть новый год будет волшебным';
    for (const particle of particles) {
      particle.targetX = null;
      particle.targetY = null;
      particle.isGlyphStar = false;
      particle.ambientTargetX = null;
      particle.ambientTargetY = null;
      particle.hiddenForPhrase = false;
      particle.burstVX = 0;
      particle.burstVY = 0;
    }
    document.body.classList.remove('is-celebrating', 'is-bursting', 'is-celebration-complete');
    ui.note.textContent = 'И звёзд на небе становится всё больше';
    maintainDensity(true);
    renderFrame(performance.now(), 1);
    updateExperienceControls();
    updateDebugPanel(true);
  }

  function renderCountdown() {
    updateDynamicSkyAtmosphere();
    const diff = targetTime - nowTime();
    if (diff <= 0) {
      ui.days.textContent = '00';
      ui.hours.textContent = '00';
      ui.minutes.textContent = '00';
      ui.seconds.textContent = '00';
      startCelebration(demoShowMode);
      return;
    }

    const totalSeconds = Math.ceil(diff / 1000);
    if (diff > FINAL_MINUTE_MS && finalMinuteStarted) {
      finalMinuteStarted = false;
      starCountdownNumber = null;
      document.body.classList.remove('is-final-minute');
      for (const particle of particles) {
        particle.targetX = null;
        particle.targetY = null;
        particle.hiddenForPhrase = false;
      }
    }
    if (diff <= FINAL_MINUTE_MS) {
      startFinalMinute();
      if (totalSeconds <= 10) setStarCountdownNumber(totalSeconds);
      else if (starCountdownNumber !== null) {
        starCountdownNumber = null;
        targetPoints = [];
        for (const particle of particles) {
          particle.targetX = null;
          particle.targetY = null;
          particle.hiddenForPhrase = false;
          particle.swirlAngle = Math.atan2((particle.y - height / 2) / 0.72, particle.x - width / 2);
          particle.swirlRadius = Math.hypot(particle.x - width / 2, (particle.y - height / 2) / 0.72);
        }
      }
      return;
    }

    ui.days.textContent = String(Math.floor(totalSeconds / 86400)).padStart(2, '0');
    ui.hours.textContent = pad(Math.floor((totalSeconds % 86400) / 3600));
    ui.minutes.textContent = pad(Math.floor((totalSeconds % 3600) / 60));
    ui.seconds.textContent = pad(totalSeconds % 60);
  }

  function renderParticle(particle, time) {
    const textFormationActive = celebrationStarted && celebrationPhase === 'gather' && phraseIndex >= 0;
    const numberFormationActive = !celebrationStarted && starCountdownNumber !== null;
    const formationActive = textFormationActive || numberFormationActive;
    if (formationActive && particle.hiddenForPhrase) return;
    const isLetterStar = formationActive && particle.isGlyphStar && particle.targetX !== null;
                                                                                  
    const twinkle = isLetterStar
      ? 0.94 + 0.06 * Math.sin(time * 0.001 * particle.twinkleSpeed + particle.phase)
      : 0.9 + 0.1 * Math.sin(time * 0.001 * particle.twinkleSpeed + particle.phase);
    const isPhraseBackgroundStar = textFormationActive && !particle.isGlyphStar;
    const isCountdownNumber = !celebrationStarted && starCountdownNumber !== null;
    const isVortex = finalMinuteStarted && !celebrationStarted && starCountdownNumber === null;
    const isBurst = celebrationStarted && (celebrationPhase === 'burst' || celebrationPhase === 'final-burst');
    const isInterlude = celebrationStarted && celebrationPhase === 'interlude';
    const idleBrightness = mobileMode ? 0.58 : 0.45;
    const warpBoost = particle.warpBoost || 0;
    const isConstellationStar = isLetterStar && phraseAnimationMode === 'constellation';
    let alpha = Math.min(1, particle.alpha * twinkle * (1 + warpBoost * 0.48) * (
      isLetterStar ? (isConstellationStar ? 1.52 : 1.3)
        : (isPhraseBackgroundStar ? (mobileMode ? 0.20 : 0.16)
          : (isVortex || isBurst ? 0.92 : (isInterlude ? 0.46 : idleBrightness)))
    ));
    if (isConstellationStar && textFormationActive && !reduceMotion) {
      const phraseProgress = clamp((time - phraseStartedAt) / activePhraseAssemblyMs, 0, 1);
      const nodeProgress = clamp(
        (phraseProgress - (particle.phraseStarRevealAt ?? 1.1)) / Math.max(0.001, particle.phraseStarRevealDuration || 0.025),
        0,
        1
      );
      alpha *= nodeProgress;
                                                                           
      if (alpha <= 0.001) return;
    }
    const baseSize = isLetterStar
      ? particle.formSize * (isConstellationStar ? (mobileMode ? 1.13 : 1.17) : (isCountdownNumber ? (mobileMode ? 1.25 : 1.3) : (mobileMode ? 1.08 : 1)))
      : particle.size * (isPhraseBackgroundStar ? (mobileMode ? 0.52 : 0.54)
        : (isBurst ? (mobileMode ? 1.45 : 1.55) : (isVortex ? (mobileMode ? 1.24 : 1.18) : (isInterlude ? 0.88 : 1))));
    let size = baseSize * (0.96 + twinkle * 0.06) * (1 + warpBoost * (mobileMode ? 0.12 : 0.16));
    let drawX = particle.x;
    let drawY = particle.y;
    let blurInsideWarp = false;
    if (spatialWarpActive) {
      const dx = particle.x - warpX;
      const dy = particle.y - warpY;
      const distance = Math.hypot(dx, dy);
      const lensRadius = Math.min(mobileMode ? 96 : 142, Math.hypot(width, height) * 0.13);
      if (distance > 0.5 && distance < lensRadius) {
        blurInsideWarp = true;
        const progress = Math.pow(1 - distance / lensRadius, 1.55) * getSpatialWarpStrength(time);
        const angle = Math.atan2(dy, dx) + progress * 0.62;
        const radial = distance + progress * (mobileMode ? 9 : 13);
        drawX = warpX + Math.cos(angle) * radial;
        drawY = warpY + Math.sin(angle) * radial;
        alpha *= 1 + progress * 0.08;
        size *= 1 + progress * 0.04;
      }
    }

                                                                                 
                                                                                  
    const sprite = particle.isPersonalStar && !isLetterStar
      ? (mobileMode ? personalStarSprites.mobile : personalStarSprites.desktop)
      : (mobileMode
        ? (isLetterStar
          ? mobileGlyphStarSprites[particle.spriteIndex % mobileGlyphStarSprites.length]
          : mobileStarSprites[particle.spriteIndex % mobileStarSprites.length])
        : (isLetterStar
          ? desktopGlyphStarSprites[particle.spriteIndex % desktopGlyphStarSprites.length]
          : starSprites[particle.spriteIndex]));
    const personalBoost = particle.isPersonalStar
      ? (isLetterStar ? 1.08 : 1.74)
      : 1;
    ctx.filter = blurInsideWarp ? (mobileMode ? 'blur(0.5px)' : 'blur(0.75px)') : 'none';
    if (isConstellationStar) {
                                                                              
                                                                               
      ctx.globalAlpha = Math.min(1, alpha * 1.16);
      const renderSize = size * (mobileMode ? 1.42 : 1.48);
      ctx.drawImage(sprite, drawX - renderSize / 2, drawY - renderSize / 2, renderSize, renderSize);
    } else {
      ctx.globalAlpha = particle.isPersonalStar ? Math.min(1, alpha * 1.22) : alpha;
      const renderSize = size * personalBoost;
      ctx.drawImage(sprite, drawX - renderSize / 2, drawY - renderSize / 2, renderSize, renderSize);
    }
    ctx.filter = 'none';
    if (particle.isPersonalStar && isLetterStar && !isConstellationStar) {
      ctx.globalAlpha = Math.min(1, alpha * 0.9);
      ctx.fillStyle = getPalette().personal;
      ctx.beginPath();
      ctx.arc(drawX, drawY, mobileMode ? 1.15 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawConstellationEdges(timestamp) {
    if (!constellationEdges.length || !celebrationStarted || celebrationPhase !== 'gather' || phraseAnimationMode !== 'constellation') return;
    const progress = reduceMotion ? 1 : clamp((timestamp - phraseStartedAt) / activePhraseAssemblyMs, 0, 1);
                                                                            
                                                                            
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = mobileMode ? 0.76 : 0.86;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = mobileMode ? 1.05 : 1.45;
                                                                          
                                                       
    ctx.strokeStyle = getPalette().constellationLine;
    ctx.beginPath();
    for (const edge of constellationEdges) {
      const edgeProgress = reduceMotion
        ? 1
        : clamp((progress - edge.revealAt) / Math.max(0.0001, edge.revealDuration), 0, 1);
      if (edgeProgress <= 0) continue;
      const ax = edge.from.x;
      const ay = edge.from.y;
      const bx = edge.to.x;
      const by = edge.to.y;
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + (bx - ax) * edgeProgress, ay + (by - ay) * edgeProgress);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawSpatialDistortionOnContext(targetCtx, timestamp, depthLayer = false) {
    if (!targetCtx || !spatialWarpActive) return;
    const strength = getSpatialWarpStrength(timestamp);
    const x = warpX;
    const y = warpY;
                                                                            
                                                                               
    const radius = Math.min(mobileMode ? 88 : 132, Math.hypot(width, height) * 0.12);
    const pulse = 1 + Math.sin(timestamp * 0.0032) * 0.018;

    targetCtx.save();
    targetCtx.globalCompositeOperation = 'screen';
    targetCtx.globalAlpha = depthLayer ? 0.22 : 0.34;

                                                                                 
                                                                                  
    const haze = targetCtx.createRadialGradient(x, y, radius * 0.04, x, y, radius);
    haze.addColorStop(0, 'rgba(242,246,250,0.075)');
    haze.addColorStop(0.3, 'rgba(218,226,234,0.048)');
    haze.addColorStop(0.68, 'rgba(194,205,216,0.018)');
    haze.addColorStop(1, 'rgba(180,192,204,0)');
    targetCtx.filter = 'blur(3px)';
    targetCtx.fillStyle = haze;
    targetCtx.beginPath();
    targetCtx.arc(x, y, radius, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.filter = 'none';

                                                                         
                                                       
    const contourAlpha = (depthLayer ? 0.035 : 0.052) + strength * 0.018;
    for (let contour = 0; contour < 2; contour += 1) {
      const contourRadius = radius * (0.48 + contour * 0.24) * pulse;
      const rotation = timestamp * (contour ? -0.00011 : 0.00014);
      targetCtx.globalAlpha = contourAlpha;
      targetCtx.strokeStyle = 'rgba(232,238,244,0.7)';
      targetCtx.lineWidth = contour === 0 ? 1.0 : 0.75;
      targetCtx.filter = 'blur(1.5px)';
      targetCtx.beginPath();
      for (let step = 0; step <= 72; step += 1) {
        const angle = (step / 72) * Math.PI * 2;
        const wave = Math.sin(angle * 3 + rotation * 2.5) * radius * 0.012 * strength;
        const localRadius = contourRadius + wave;
        const twisted = angle + rotation + Math.sin(angle * 2 - rotation) * 0.018 * strength;
        const px = x + Math.cos(twisted) * localRadius;
        const py = y + Math.sin(twisted) * localRadius * (mobileMode ? 0.86 : 0.9);
        if (step === 0) targetCtx.moveTo(px, py); else targetCtx.lineTo(px, py);
      }
      targetCtx.closePath();
      targetCtx.stroke();
    }
    targetCtx.filter = 'none';
    targetCtx.restore();
  }

  function drawSpatialDistortion(timestamp) {
    drawSpatialDistortionOnContext(ctx, timestamp, false);
  }

  function renderFrame(timestamp, delta) {
    if (spatialWarpActive && warpDemoUntil && timestamp >= warpDemoUntil) {
      endSpatialWarp(warpX, warpY, { demo: true });
    }
    if (celebrationStarted) {
      advanceCelebrationPhase(timestamp);
      advanceCelebrationPhrase(timestamp);
    }

    const explosionActive = celebrationStarted && (celebrationPhase === 'burst' || celebrationPhase === 'final-burst');
    const interludeActive = celebrationStarted && celebrationPhase === 'interlude';
    const textFormationActive = celebrationStarted && celebrationPhase === 'gather' && phraseIndex >= 0;
    const numberFormationActive = !celebrationStarted && starCountdownNumber !== null;
    const formationActive = textFormationActive || numberFormationActive;
    const elapsedFormation = textFormationActive
      ? timestamp - phraseStartedAt
      : (numberFormationActive ? timestamp - starNumberStartedAt : 0);
    const assemblyDuration = textFormationActive ? activePhraseAssemblyMs : (demoShowMode ? 430 : STAR_NUMBER_ASSEMBLY_MS);
    const assembleProgress = formationActive ? clamp(elapsedFormation / assemblyDuration, 0, 1) : 0;
    const eased = 1 - Math.pow(1 - assembleProgress, 3);
    const vortexActive = finalMinuteStarted && !celebrationStarted && starCountdownNumber === null;
    const remainingMs = Math.max(0, targetTime - nowTime());
                                                                                    
                                                                                  
    if (demoShowMode && finalMinuteStarted && !celebrationStarted) {
      if (remainingMs > 0 && remainingMs <= STAR_COUNTDOWN_START_MS) {
        const previewNumber = Math.ceil(remainingMs / 1000);
        if (previewNumber !== starCountdownNumber) setStarCountdownNumber(previewNumber, timestamp);
      } else if (remainingMs <= 0) {
        startCelebration(true);
      }
    }
    const convergenceProgress = vortexActive
      ? clamp((VORTEX_CONVERGENCE_START_MS - remainingMs) / (VORTEX_CONVERGENCE_START_MS - STAR_COUNTDOWN_START_MS), 0, 1)
      : 0;
    const convergenceEase = convergenceProgress * convergenceProgress * (3 - 2 * convergenceProgress);
    const centerX = width / 2;
    const centerY = height / 2;
    const trailEvery = mobileMode ? 5 : 3;
    let interactionTrailsActive = false;

    drawSkyDepth(timestamp, delta);
    ctx.clearRect(0, 0, width, height);
    fadeMotionTrails(explosionActive, interludeActive, formationActive, vortexActive);

    if (trailsCtx) {
      trailsCtx.globalCompositeOperation = 'lighter';
      trailsCtx.beginPath();
    }
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < particles.length; i += 1) {
      const particle = particles[i];
      if (explosionActive) {
        particle.previousX = particle.x;
        particle.previousY = particle.y;
        if (activeExplosionEffect === 'ring') {
          const ringProgress = clamp((timestamp - celebrationAt) / CELEBRATION_BURST_MS, 0, 1);
          const ringEase = 1 - Math.pow(1 - ringProgress, 2.25);
          const radius = particle.burstStartRadius + (particle.burstTargetRadius - particle.burstStartRadius) * ringEase;
          const angle = particle.burstAngle + Math.sin(ringProgress * Math.PI) * 0.025;
          particle.x = centerX + Math.cos(angle) * radius;
          particle.y = centerY + Math.sin(angle) * radius * 0.72;
          particle.burstVX = (particle.x - particle.previousX) / Math.max(0.5, delta);
          particle.burstVY = (particle.y - particle.previousY) / Math.max(0.5, delta);
        } else {
          particle.x += particle.burstVX * delta;
          particle.y += particle.burstVY * delta;
          const drag = Math.pow(particle.burstDrag, delta);
          particle.burstVX *= drag;
          particle.burstVY *= drag;
        }
        if (trailsCtx && i % trailEvery === 0) {
          trailsCtx.moveTo(particle.previousX, particle.previousY);
          trailsCtx.lineTo(particle.x, particle.y);
        }
      } else if (interludeActive) {
                                                                                                    
        particle.previousX = particle.x;
        particle.previousY = particle.y;
        particle.x += particle.burstVX * delta * 0.58;
        particle.y += particle.burstVY * delta * 0.58;
        const drag = Math.pow(0.9, delta);
        particle.burstVX *= drag;
        particle.burstVY *= drag;
      } else if (formationActive && particle.isGlyphStar && particle.targetX !== null) {
        const isPhrase = textFormationActive;
        if (isPhrase && phraseAnimationMode === 'constellation') {
                                                                                  
                                                                                    
          particle.x = particle.targetX;
          particle.y = particle.targetY;
        } else {
          const delay = isPhrase ? (particle.phraseDelay || 0) : 0;
          const localDuration = Math.max(1, assemblyDuration * (1 - delay * 0.55));
          const localProgress = isPhrase
            ? clamp((elapsedFormation - delay * assemblyDuration) / localDuration, 0, 1)
            : assembleProgress;
          const localEase = 1 - Math.pow(1 - localProgress, 3);
          if (reduceMotion || localProgress >= 1) {
            particle.x = particle.targetX;
            particle.y = particle.targetY;
          } else {
            const startX = Number.isFinite(particle.phraseStartX) ? particle.phraseStartX : particle.x;
            const startY = Number.isFinite(particle.phraseStartY) ? particle.phraseStartY : particle.y;
            particle.x = startX + (particle.targetX - startX) * localEase;
            particle.y = startY + (particle.targetY - startY) * localEase;
            if (isPhrase && phraseAnimationMode === 'spiral') {
              const orbit = particle.phraseArcRadius * (1 - localEase);
              const angle = particle.phraseArcAngle + localProgress * Math.PI * 2.2;
              particle.x += Math.cos(angle) * orbit;
              particle.y += Math.sin(angle) * orbit;
            }
          }
        }
      } else if (formationActive && !particle.hiddenForPhrase) {
        if (particle.ambientTargetX !== null && particle.ambientTargetY !== null) {
          if (reduceMotion || assembleProgress >= 1) {
            particle.x = particle.ambientTargetX;
            particle.y = particle.ambientTargetY;
          } else {
            const ambientFollow = 1 - Math.pow(0.94, delta);
            particle.x += (particle.ambientTargetX - particle.x) * ambientFollow;
            particle.y += (particle.ambientTargetY - particle.y) * ambientFollow;
          }
        }
        if (!reduceMotion && assembleProgress < 1) {
          particle.x += Math.sin(timestamp * 0.00048 + particle.phase) * 0.025 * delta;
          particle.y += Math.cos(timestamp * 0.00052 + particle.phase) * 0.025 * delta;
        }
      } else if (vortexActive && !reduceMotion) {
        particle.previousX = particle.x;
        particle.previousY = particle.y;
        particle.swirlAngle += particle.swirlSpeed * particle.swirlDirection * delta;
        const orbitWobble = Math.sin(timestamp * 0.00045 + particle.swirlPhase) * particle.swirlWobble;
        const orbitRadius = particle.swirlBaseRadius + orbitWobble;
        const gatherRadius = particle.swirlMinRadius + (orbitRadius - particle.swirlMinRadius) * (1 - convergenceEase);
        particle.swirlRadius = Math.max(particle.swirlMinRadius, gatherRadius);
        particle.x = centerX + Math.cos(particle.swirlAngle) * particle.swirlRadius;
        particle.y = centerY + Math.sin(particle.swirlAngle) * particle.swirlRadius * 0.72;
        if (trailsCtx && i % trailEvery === 0) {
          trailsCtx.moveTo(particle.previousX, particle.previousY);
          trailsCtx.lineTo(particle.x, particle.y);
        }
      } else if (!reduceMotion && !formationActive && !finalMinuteStarted && !isCelebrationLocked()) {
        const previousX = particle.x;
        const previousY = particle.y;
        const interactionSpeed = Math.hypot(particle.interactionVX, particle.interactionVY);
        let warpInfluence = 0;
        if (spatialWarpActive) {
          const field = getSpatialWarpFieldAt(particle.x, particle.y, mobileMode ? 0.062 : 0.072);
          if (field) {
            warpInfluence = field.influence;
            particle.warpVX += field.ax * delta;
            particle.warpVY += field.ay * delta;
            const warpSpeed = Math.hypot(particle.warpVX, particle.warpVY);
            const warpMax = mobileMode ? 2.1 : 2.45;
            if (warpSpeed > warpMax) {
              particle.warpVX *= warpMax / warpSpeed;
              particle.warpVY *= warpMax / warpSpeed;
            }
          }
        }
        particle.x += (particle.vx + particle.interactionVX + (particle.warpVX || 0)) * delta;
        particle.y += (particle.vy + particle.interactionVY + (particle.warpVY || 0)) * delta;
        particle.warpBoost = Math.max(warpInfluence, (particle.warpBoost || 0) * (spatialWarpActive ? 0.972 : 0.88));

                                                                                     
        const interactionDrag = Math.pow(0.94, delta);
        particle.interactionVX *= interactionDrag;
        particle.interactionVY *= interactionDrag;
        const warpDrag = Math.pow(spatialWarpActive ? 0.988 : 0.92, delta);
        particle.warpVX = (particle.warpVX || 0) * warpDrag;
        particle.warpVY = (particle.warpVY || 0) * warpDrag;
        if (trailsCtx && (interactionSpeed > 0.75 || (spatialWarpActive && warpInfluence > 0.08)) && i % (mobileMode ? 4 : 3) === 0) {
          trailsCtx.moveTo(previousX, previousY);
          trailsCtx.lineTo(particle.x, particle.y);
          interactionTrailsActive = true;
        }

                                                                                         
        let desiredOffsetX = 0;
        let desiredOffsetY = 0;
        if (!mobileMode && timestamp < pointerActiveUntil) {
          const dx = particle.x - pointerX;
          const dy = particle.y - pointerY;
          const distance = Math.hypot(dx, dy);
          const radius = 142;
          if (distance > 0.5 && distance < radius) {
            const influence = Math.pow(1 - distance / radius, 1.7);
            desiredOffsetX = (dx / distance) * influence * 9;
            desiredOffsetY = (dy / distance) * influence * 9;
          }
        }
        const previousOffsetX = particle.pointerOffsetX;
        const previousOffsetY = particle.pointerOffsetY;
        const pointerEase = 1 - Math.pow(0.84, delta);
        particle.pointerOffsetX += (desiredOffsetX - particle.pointerOffsetX) * pointerEase;
        particle.pointerOffsetY += (desiredOffsetY - particle.pointerOffsetY) * pointerEase;
        particle.x += particle.pointerOffsetX - previousOffsetX;
        particle.y += particle.pointerOffsetY - previousOffsetY;

        if (particle.x < -8) particle.x = width + 8;
        if (particle.x > width + 8) particle.x = -8;
        if (particle.y < -8) particle.y = height + 8;
        if (particle.y > height + 8) particle.y = -8;
      }
      renderParticle(particle, timestamp);
    }

                                                                           
                                                                      
    if (textFormationActive && phraseAnimationMode === 'constellation') drawConstellationEdges(timestamp);
    if (spatialWarpActive) drawSpatialDistortion(timestamp);

    if (trailsCtx) {
      if (explosionActive) {
        trailsCtx.globalAlpha = mobileMode ? 0.42 : 0.52;
        trailsCtx.strokeStyle = getPalette().burst;
        trailsCtx.lineWidth = mobileMode ? 0.95 : 1.4;
      } else if (interactionTrailsActive) {
        trailsCtx.globalAlpha = mobileMode ? 0.44 : 0.55;
        trailsCtx.strokeStyle = getPalette().burst;
        trailsCtx.lineWidth = mobileMode ? 0.9 : 1.2;
      } else {
        trailsCtx.globalAlpha = mobileMode ? (convergenceProgress > 0 ? 0.28 : 0.14) : (convergenceProgress > 0 ? 0.34 : 0.2);
        trailsCtx.strokeStyle = getPalette().trail;
        trailsCtx.lineWidth = mobileMode ? 0.62 : 0.9;
      }
      trailsCtx.lineCap = 'round';
      trailsCtx.stroke();
      trailsCtx.globalAlpha = 1;
      trailsCtx.globalCompositeOperation = 'source-over';
      drawShockwave(timestamp);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function recordFrame(timestamp) {
    fpsFrames += 1;
    if (!fpsWindowStart) fpsWindowStart = timestamp;
    const elapsed = timestamp - fpsWindowStart;
    if (elapsed >= 2500) {
      fps = Math.round((fpsFrames * 1000) / elapsed);
      fpsFrames = 0;
      fpsWindowStart = timestamp;

                                                                              
      if (fps > 0 && fps < 22) {
        const reduction = fps < 16 ? 0.78 : 0.88;
        qualityScale = Math.max(0.45, qualityScale * reduction);
        applyCanvasResolution();
        maintainDensity(true);
      } else if (fps > 29 && qualityScale < baseQuality) {
        qualityScale = Math.min(baseQuality, qualityScale + 0.035);
        applyCanvasResolution();
        maintainDensity(true);
      }
    }
  }

  function animate(timestamp) {
    rafId = 0;
    if (document.hidden || userPaused || reduceMotion) return;
    if (lastPaint && timestamp - lastPaint < frameInterval) {
      rafId = window.requestAnimationFrame(animate);
      return;
    }
    const delta = lastFrame ? clamp((timestamp - lastFrame) / 16.67, 0.5, 2.5) : 1;
    lastFrame = timestamp;
    lastPaint = timestamp;
    renderFrame(timestamp, delta);
    recordFrame(timestamp);
    updateDebugPanel();
    rafId = window.requestAnimationFrame(animate);
  }

  function stopAnimation() {
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function startAnimation() {
    if (reduceMotion || userPaused || document.hidden || rafId) return;
    resetFrameStats();
    rafId = window.requestAnimationFrame(animate);
  }

  function setPalette(name, persist = true) {
    if (!debugEnabled || !PALETTES[name] || name === activePalette) return;
    activePalette = name;
    document.body.dataset.palette = name;
    applyPaletteTheme();
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) themeColorMeta.setAttribute('content', getPalette().themeColor);
    buildStarSprites();
    buildDesktopGlyphStarSprites();
    buildMobileStarSprites();
    buildPersonalStarSprites();
    const depthColors = getPalette().depth;
    depthStars.forEach((star, index) => { star.tint = depthColors[index % depthColors.length]; });
    clearMotionTrails();
    if (persist) {
      try { window.localStorage.setItem('after-midnight-palette', name); } catch (_) {                                }
    }
    if (ui.paletteSelect) ui.paletteSelect.value = name;
    renderFrame(performance.now(), 1);
  }

  function updateExperienceControls() {
    const showButton = ui.showButton;
    const returnButton = ui.returnButton;
    if (!showButton) return;
    const inFinalScene = finalMinuteStarted || (celebrationStarted && celebrationPhase !== 'complete');
    const finished = celebrationStarted && celebrationPhase === 'complete';
    const replayAvailable = replayAvailableYear === new Date().getFullYear();
    const canShowReplay = replayAvailable && !inFinalScene;
    showButton.hidden = !canShowReplay;
    showButton.disabled = !canShowReplay;
    if (ui.explosionSelect) {
                                                                                   
                                                                      
      const canChooseExplosion = replayAvailable && !inFinalScene;
      ui.explosionSelect.hidden = !canChooseExplosion;
      const explosionLabel = byId('explosion-select-label');
      if (explosionLabel) explosionLabel.hidden = !canChooseExplosion;
      ui.explosionSelect.disabled = !canChooseExplosion;
      ui.explosionSelect.value = canChooseExplosion ? selectedExplosionEffect : 'supernova';
    }
    showButton.textContent = 'Повторить шоу';
    showButton.title = `Повторить новогоднее представление ${replayAvailableYear || targetYear}`;
    if (returnButton) {
      returnButton.hidden = !(finished && demoShowMode && Date.now() < targetTime);
    }
    document.body.classList.toggle('is-celebration-complete', finished);
  }

  function launchShowPreview(isReplay = false) {
    if (celebrationStarted && celebrationPhase !== 'complete') return;
    if (celebrationStarted) resetCelebration();

                                                                                                      
    demoShowMode = true;
    replayDemoYear = isReplay && replayAvailableYear === new Date().getFullYear() ? replayAvailableYear : null;
    if (replayDemoYear) showCountdownYear(replayDemoYear, true);
    debugClockBase = targetTime - FINAL_MINUTE_MS;
    debugClockRealStart = Date.now();
    debugClockRate = DEMO_SHOW_RATE;
    finalMinuteStarted = false;
    starCountdownNumber = null;
    renderCountdown();                                                        
    maintainDensity(true);
    renderFrame(performance.now(), 1);
    startAnimation();
    updateExperienceControls();
  }

  function returnToLiveCountdown() {
    if (!demoShowMode || Date.now() >= targetTime) return;
    debugClockBase = null;
    debugClockRate = 1;
    replayDemoYear = null;
    showCountdownYear(targetYear);
    resetCelebration();
    renderCountdown();
    updateExperienceControls();
  }

  function findPersonalStarAt(x, y) {
    let closest = null;
    let bestDistance = Infinity;
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const particle = particles[i];
      if (!particle.isPersonalStar) continue;
      const distance = Math.hypot(particle.x - x, particle.y - y);
      const hitRadius = Math.max(mobileMode ? 18 : 16, particle.size * 1.05);
      if (distance <= hitRadius && distance < bestDistance) {
        closest = particle;
        bestDistance = distance;
      }
    }
    if (!closest) return null;
    return {
      name: closest.author || 'Гость',
      createdAt: closest.createdAt || Date.now(),
      x: closest.x,
      y: closest.y,
      local: true
    };
  }

  function hideStarTooltip() {
    if (starTooltipHideTimer) window.clearTimeout(starTooltipHideTimer);
    starTooltipHideTimer = 0;
    if (ui.starTooltip) ui.starTooltip.hidden = true;
  }

  function showStarTooltip(star, x, y, sticky = false) {
    if (!ui.starTooltip || !star || !star.name) return;
    if (starTooltipHideTimer) window.clearTimeout(starTooltipHideTimer);
    ui.starTooltipName.textContent = star.name || 'Гость';
    if (ui.starTooltipDate) {
      const date = Number(star.createdAt || 0);
      ui.starTooltipDate.textContent = date ? new Date(date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) : '';
    }
    ui.starTooltip.hidden = false;
    const tipRect = ui.starTooltip.getBoundingClientRect();
    const margin = 12;
    const left = clamp(x + 16, margin, Math.max(margin, window.innerWidth - tipRect.width - margin));
    let top = y - tipRect.height - 16;
    if (top < margin) top = Math.min(window.innerHeight - tipRect.height - margin, y + 20);
    ui.starTooltip.style.left = `${left}px`;
    ui.starTooltip.style.top = `${Math.max(margin, top)}px`;
    if (sticky) starTooltipHideTimer = window.setTimeout(hideStarTooltip, 2600);
  }

  function addPersonalStar(x, y) {
    if (finalMinuteStarted || isCelebrationLocked() || userPaused) return false;
    if (getPersonalStarCount() >= MAX_PERSONAL_STARS) {
      if (ui.experienceStatus) ui.experienceStatus.textContent = 'Ты уже зажёг три именные звёзды.';
      return false;
    }
    const star = makeParticle(x, y);
    star.isPersonalStar = true;
    star.brightFlare = true;
    star.alpha = 1;
    star.vx = random(-0.018, 0.018);
    star.vy = random(-0.018, 0.018);
    star.interactionVX = 0;
    star.interactionVY = 0;
    star.size = mobileMode ? 17 : 24.5;
    star.formSize = mobileMode ? 5.5 : 8.2;
    star.phase = random(0, Math.PI * 2);
    star.twinkleSpeed = random(0.85, 1.25);
    star.author = visitorDisplayName;
    star.createdAt = Date.now();
    star.hue = 195;
    particles.push(star);
    updatePersonalStarCounter();
    maintainDensity(true);
    if (ui.experienceStatus) ui.experienceStatus.textContent = `Именная звезда ${visitorDisplayName} зажжена · ${getPersonalStarCount()} из ${MAX_PERSONAL_STARS}`;
    return true;
  }

  function setSelectedExplosionEffect(effect, persist = true) {
    if (!CELEBRATION_EXPLOSION_TYPES.includes(effect)) return;
    selectedExplosionEffect = effect;
    if (ui.explosionSelect) ui.explosionSelect.value = effect;
    if (persist) {
      try { window.localStorage.setItem('after-midnight-explosion', effect); } catch (_) {                                }
    }
    if (ui.experienceStatus) {
      const labels = { supernova: 'Сверхновая', spiral: 'Спиральный взрыв', ring: 'Кольцевой взрыв' };
      ui.experienceStatus.textContent = `Выбран эффект: ${labels[effect] || effect}`;
    }
    updateDebugPanel(true);
  }

  function addInteractionPulse(x, y, timestamp = performance.now(), strength = 1) {
    if (reduceMotion || finalMinuteStarted || isCelebrationLocked() || userPaused) return;
    const radius = mobileMode ? 178 : 228;
    const impulse = (mobileMode ? random(5.8, 7.0) : random(7.0, 8.8)) * clamp(strength, 0.25, 1);
    interactionWaves.push({ x, y, bornAt: timestamp, duration: 820, maxRadius: radius * 1.82 });
    interactionWaves.push({ x, y, bornAt: timestamp + 105, duration: 720, maxRadius: radius * 1.48 });
    while (interactionWaves.length > 6) interactionWaves.shift();

    for (const particle of particles) {
      const dx = particle.x - x;
      const dy = particle.y - y;
      const distance = Math.hypot(dx, dy);
      if (distance < radius) {
        const angle = distance < 2 ? random(0, Math.PI * 2) : Math.atan2(dy, dx);
        const falloff = Math.pow(1 - distance / radius, 1.42);
        const force = impulse * falloff;
        const tangent = force * 0.2 * random(-1, 1);
        const nextVX = particle.interactionVX + Math.cos(angle) * force - Math.sin(angle) * tangent;
        const nextVY = particle.interactionVY + Math.sin(angle) * force + Math.cos(angle) * tangent;
        const nextSpeed = Math.hypot(nextVX, nextVY);
        const maxSpeed = mobileMode ? 14 : 17;
        const speedScale = nextSpeed > maxSpeed ? maxSpeed / nextSpeed : 1;
        particle.interactionVX = nextVX * speedScale;
        particle.interactionVY = nextVY * speedScale;
      }
    }
  }


  function beginSpatialWarp(x, y, pointerId = null) {
    if (reduceMotion || finalMinuteStarted || isCelebrationLocked() || userPaused || spatialWarpActive) return;
    spatialWarpActive = true;
    warpPointerId = pointerId;
    warpX = x;
    warpY = y;
    warpStartedAt = performance.now();
    warpDemoUntil = 0;
    document.body.classList.add('is-spatial-warp');
    if (ui.experienceStatus) ui.experienceStatus.textContent = 'Пространство изгибается: удерживай, чтобы стянуть звёзды в вихрь.';
    updateDebugPanel(true);
  }

  function endSpatialWarp(x, y, options = {}) {
    if (!spatialWarpActive) return;
    const heldFor = performance.now() - warpStartedAt;
    const wasDemo = Boolean(options.demo);
    spatialWarpActive = false;
    warpDemoUntil = 0;
    warpPointerId = null;
    warpX = x;
    warpY = y;
    document.body.classList.remove('is-spatial-warp');

    if (options.cancelled) {
      for (const particle of particles) {
        particle.warpVX = 0;
        particle.warpVY = 0;
        particle.warpBoost = 0;
      }
      if (ui.experienceStatus) ui.experienceStatus.textContent = 'Искажение пространства завершено.';
      updateDebugPanel(true);
      return;
    }

    if (heldFor < 420 && !wasDemo) {
      addPersonalStar(x, y);
    } else {
      const stamp = performance.now();
      releaseSpatialWarp(x, y, wasDemo ? 1150 : heldFor, stamp);
      spatialWarpBurstVersion += 1;
      lastSpatialWarpBurst = {
        x, y,
        strength: clamp(0.74 + (wasDemo ? 1150 : heldFor) / 2400, 0.78, 1.72),
        at: stamp
      };
      if (ui.experienceStatus) ui.experienceStatus.textContent = 'Пространство расправилось. Звёзды разлетелись по всему небу!';
    }
    updateDebugPanel(true);
  }

  function runSpatialWarpDebugTest() {
    beginSpatialWarp(width / 2, height / 2, null);
    if (!spatialWarpActive) return;
    warpDemoUntil = performance.now() + 2450;
    if (ui.experienceStatus) ui.experienceStatus.textContent = 'Тест: пространство искривляется, затем звёзды разлетятся мощной волной.';
  }

  function setupExperienceControls() {
    const toolbar = ui.experienceToolbar;
    if (!toolbar) return;
    toolbar.addEventListener('click', (event) => {
      if (event.target.closest('#fullscreen-toggle')) {
        if (document.fullscreenElement) {
          const exitRequest = document.exitFullscreen && document.exitFullscreen();
          if (exitRequest && exitRequest.catch) exitRequest.catch(() => {
            if (ui.experienceStatus) ui.experienceStatus.textContent = 'Не удалось выйти из полноэкранного режима.';
          });
        } else if (document.documentElement.requestFullscreen) {
          const enterRequest = document.documentElement.requestFullscreen();
          if (enterRequest && enterRequest.catch) enterRequest.catch(() => {
            if (ui.experienceStatus) ui.experienceStatus.textContent = 'Полноэкранный режим недоступен в этом браузере.';
          });
        } else if (ui.experienceStatus) {
          ui.experienceStatus.textContent = 'Полноэкранный режим не поддерживается.';
        }
      }
    });

    if (ui.paletteSelect) ui.paletteSelect.addEventListener('change', () => {
      if (finalMinuteStarted || (celebrationStarted && celebrationPhase !== 'complete')) {
        ui.paletteSelect.value = activePalette;
        return;
      }
      setPalette(ui.paletteSelect.value);
    });

                                                                           
    if (ui.showButton) ui.showButton.addEventListener('click', () => {
      if (celebrationStarted && celebrationPhase !== 'complete') return;
      if (!finalMinuteStarted) launchShowPreview(true);
    });
    if (ui.returnButton) ui.returnButton.addEventListener('click', returnToLiveCountdown);

    if (ui.explosionSelect) {
      ui.explosionSelect.value = selectedExplosionEffect;
      ui.explosionSelect.addEventListener('change', () => {
        if (replayAvailableYear !== new Date().getFullYear() || finalMinuteStarted || isCelebrationLocked()) {
          ui.explosionSelect.value = selectedExplosionEffect;
          return;
        }
        setSelectedExplosionEffect(ui.explosionSelect.value);
      });
    }

    const syncFullscreenButton = () => {
      if (!ui.fullscreenToggle) return;
      const fullscreen = Boolean(document.fullscreenElement);
      ui.fullscreenToggle.setAttribute('aria-label', fullscreen ? 'Выйти из полноэкранного режима' : 'Включить полноэкранный режим');
      ui.fullscreenToggle.title = fullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран';
      ui.fullscreenToggle.classList.toggle('is-active', fullscreen);
    };
    document.addEventListener('fullscreenchange', syncFullscreenButton);

    document.body.dataset.palette = activePalette;
    applyPaletteTheme();
    const initialThemeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (initialThemeColorMeta) initialThemeColorMeta.setAttribute('content', getPalette().themeColor);
    if (ui.explosionSelect) ui.explosionSelect.value = selectedExplosionEffect;
    updatePersonalStarCounter();
    if (ui.interactionHint && mobileMode) ui.interactionHint.textContent = 'КОСНИСЬ: ИМЕННАЯ ЗВЕЗДА · УДЕРЖИВАЙ, ЧТОБЫ ИСКАЗИТЬ ПРОСТРАНСТВО';
    else if (ui.interactionHint) ui.interactionHint.textContent = 'КЛИК: ИМЕННАЯ ЗВЕЗДА · УДЕРЖИВАЙ, ЧТОБЫ ИСКАЗИТЬ ПРОСТРАНСТВО';
    if (ui.interactionHint) ui.interactionHint.hidden = reduceMotion;
    syncFullscreenButton();
    updateExperienceControls();
  }

  function updateDebugPanel(force = false) {
    if (!debugEnabled || !ui.debugPanel || ui.debugPanel.hidden) return;
    const stamp = performance.now();
    if (!force && stamp - lastDebugUpdate < 300) return;
    lastDebugUpdate = stamp;
    const phraseElapsed = stamp - phraseStartedAt;
    const remainingMs = Math.max(0, targetTime - nowTime());
    const mode = celebrationStarted
      ? (celebrationPhase === 'burst' ? 'ВЗРЫВ ЗВЁЗД' : (celebrationPhase === 'final-burst' ? 'ФИНАЛЬНЫЙ ВЗРЫВ' : (celebrationPhase === 'interlude' ? 'ПАУЗА ПОСЛЕ ВЗРЫВА' : (phraseSequenceComplete ? 'ФИНАЛЬНАЯ ФРАЗА' : (phraseElapsed < activePhraseAssemblyMs ? 'СБОРКА ФРАЗЫ' : 'ПОЗДРАВЛЕНИЕ')))))
      : (starCountdownNumber !== null
        ? `ЗВЁЗДЫ · ${starCountdownNumber}`
        : (finalMinuteStarted
          ? (remainingMs > VORTEX_CONVERGENCE_START_MS ? 'ЗВЁЗДНЫЙ ВИХРЬ' : (remainingMs > STAR_COUNTDOWN_START_MS ? 'СТЯГИВАНИЕ В ЦЕНТР' : 'ПОДГОТОВКА ЦИФР'))
          : 'ОТСЧЁТ'));
    if (ui.debugFps) ui.debugFps.textContent = reduceMotion ? '...' : String(fps || '…');
    if (ui.debugParticles) ui.debugParticles.textContent = String(particles.length);
    if (ui.debugGlyphs) ui.debugGlyphs.textContent = String(particles.filter((particle) => particle.isGlyphStar).length);
    if (ui.debugAmbient) ui.debugAmbient.textContent = String(particles.filter((particle) => !particle.isGlyphStar && !particle.hiddenForPhrase).length);
    if (ui.debugLimit) ui.debugLimit.textContent = String(getParticleLimit());
    if (ui.debugDpr) ui.debugDpr.textContent = `${dpr.toFixed(2)}×`;
    if (ui.debugMode) ui.debugMode.textContent = userPaused ? 'ПАУЗА' : (['burst', 'final-burst'].includes(celebrationPhase) ? `${mode} · ${activeExplosionEffect.toUpperCase()}` : mode);
    if (ui.debugClock) ui.debugClock.textContent = debugClockBase === null ? 'РЕАЛЬНОЕ' : 'ТЕСТОВОЕ';
    if (ui.debugPhrase) ui.debugPhrase.textContent = phraseIndex < 0 ? '...' : `${phraseIndex + 1}/${CELEBRATION_PHRASES.length}`;
    if (ui.debugPersonalStars) ui.debugPersonalStars.textContent = `${getPersonalStarCount()} / ${MAX_PERSONAL_STARS}`;
    if (ui.debugExplosion) ui.debugExplosion.textContent = (celebrationStarted ? activeExplosionEffect : selectedExplosionEffect).toUpperCase();
    if (ui.debugPhraseAnimation) ui.debugPhraseAnimation.textContent = phraseIndex < 0 ? '...' : phraseAnimationMode.toUpperCase();
    const activeParticleSetting = getActiveParticleLimitSetting();
    if (ui.debugDensityValue) ui.debugDensityValue.textContent = String(activeParticleSetting);
    if (ui.debugDensityLabel) ui.debugDensityLabel.textContent = mobileMode ? 'Лимит звёзд · мобильный' : 'Максимум звёзд · компьютер';
    if (ui.debugDensity) {
      ui.debugDensity.max = mobileMode ? '1200' : '3000';
      if (Number(ui.debugDensity.value) !== activeParticleSetting) ui.debugDensity.value = String(activeParticleSetting);
    }
    if (ui.debugDevice) ui.debugDevice.textContent = mobilePreviewEnabled ? 'МОБ. ПРЕВЬЮ' : (mobileMode ? 'МОБИЛЬНЫЙ' : 'ДЕСКТОП');
    if (ui.debugQuality) ui.debugQuality.textContent = `${Math.round(qualityScale * 100)}%${reduceMotion ? ' · БЕЗ ДВИЖЕНИЯ' : ''}`;
    if (ui.debugWarp) ui.debugWarp.textContent = spatialWarpActive ? `ИСКАЖЕНИЕ · ${Math.round(getSpatialWarpStrength(stamp) * 100)}%` : (celebrationPhase === 'final-burst' ? 'ФИНАЛЬНЫЙ ВЗРЫВ' : 'ПОКОЙ');
    if (ui.debugSkyProgress) ui.debugSkyProgress.textContent = `${Math.round(getYearProgress() * 100)}%`;
    if (ui.debugMobilePreview) {
      ui.debugMobilePreview.textContent = mobilePreviewEnabled ? 'Выключить мобильное превью' : 'Включить мобильное превью';
      ui.debugMobilePreview.hidden = window.innerWidth <= 760 && (mobileMedia.matches || touchMobile);
    }
    if (ui.debugPause) ui.debugPause.textContent = userPaused ? 'Продолжить звёзды' : 'Пауза анимации';
  }

  function setDebugClock(time, rate = 1) {
    debugClockBase = time;
    debugClockRealStart = Date.now();
    debugClockRate = rate;
    resetCelebration();
    renderCountdown();
    maintainDensity(true);
    renderFrame(performance.now(), 1);
    updateDebugPanel(true);
  }

  function setMobilePreview(enabled) {
    if (!debugEnabled) return;
    mobilePreviewEnabled = Boolean(enabled) && window.innerWidth > 760;
    const wasMobileMode = mobileMode;
    mobileMode = mobilePreviewEnabled || mobileMedia.matches || touchMobile;
    document.body.classList.toggle('is-mobile-mode', mobileMode);
    document.body.classList.toggle('debug-mobile-preview', mobilePreviewEnabled);
    if (wasMobileMode !== mobileMode) buildDepthStars();
    resizeCanvas();
    refreshParticleSizing();
    maintainDensity(true);
    if (celebrationStarted && celebrationPhase === 'gather' && phraseIndex >= 0) createTextTargets(getCelebrationPhrase());
    else if (!celebrationStarted && starCountdownNumber !== null) createCountdownNumberTargets(starCountdownNumber);
    renderFrame(performance.now(), 1);
    updateDebugPanel(true);
  }

  function handleViewportResize() {
    const wasMobileMode = mobileMode;
    mobileMode = mobilePreviewEnabled || mobileMedia.matches || touchMobile;
    document.body.classList.toggle('is-mobile-mode', mobileMode);
    if (wasMobileMode !== mobileMode) buildDepthStars();
    resizeCanvas();
    if (wasMobileMode !== mobileMode) {
      refreshParticleSizing();
      maintainDensity(true);
      if (celebrationStarted && celebrationPhase === 'gather' && phraseIndex >= 0) createTextTargets(getCelebrationPhrase());
      else if (!celebrationStarted && starCountdownNumber !== null) createCountdownNumberTargets(starCountdownNumber);
    }
    renderFrame(performance.now(), 1);
    updateDebugPanel(true);
  }

  function showDebugPanel(show) {
    if (!debugEnabled || !ui.debugPanel || !ui.debugToggle) return;
    ui.debugPanel.hidden = !show;
    ui.debugToggle.hidden = show;
    updateDebugPanel(true);
  }

  function handleDebugAction(action) {
    if (action === 'last-minute') {
      setDebugClock(targetTime - 60000, 1);
      ui.note.textContent = 'ТЕСТ: последние 60 секунд. Звёздный вихрь';
    } else if (action === 'converge') {
      setDebugClock(targetTime - 12500, 1);
      ui.note.textContent = 'ТЕСТ: звёзды стягиваются к центру (от 15 до 10 секунд)';
    } else if (action === 'ten-seconds') {
      setDebugClock(targetTime - 10000, 1);
      ui.note.textContent = 'ТЕСТ: звёздный отсчёт от 10 до 1';
    } else if (action === 'celebrate') {
      setDebugClock(targetTime, 1);
      startCelebration();
    } else if (action.startsWith('explosion-')) {
      const effect = action.slice('explosion-'.length);
      setSelectedExplosionEffect(effect);
      setDebugClock(targetTime, 1);
      startCelebration();
      ui.note.textContent = `ТЕСТ: ${effect.toUpperCase()} · ВЗРЫВ И ПОЗДРАВЛЕНИЯ`;
    } else if (action === 'meteor') {
      triggerMeteor(performance.now());
      renderFrame(performance.now(), 1);
    } else if (action === 'spatial-warp') {
      runSpatialWarpDebugTest();
      renderFrame(performance.now(), 1);
    } else if (action === 'scatter') {
      addInteractionPulse(width / 2, height / 2, performance.now());
      ui.note.textContent = 'ТЕСТ: звёзды разлетаются от точки нажатия';
      renderFrame(performance.now(), 1);
    } else if (action === 'personal-star') {
      addInteractionPulse(width / 2, height / 2, performance.now());
      addPersonalStar(width / 2, height / 2);
      renderFrame(performance.now(), 1);
    } else if (action === 'clear-personal-stars') {
      particles = particles.filter((particle) => !particle.isPersonalStar);
      updatePersonalStarCounter();
      maintainDensity(true);
      if (celebrationStarted && celebrationPhase === 'gather' && phraseIndex >= 0) createTextTargets(getCelebrationPhrase());
      renderFrame(performance.now(), 1);
    } else if (action === 'rebuild') {
      if (!celebrationStarted) startCelebration();
      else setCelebrationPhrase(Math.max(0, phraseIndex), performance.now());
      renderFrame(performance.now(), 1);
    } else if (action === 'next-phrase') {
      if (!celebrationStarted) startCelebration();
      else {
        const nextIndex = phraseIndex >= CELEBRATION_PHRASES.length - 1 ? 0 : phraseIndex + 1;
        setCelebrationPhrase(nextIndex, performance.now());
        renderFrame(performance.now(), 1);
      }
    } else if (action === 'reset') {
      debugClockBase = null;
      debugClockRate = 1;
      resetCelebration();
      renderCountdown();
      maintainDensity(true);
      updateExperienceControls();
    } else if (action === 'mobile-preview') {
      setMobilePreview(!mobilePreviewEnabled);
    } else if (action === 'pause') {
      userPaused = !userPaused;
      if (userPaused) {
        stopAnimation();
        renderFrame(performance.now(), 1);
      } else startAnimation();
    }
    const sceneActions = ['last-minute', 'converge', 'ten-seconds', 'celebrate', 'explosion-supernova', 'explosion-spiral', 'explosion-ring', 'meteor', 'scatter', 'spatial-warp', 'personal-star', 'clear-personal-stars', 'rebuild', 'next-phrase', 'mobile-preview'];
    if (sceneActions.includes(action)) showDebugPanel(false);
    updateDebugPanel(true);
  }

  function setupDebugMode() {
    if (!debugEnabled || !ui.debugPanel || !ui.debugToggle) return;
    ui.debugPanel.hidden = false;
    ui.debugToggle.hidden = true;
    document.body.classList.add('debug-enabled');
    ui.debugPanel.addEventListener('click', (event) => {
      const button = event.target.closest('[data-debug-action]');
      if (button) handleDebugAction(button.dataset.debugAction);
    });
    ui.debugToggle.addEventListener('click', () => showDebugPanel(true));
    const close = byId('debug-close');
    if (close) close.addEventListener('click', () => showDebugPanel(false));
    if (ui.debugDensity) {
      ui.debugDensity.addEventListener('input', () => {
        setActiveParticleLimitSetting(Number(ui.debugDensity.value));
        maintainDensity(true);
        renderFrame(performance.now(), 1);
        updateDebugPanel(true);
      });
    }
    document.addEventListener('keydown', (event) => {
      if (event.altKey && event.shiftKey && event.code === 'KeyD') {
        showDebugPanel(ui.debugPanel.hidden);
      }
    });
    updateDebugPanel(true);
  }

  if (mobilePreviewEnabled) document.body.classList.add('debug-mobile-preview');
  document.body.classList.toggle('is-mobile-mode', mobileMode);
  document.body.dataset.palette = activePalette;
  window.AfterMidnightPhysics = {
    getSnapshot() {
      return {
        enabled: !reduceMotion && !document.hidden && !userPaused,
        spatialWarp: spatialWarpActive ? {
          x: warpX,
          y: warpY,
          radius: getSpatialWarpRadius(),
          strength: getSpatialWarpStrength()
        } : null,
        burstVersion: spatialWarpBurstVersion,
        lastBurst: { ...lastSpatialWarpBurst }
      };
    },
    getSpatialWarpFieldAt(x, y, maxAcceleration = 0.5) {
      return getSpatialWarpFieldAt(x, y, maxAcceleration);
    }
  };

  window.AfterMidnightExperience = {
    addPersonalStar,
    findPersonalStarAt,
    getPersonalStars() {
      return particles.filter((particle) => particle.isPersonalStar).map((particle) => ({
        x: particle.x,
        y: particle.y,
        name: particle.author || 'Гость',
        createdAt: particle.createdAt || 0
      }));
    },
    refreshPersonalStarCount: updatePersonalStarCounter
  };

  buildStarSprites();
  buildDesktopGlyphStarSprites();
  buildMobileStarSprites();
  buildPersonalStarSprites();
  updatePersonalStarCounter();
  updateDynamicSkyAtmosphere();
  resizeCanvas();
  maintainDensity(true);
  renderCountdown();
  renderFrame(performance.now(), 1);
  setupExperienceControls();
  setupDebugMode();
  startAnimation();

                                                                                             
  window.setInterval(() => {
    if (document.hidden) return;
    renderCountdown();
    if (performance.now() - lastDensityUpdate >= COUNTDOWN_INTERVAL) {
      maintainDensity();
      lastDensityUpdate = performance.now();
    }
    if (reduceMotion) renderFrame(performance.now(), 1);
    updateExperienceControls();
    updateDebugPanel(true);
  }, COUNTDOWN_INTERVAL);

  window.addEventListener('pointermove', (event) => {
    if (event.target.closest && event.target.closest('.experience-toolbar, .debug-panel, .debug-toggle, input, textarea, select')) {
      pointerActiveUntil = 0;
      hideStarTooltip();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const localX = event.clientX - rect.left;
    const localY = event.clientY - rect.top;

    if (event.pointerType !== 'touch' && !spatialWarpActive) {
      const hoveredStar = findPersonalStarAt(localX, localY);
      if (hoveredStar) showStarTooltip(hoveredStar, event.clientX, event.clientY);
      else hideStarTooltip();
    }

    if (spatialWarpActive && (warpPointerId === null || event.pointerId === warpPointerId)) {
      warpX = localX;
      warpY = localY;
      return;
    }
    if (mobileMode || reduceMotion || event.pointerType === 'touch' || finalMinuteStarted || isCelebrationLocked()) return;
    const nx = (localX / Math.max(1, width) - 0.5) * 2;
    const ny = (localY / Math.max(1, height) - 0.5) * 2;
    targetParallaxX = -nx * 8;
    targetParallaxY = -ny * 6;
    pointerX = localX;
    pointerY = localY;
    pointerActiveUntil = performance.now() + 190;
  }, { passive: true });

  window.addEventListener('pointerdown', (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    if (event.target.closest('.experience-toolbar, .debug-panel, .debug-toggle, button, a, input, textarea, select, label')) return;
    if (finalMinuteStarted || isCelebrationLocked() || userPaused) return;
    const rect = canvas.getBoundingClientRect();
    const localX = event.clientX - rect.left;
    const localY = event.clientY - rect.top;
    const existingPersonalStar = findPersonalStarAt(localX, localY);
    if (existingPersonalStar) {
      showStarTooltip(existingPersonalStar, event.clientX, event.clientY, event.pointerType === 'touch');
      return;
    }
    hideStarTooltip();
    if (reduceMotion) {
      addPersonalStar(localX, localY);
      return;
    }
    if (canvas && typeof canvas.setPointerCapture === 'function') {
      try { canvas.setPointerCapture(event.pointerId); } catch (_) {                                        }
    }

    beginSpatialWarp(localX, localY, event.pointerId);
  }, { passive: true });

  window.addEventListener('pointerup', (event) => {
    if (!spatialWarpActive || (warpPointerId !== null && event.pointerId !== warpPointerId)) return;
    const rect = canvas.getBoundingClientRect();
    endSpatialWarp(event.clientX - rect.left, event.clientY - rect.top);
    if (canvas && typeof canvas.releasePointerCapture === 'function') {
      try { if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId); } catch (_) {                                     }
    }
  }, { passive: true });

  window.addEventListener('pointercancel', (event) => {
    if (!spatialWarpActive || (warpPointerId !== null && event.pointerId !== warpPointerId)) return;
    endSpatialWarp(warpX, warpY, { cancelled: true });
  }, { passive: true });

  window.addEventListener('pointerleave', () => {
    hideStarTooltip();
    targetParallaxX = 0;
    targetParallaxY = 0;
    pointerActiveUntil = 0;
    if (spatialWarpActive && warpPointerId === null) endSpatialWarp(warpX, warpY, { demo: true });
  }, { passive: true });

  let resizeFrame = 0;
  const scheduleViewportResize = () => {
    if (resizeFrame) window.cancelAnimationFrame(resizeFrame);
    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = 0;
      handleViewportResize();
    });
  };
  window.addEventListener('resize', scheduleViewportResize, { passive: true });
  window.addEventListener('orientationchange', scheduleViewportResize, { passive: true });
                                                                                        
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', scheduleViewportResize, { passive: true });
  }
  if (mobileMedia.addEventListener) mobileMedia.addEventListener('change', scheduleViewportResize);
  else if (mobileMedia.addListener) mobileMedia.addListener(scheduleViewportResize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (spatialWarpActive) endSpatialWarp(warpX, warpY, { cancelled: true });
      stopAnimation();
    } else {
      renderCountdown();
      renderFrame(performance.now(), 1);
      startAnimation();
    }
  });

  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onMotionPreferenceChange = (event) => {
    reduceMotion = event.matches;
    if (reduceMotion) {
      stopAnimation();
      meteors = [];
      clearMotionTrails();
      if (celebrationStarted && (celebrationPhase === 'burst' || celebrationPhase === 'interlude')) {
        setCelebrationPhrase(0, performance.now());
      } else if (celebrationStarted && celebrationPhase === 'final-burst') {
        finishCelebration(performance.now());
      }
      renderFrame(performance.now(), 1);
    } else {
      startAnimation();
    }
    updateDebugPanel(true);
  };
  if (motionPreference.addEventListener) motionPreference.addEventListener('change', onMotionPreferenceChange);
  else if (motionPreference.addListener) motionPreference.addListener(onMotionPreferenceChange);
})();
