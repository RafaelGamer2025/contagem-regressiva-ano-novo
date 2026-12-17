(() => {
  'use strict';

  const ONE_HOUR = 60 * 60 * 1000;
  const isMobile = window.matchMedia('(max-width: 800px), (pointer: coarse)').matches;
  const hasVibration = isMobile && typeof navigator.vibrate === 'function';
  const state = {
    remaining: Number(window.INITIAL_STATE.remaining_ms),
    targetYear: Number(window.INITIAL_STATE.target_year),
    phase: 'countdown',
    accelerating: false,
    accelerationUsed: false,
    manualTimeSkip: false,
    newYearCelebration: false,
    speedStage: 0,
    stageElapsed: 0,
    fireworksRemaining: 120000,
    biteChanceChecked: false,
    timeSkipRemaining: 5000,
    finalTenRemaining: 10000,
    finalTenFinishTimer: null,
    resetRemaining: 8000,
    soundUnlocked: false,
    lastFrame: performance.now(),
    lastCanvasFrame: 0,
    lastFirework: 0,
    lastVibration: 0,
    lastDisplayedSecond: -1,
    lastFireworksSecond: -1,
    lastClockSecond: -1,
    lastSpeedLabel: '',
    biteFallback: null,
  };

  const byId = (id) => document.getElementById(id);
  const ui = {
    days: byId('days'), hours: byId('hours'), minutes: byId('minutes'), seconds: byId('seconds'),
    total: byId('total-seconds'), year: byId('target-year'), phase: byId('phase-label'),
    message: byId('phase-message'), speed: byId('speed-text'),
    button: byId('accelerate-button'), buttonLabel: byId('button-label'), soundNote: byId('sound-note'),
    skipButton: byId('skip-to-day31-button'), skipLabel: byId('skip-button-label'),
    fireworks: byId('fireworks-overlay'), fireworksTimer: byId('fireworks-timer'),
    fireworksMessage: byId('fireworks-message'),
    bite: byId('bite-overlay'), biteGif: byId('bite-gif'),
    timeSkip: byId('time-skip-overlay'),
    riftCount: byId('rift-count'),
    riftCracks: Array.from(document.querySelectorAll('.fracture-progress')),
    reset: byId('reset-overlay'), toast: byId('toast'), clock: byId('brasilia-clock'),
  };
  const crucified = byId('crucified-audio');
  const heaven = byId('heaven-audio');
  const timeSkipAudio = byId('time-skip-audio');
  const biteAudio = byId('bite-audio');
  const kingCrimson = byId('king-crimson-audio');
  const clockFormatter = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  crucified.volume = 0.42;
  heaven.volume = 0.78;
  timeSkipAudio.volume = 0.9;
  biteAudio.volume = 0.95;
  kingCrimson.volume = 0.9;
  ui.year.textContent = String(state.targetYear);

  const pad = (n, width = 2) => String(n).padStart(width, '0');
  const formatTotalSeconds = (ms) => Math.max(0, Math.ceil(ms / 1000)).toLocaleString('pt-BR');

  function updateClock() {
    const now = new Date();
    const second = Math.floor(now.getTime() / 1000);
    if (second === state.lastClockSecond) return;
    state.lastClockSecond = second;
    ui.clock.textContent = clockFormatter.format(now);
  }

  function showToast(text) {
    ui.toast.textContent = text;
    ui.toast.classList.add('visible');
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => ui.toast.classList.remove('visible'), 2600);
  }

  function paintCountdown(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    if (total === state.lastDisplayedSecond) return;
    state.lastDisplayedSecond = total;
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    ui.days.textContent = pad(days, 3);
    ui.hours.textContent = pad(hours);
    ui.minutes.textContent = pad(minutes);
    ui.seconds.textContent = pad(seconds);
    ui.total.textContent = formatTotalSeconds(ms);
  }

  function setSpeedLabel() {
    const label = state.accelerating
      ? `ACELERANDO · ${(2 ** Math.min(state.speedStage + 1, 30)).toLocaleString('pt-BR')}×`
      : 'VELOCIDADE NORMAL';
    if (label === state.lastSpeedLabel) return;
    state.lastSpeedLabel = label;
    ui.speed.textContent = label;
  }

  function playCrucified() {
    if (!state.soundUnlocked || !crucified.paused) return;
    crucified.play().catch(() => {
      ui.soundNote.textContent = 'O navegador bloqueou o áudio. Toque em Acelerar para tentar de novo.';
    });
  }

  async function startAccelerationAudio() {
    state.soundUnlocked = true;
    playCrucified();
    heaven.currentTime = 0;
    try {
      await heaven.play();
      ui.soundNote.textContent = '';
      return true;
    } catch (_) {
      showToast('Permita o áudio no navegador para ouvir a trilha.');
      return false;
    }
  }

  function beginFireworks(duration = 120000, newYearCelebration = false) {
    if (state.phase !== 'countdown') return;
    state.phase = 'fireworks';
    state.remaining = duration;
    state.fireworksRemaining = duration;
    state.biteChanceChecked = duration < 60000;
    state.newYearCelebration = newYearCelebration;
    state.lastFireworksSecond = -1;
    state.accelerating = false;
    state.manualTimeSkip = false;
    document.body.classList.remove('is-accelerating');
    ui.fireworks.classList.add('active');
    ui.fireworks.setAttribute('aria-hidden', 'false');
    ui.phase.innerHTML = '<span class="eyebrow-line"></span> A ÚLTIMA CONTAGEM';
    ui.message.textContent = newYearCelebration
      ? 'Feliz Ano Novo!'
      : 'Fogos no céu. O ano novo está chegando!';
    ui.fireworksMessage.textContent = newYearCelebration
      ? 'Que este novo ano comece com tudo!'
      : 'O céu inteiro está esperando a virada.';
    ui.button.disabled = state.soundUnlocked;
    ui.buttonLabel.textContent = state.soundUnlocked ? 'É quase meia-noite' : 'Ativar som';
    ui.skipButton.disabled = true;
    ui.soundNote.textContent = state.soundUnlocked ? '' : 'Toque em um botão para liberar o áudio.';
    paintFireworksTimer();
  }

  function paintFireworksTimer() {
    const total = Math.max(0, Math.ceil(state.fireworksRemaining / 1000));
    if (total === state.lastFireworksSecond) return;
    state.lastFireworksSecond = total;
    ui.fireworksTimer.textContent = `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
  }

  function stopNewYearTracks() {
    crucified.pause();
    crucified.currentTime = 0;
    heaven.pause();
    heaven.currentTime = 0;
  }

  function beginBite() {
    if (state.phase !== 'fireworks') return;
    state.phase = 'bite';
    document.body.classList.remove('is-time-skipping', 'is-final-ten');
    ui.timeSkip.classList.remove('active', 'counting');
    ui.timeSkip.setAttribute('aria-hidden', 'true');
    ui.fireworks.classList.remove('active');
    ui.fireworks.setAttribute('aria-hidden', 'true');
    ui.bite.classList.add('active');
    ui.bite.setAttribute('aria-hidden', 'false');
    stopNewYearTracks();
    biteAudio.currentTime = 0;
    biteAudio.onended = () => startUniversalReset();
    state.biteFallback = window.setTimeout(() => startUniversalReset(), 10000);
    biteAudio.play().catch(() => window.setTimeout(() => startUniversalReset(), 1200));
  }

  function beginTimeSkip(playAudio = true, manual = false) {
    if (state.phase !== (manual ? 'countdown' : 'fireworks')) return;
    state.phase = 'time-skip';
    state.manualTimeSkip = manual;
    state.timeSkipRemaining = 5000;
    ui.timeSkip.classList.remove('counting');
    ui.timeSkip.dataset.riftProgress = '0';
    ui.riftCount.textContent = '00:00:00';
    ui.riftCracks.forEach((crack) => crack.classList.remove('opened'));
    stopNewYearTracks();
    ui.fireworks.classList.remove('active');
    ui.fireworks.setAttribute('aria-hidden', 'true');
    document.body.classList.add('is-time-skipping');
    ui.timeSkip.classList.add('active');
    ui.timeSkip.setAttribute('aria-hidden', 'false');
    timeSkipAudio.currentTime = 0;
    if (playAudio) timeSkipAudio.play().catch(() => {});
    else timeSkipAudio.pause();
  }

  function beginFinalTenSeconds() {
    if (state.phase !== 'time-skip') return;
    state.phase = 'final-ten';
    state.remaining = 10000;
    state.finalTenRemaining = 10000;
    state.finalTenFinishTimer = null;
    document.body.classList.remove('is-time-skipping');
    document.body.classList.add('is-final-ten');
    ui.timeSkip.classList.add('counting');
    ui.riftCount.textContent = '00:00:00';
    kingCrimson.pause();
    kingCrimson.currentTime = 0;
    kingCrimson.play().catch(() => showToast('O navegador bloqueou o áudio da contagem final.'));
  }

  function startUniversalReset(withMadeInHeaven = false) {
    if (state.phase === 'reset') return;
    window.clearTimeout(state.biteFallback);
    window.clearTimeout(state.finalTenFinishTimer);
    state.phase = 'reset';
    state.newYearCelebration = false;
    state.resetRemaining = 8000;
    state.lastFirework = 0;
    particles = [];
    stopNewYearTracks();
    biteAudio.pause();
    timeSkipAudio.pause();
    kingCrimson.pause();
    ui.bite.classList.remove('active');
    ui.bite.setAttribute('aria-hidden', 'true');
    ui.fireworks.classList.remove('active');
    ui.fireworks.setAttribute('aria-hidden', 'true');
    ui.timeSkip.classList.remove('active');
    ui.timeSkip.setAttribute('aria-hidden', 'true');
    ui.reset.classList.add('active');
    ui.reset.setAttribute('aria-hidden', 'false');
    document.body.classList.remove('is-time-skipping', 'is-final-ten');
    ui.timeSkip.classList.remove('active', 'counting');
    ui.timeSkip.removeAttribute('data-rift-progress');
    ui.timeSkip.setAttribute('aria-hidden', 'true');
    document.body.classList.add('is-resetting', 'is-universe-reset');
    if (withMadeInHeaven && state.accelerationUsed) {
      heaven.currentTime = 0;
      heaven.play().catch(() => {});
    }
  }

  function resolveNewYear() {
    stopNewYearTracks();
    if (state.accelerationUsed) {
      resolveAcceleratedEvent();
    } else {
      beginTimeSkip();
    }
  }

  function resolveAcceleratedEvent() {
    stopNewYearTracks();
    if (Math.random() < 0.5) {
      state.phase = 'fireworks';
      beginBite();
    } else {
      startUniversalReset(true);
    }
  }

  function finishReset() {
    state.remaining = ONE_HOUR;
    state.phase = 'countdown';
    state.accelerating = false;
    state.accelerationUsed = false;
    state.manualTimeSkip = false;
    state.speedStage = 0;
    state.stageElapsed = 0;
    state.lastFirework = 0;
    state.lastDisplayedSecond = -1;
    document.body.classList.remove('is-resetting', 'is-universe-reset', 'is-accelerating');
    ui.year.textContent = String(state.targetYear);
    ui.phase.innerHTML = '<span class="eyebrow-line"></span> CONTAGEM PARA <span id="target-year"></span>';
    document.getElementById('target-year').textContent = String(state.targetYear);
    ui.message.textContent = 'Cada segundo nos aproxima de um novo começo.';
    ui.soundNote.textContent = '';
    ui.button.disabled = false;
    ui.buttonLabel.textContent = 'Acelerar';
    ui.skipButton.disabled = false;
    ui.skipLabel.textContent = 'Pular para os 10 segundos';
    ui.reset.classList.remove('active');
    ui.reset.setAttribute('aria-hidden', 'true');
    paintCountdown(state.remaining);
    setSpeedLabel();
    playCrucified();
  }

  function prepareManualTimeSkip(currentState) {
    currentState.remaining = 10000;
    currentState.manualTimeSkip = true;
    currentState.accelerationUsed = false;
  }

  function shouldResolveManualTimeSkipAsAccelerated(currentState) {
    return currentState.manualTimeSkip && currentState.accelerationUsed;
  }

  function shouldOpenManualRift(randomValue) {
    return randomValue < 0.1;
  }

  function jumpToDay31() {
    if (state.phase !== 'countdown' || ui.skipButton.disabled) return;
    prepareManualTimeSkip(state);
    state.biteChanceChecked = true;
    state.accelerating = false;
    state.speedStage = 0;
    state.stageElapsed = 0;
    document.body.classList.remove('is-accelerating');
    ui.button.disabled = true;
    ui.buttonLabel.textContent = 'Acelerar';
    ui.message.textContent = 'Cada segundo nos aproxima de um novo começo.';
    ui.soundNote.textContent = '';
    ui.skipButton.disabled = true;
    ui.skipLabel.textContent = 'Faltam 10 segundos';
    state.lastDisplayedSecond = -1;
    paintCountdown(state.remaining);
    stopNewYearTracks();
    timeSkipAudio.currentTime = 0;
    state.soundUnlocked = true;
    timeSkipAudio.play().catch(() => showToast('O navegador bloqueou o áudio Time Skip.'));
    kingCrimson.pause();
    kingCrimson.currentTime = 0;
  }

  ui.skipButton.addEventListener('click', jumpToDay31);

  ui.button.addEventListener('click', async () => {
    if (state.phase === 'fireworks' && !state.soundUnlocked) {
      state.soundUnlocked = true;
      ui.button.disabled = true;
      ui.buttonLabel.textContent = 'É quase meia-noite';
      ui.soundNote.textContent = '';
      playCrucified();
      return;
    }
    if (state.phase !== 'countdown') return;
    if (state.accelerating) {
      const soundOk = await startAccelerationAudio();
      if (soundOk) {
        ui.button.disabled = true;
        ui.buttonLabel.textContent = 'Acelerando';
      }
      return;
    }
    state.accelerating = true;
    state.accelerationUsed = true;
    state.speedStage = 0;
    state.stageElapsed = 0;
    document.body.classList.add('is-accelerating');
    ui.button.disabled = true;
    ui.buttonLabel.textContent = 'Acelerando';
    ui.message.textContent = 'A cada segundo, o tempo corre duas vezes mais rápido.';
    setSpeedLabel();
    const soundOk = await startAccelerationAudio();
    if (!soundOk && state.phase === 'countdown') {
      ui.button.disabled = false;
      ui.buttonLabel.textContent = 'Ativar som';
    }
  });

  // O canvas reduz densidade e resolução em celulares; textos e relógios só atualizam quando mudam.
  const canvas = byId('sky');
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let dpr = 1;
  let stars = [];
  let particles = [];
  const particleLimit = isMobile ? 240 : 700;
  const vibrationCooldown = 300;

  function resizeCanvas() {
    dpr = 1;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(isMobile ? 50 : 100, Math.floor(width * height / (isMobile ? 15000 : 12000)));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * width, y: Math.random() * height,
      r: Math.random() * 1.1 + .2, a: Math.random() * .58 + .12,
      phase: Math.random() * Math.PI * 2, drift: Math.random() * .16 + .025,
    }));
  }

  function vibrateForFirework(now) {
    if (!hasVibration || now - state.lastVibration < vibrationCooldown) return;
    state.lastVibration = now;
    try { navigator.vibrate(12); } catch (_) { /* Sem API ou permissão: mantém os efeitos visuais. */ }
  }

  function explode(x, y, grand = false, now = performance.now()) {
    vibrateForFirework(now);
    const colors = ['#b9a8ff', '#8fc5ff', '#ffd3a1', '#f4a9e8', '#fff2b0', '#e5e1ff', '#ff91b9'];
    const baseCount = isMobile ? 34 : (grand ? 105 : 70);
    const extraCount = isMobile ? 16 : (grand ? 45 : 30);
    const count = Math.min(baseCount + Math.floor(Math.random() * extraCount), particleLimit - particles.length);
    const color = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * (isMobile ? 2.7 : 3.8) + .55;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: 1, decay: Math.random() * .014 + .009, radius: Math.random() * 1.7 + .55, color });
    }
  }

  function launchRocket(x, targetY) {
    if (particles.length >= particleLimit) return;
    particles.push({ x, y: height + 5, vx: (Math.random() - .5) * .7,
      vy: -(Math.random() * 3.4 + 5.2), life: 1, decay: .012,
      radius: 2, color: '#fff4c2', rocket: true, targetY });
  }

  function renderSky(now) {
    const targetFps = state.phase === 'fireworks' ? (isMobile ? 24 : 30) : (isMobile ? 15 : 20);
    const elapsed = now - state.lastCanvasFrame;
    if (elapsed < 1000 / targetFps) return;
    const frameScale = state.lastCanvasFrame === 0 ? 1 : Math.min(elapsed / (1000 / 60), 3);
    state.lastCanvasFrame = now;
    ctx.clearRect(0, 0, width, height);
    for (const star of stars) {
      const twinkle = .56 + .44 * Math.sin(now * .001 * star.drift * 24 + star.phase);
      ctx.globalAlpha = star.a * twinkle;
      ctx.fillStyle = '#e0ddff';
      ctx.beginPath(); ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (state.phase === 'fireworks' && now - state.lastFirework > (isMobile ? 520 : 430)) {
      state.lastFirework = now;
      const burstCount = isMobile ? 1 : 2;
      for (let i = 0; i < burstCount; i += 1) {
        const x = width * (.1 + Math.random() * .8);
        const y = height * (.09 + Math.random() * .52);
        if (isMobile || Math.random() > .3) launchRocket(x, y);
        else explode(x, y, Math.random() > .5, now);
      }
    }

    const alive = [];
    for (const p of particles) {
      p.x += p.vx * frameScale; p.y += p.vy * frameScale;
      if (p.rocket && p.y <= p.targetY) {
        explode(p.x, p.y, false, now);
        continue;
      }
      p.vx *= p.rocket ? .995 ** frameScale : .988 ** frameScale;
      p.vy = p.rocket
        ? p.vy + .035 * frameScale
        : p.vy * (.988 ** frameScale) + .012 * frameScale;
      p.life -= p.decay * frameScale;
      if (p.life <= 0) continue;
      alive.push(p);
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.shadowBlur = p.rocket && !isMobile ? 4 : 0;
      if (p.rocket && !isMobile) ctx.shadowColor = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius * (p.rocket ? 1 : p.life), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    particles = alive;
  }

  function advanceAcceleratedTime(elapsed) {
    let left = elapsed;
    let safety = 0;
    while (left > 0 && state.phase === 'countdown' && safety++ < 40) {
      const stageSpeed = 2 ** Math.min(state.speedStage + 1, 30);
      const inStage = state.speedStage >= 29 ? left : Math.min(left, 1000 - state.stageElapsed);
      const nextRemaining = state.remaining - inStage * stageSpeed;
      if (nextRemaining <= 120000) {
        state.remaining = 120000; beginFireworks(); return;
      }
      state.remaining = nextRemaining;
      state.stageElapsed += inStage;
      left -= inStage;
      if (state.stageElapsed >= 1000 - .01 && state.speedStage < 29) {
        state.stageElapsed = 0; state.speedStage += 1;
      }
    }
    if (state.phase === 'countdown' && left > 0) {
      const nextRemaining = state.remaining - left * (2 ** Math.min(state.speedStage + 1, 30));
      if (nextRemaining <= 120000) { state.remaining = 120000; beginFireworks(); }
      else state.remaining = nextRemaining;
    }
  }

  function frame(now) {
    const elapsed = Math.max(0, Math.min(now - state.lastFrame, 60000));
    state.lastFrame = now;
    if (state.phase === 'countdown') {
      if (state.manualTimeSkip) {
        state.remaining = Math.max(0, state.remaining - elapsed);
        if (state.remaining <= 0) {
          if (shouldOpenManualRift(Math.random())) {
            beginTimeSkip(false, true);
          } else {
            timeSkipAudio.pause();
            timeSkipAudio.currentTime = 0;
            beginFireworks(10000, true);
          }
        }
      } else if (state.accelerating) advanceAcceleratedTime(elapsed);
      else if (state.remaining - elapsed <= 120000) { state.remaining = 120000; beginFireworks(); }
      else state.remaining -= elapsed;
      paintCountdown(state.remaining);
      setSpeedLabel();
    } else if (state.phase === 'fireworks') {
      state.fireworksRemaining = Math.max(0, state.fireworksRemaining - elapsed);
      paintFireworksTimer();
      if (!state.biteChanceChecked && state.fireworksRemaining <= 60000) {
        state.biteChanceChecked = true;
        if (state.accelerationUsed) resolveAcceleratedEvent();
        else if (Math.random() < 0.5) beginBite();
      }
      if (state.phase === 'fireworks' && state.fireworksRemaining <= 0) {
        if (state.newYearCelebration) {
          state.newYearCelebration = false;
          startUniversalReset();
        } else {
          resolveNewYear();
        }
      }
    } else if (state.phase === 'time-skip') {
      state.timeSkipRemaining = Math.max(0, state.timeSkipRemaining - elapsed);
      if (state.timeSkipRemaining <= 0) beginFinalTenSeconds();
    } else if (state.phase === 'final-ten') {
      state.finalTenRemaining = Math.max(0, state.finalTenRemaining - elapsed);
      const count = Math.min(10, Math.floor((10000 - state.finalTenRemaining) / 1000));
      const previousCount = Number(ui.timeSkip.dataset.riftProgress);
      for (let index = previousCount; index < count; index += 1) {
        ui.riftCracks[index].classList.add('opened');
      }
      ui.timeSkip.dataset.riftProgress = String(count);
      ui.riftCount.textContent = `00:00:${pad(count)}`;
      if (state.finalTenRemaining <= 0 && state.finalTenFinishTimer === null) {
        state.finalTenFinishTimer = window.setTimeout(() => {
          if (shouldResolveManualTimeSkipAsAccelerated(state)) resolveAcceleratedEvent();
          else startUniversalReset();
        }, 800);
      }
    } else if (state.phase === 'reset') {
      state.resetRemaining = Math.max(0, state.resetRemaining - elapsed);
      if (state.resetRemaining <= 0) finishReset();
    }
    updateClock();
    renderSky(now);
    requestAnimationFrame(frame);
  }

  resizeCanvas();
  window.addEventListener('resize', resizeCanvas, { passive: true });
  updateClock();
  paintCountdown(state.remaining);
  if (state.remaining <= 120000) beginFireworks();
  requestAnimationFrame(frame);
})();
