/* ==========================================================================
   Mustafa Fatih Bal • Ortak Atölye Çekirdeği JS
   Ses · Konfeti · Tema · Tam Ekran · Maskot Rehber · Kalıcı Puan/İlerleme
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'mfb_atolye_ilerleme_v1';

  function loadProgress() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  function saveProgress(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {}
  }

  let audioCtx = null;
  let soundOn = true;

  function playSound(type) {
    if (!soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      if (type === 'win') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          const o = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(f, now + i * 0.07);
          g.gain.setValueAtTime(0.13, now + i * 0.07);
          g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.22);
          o.connect(g); g.connect(audioCtx.destination);
          o.start(now + i * 0.07); o.stop(now + i * 0.07 + 0.24);
        });
        return;
      }
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.connect(g); g.connect(audioCtx.destination);
      if (type === 'click') {
        o.type = 'sine';
        o.frequency.setValueAtTime(520, now);
        o.frequency.exponentialRampToValueAtTime(720, now + 0.05);
        g.gain.setValueAtTime(0.07, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        o.start(now); o.stop(now + 0.065);
      } else if (type === 'add') {
        o.type = 'sine';
        o.frequency.setValueAtTime(380, now);
        o.frequency.exponentialRampToValueAtTime(620, now + 0.07);
        g.gain.setValueAtTime(0.11, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        o.start(now); o.stop(now + 0.09);
      } else if (type === 'wrong') {
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(210, now);
        o.frequency.linearRampToValueAtTime(140, now + 0.18);
        g.gain.setValueAtTime(0.11, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        o.start(now); o.stop(now + 0.22);
      }
    } catch {}
  }

  let confettiParts = [];
  let confettiCanvas = null;
  let confettiCtx = null;

  function fireConfetti() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!confettiCanvas) {
      confettiCanvas = document.createElement('canvas');
      confettiCanvas.className = 'mfb-confetti';
      confettiCanvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(confettiCanvas);
      confettiCtx = confettiCanvas.getContext('2d');
    }
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
    const cols = ['#c85a17', '#1d70d4', '#118a61', '#d99516', '#be3b67', '#5e4fd4'];
    confettiParts = Array.from({ length: 68 }, (_, i) => ({
      x: window.innerWidth * (0.28 + Math.random() * 0.44),
      y: window.innerHeight * 0.38,
      vx: (Math.random() - 0.5) * 12,
      vy: -Math.random() * 10 - 3,
      s: 5 + Math.random() * 5,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.24,
      c: cols[i % cols.length],
      life: 1
    }));
    const tick = () => {
      if (!confettiParts.length) { confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height); return; }
      confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      for (let i = confettiParts.length - 1; i >= 0; i--) {
        const p = confettiParts[i];
        p.x += p.vx; p.y += p.vy; p.vy += 0.28; p.r += p.vr; p.life -= 0.015;
        if (p.life <= 0) { confettiParts.splice(i, 1); continue; }
        confettiCtx.save();
        confettiCtx.globalAlpha = p.life;
        confettiCtx.translate(p.x, p.y);
        confettiCtx.rotate(p.r);
        confettiCtx.fillStyle = p.c;
        confettiCtx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.65);
        confettiCtx.restore();
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function initShell(cfg) {
    const base = cfg.assetBase || 'cekirdek/assets/';
    const poses = window.__MFB_ASSETS__ || {
      logo:     base + 'mfb_logo.webp',
      ogretmen: base + 'maskot_ogretmen.webp',
      anlatim:  base + 'maskot_anlatim.webp',
      pufnokta: base + 'maskot_pufnokta.webp',
      dusunen:  base + 'maskot_dusunen.webp',
      buyutec:  base + 'maskot_buyutec.webp',
      basari:   base + 'maskot_basari.webp'
    };

    const prog = loadProgress();
    const rec = prog[cfg.kod] || { puan: 0, tamam: false };
    let score = rec.puan || 0;
    let tipIdx = 0;

    // Topbar kurulumu
    const header = document.createElement('header');
    header.className = 'mfb-topbar';
    const isFile = location.protocol === 'file:';
    const vitrinHref = isFile ? '../atolyeler.html' : '/atolyeler.html';
    const tabsHtml = (cfg.sekmeler || []).map((s, idx) =>
      `<button class="mfb-tab ${idx === 0 ? 'active' : ''}" role="tab" aria-selected="${idx === 0}" data-mfb-tab="${s.id}">` +
      `<span aria-hidden="true">${s.ikon}</span><span>${s.ad}</span></button>`
    ).join('');

    header.innerHTML = `
      <div class="mfb-brand">
        <a class="mfb-back-pill" href="${vitrinHref}" title="7. Sınıf Atölyeler Vitrinine Dön">
          <span aria-hidden="true">←</span><span>Atölyeler</span>
        </a>
        <img src="${poses.logo}" alt="Mustafa Fatih Bal" class="mfb-logo" width="40" height="40" />
        <div class="mfb-titles">
          <h1 class="mfb-title">${cfg.baslik}</h1>
          <div class="mfb-sub">
            <span class="mfb-owner">Mustafa Fatih Bal</span>
            <span aria-hidden="true">•</span>
            <span>7. Sınıf Matematik · ${cfg.kod}</span>
          </div>
        </div>
      </div>
      <nav class="mfb-tabs" role="tablist" aria-label="Atölye modları">${tabsHtml}</nav>
      <div class="mfb-utils">
        <div class="mfb-score-pill" title="Bu atölyedeki puanın">
          <span style="color:var(--gold)" aria-hidden="true">★</span>
          <span id="mfb-score-val" class="tabular">${score}</span>
        </div>
        <button class="mfb-icon-btn" id="mfb-btn-sound" aria-label="Ses aç/kapat" title="Ses">🔊</button>
        <button class="mfb-icon-btn" id="mfb-btn-theme" aria-label="Aydınlık veya koyu tema" title="Tema">🌙</button>
        <button class="mfb-icon-btn" id="mfb-btn-fs" aria-label="Tam ekran akıllı tahta" title="Tam Ekran">⛶</button>
      </div>`;
    document.body.prepend(header);

    // Maskot rehber kurulumu
    const mascotEl = document.createElement('section');
    mascotEl.className = 'mfb-mascot-wrap';
    mascotEl.setAttribute('aria-label', 'Mustafa Fatih Bal Rehber Maskotu');
    mascotEl.innerHTML = `
      <button class="mfb-mascot-pill" id="mfb-mascot-open" hidden aria-label="Maskot rehberi aç">
        <img src="${poses.logo}" alt="" width="30" height="30" />
        <span>MFB Rehber</span>
      </button>
      <div class="mfb-mascot-stage" id="mfb-mascot-stage">
        <img id="mfb-mascot-img" src="${poses.ogretmen}" alt="Mustafa Fatih Bal Maskotu" class="mfb-mascot-img" width="96" height="158" />
        <div class="mfb-bubble" role="status" aria-live="polite">
          <div class="mfb-bubble-head">
            <span class="mfb-bubble-author">Mustafa Fatih Bal</span>
            <div class="mfb-bubble-ctrls">
              <button class="mfb-bubble-tip" id="mfb-btn-tip">Püf Nokta</button>
              <button class="mfb-bubble-min" id="mfb-mascot-min" aria-label="Maskotu küçült">−</button>
            </div>
          </div>
          <p class="mfb-bubble-text" id="mfb-bubble-text">${cfg.karsilama || 'Hoş geldin! Adım adım keşfederek öğrenelim.'}</p>
        </div>
      </div>`;
    document.body.appendChild(mascotEl);

    // Toast
    const toastEl = document.createElement('div');
    toastEl.className = 'mfb-toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastEl);

    let toastTimer = null;
    function toast(msg) {
      toastEl.textContent = msg;
      toastEl.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2500);
    }

    function setMascot(pose, text) {
      const img = document.getElementById('mfb-mascot-img');
      const src = poses[pose] || poses.ogretmen;
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      img.classList.remove('pop');
      void img.offsetWidth;
      img.classList.add('pop');
      document.getElementById('mfb-bubble-text').textContent = text;
    }

    function addScore(pts, markDone = false) {
      score += pts;
      document.getElementById('mfb-score-val').textContent = score;
      const p = loadProgress();
      const cur = p[cfg.kod] || { puan: 0, tamam: false };
      p[cfg.kod] = { puan: Math.max(cur.puan || 0, score), tamam: cur.tamam || markDone };
      saveProgress(p);
    }

    // Düğme olayları
    document.getElementById('mfb-btn-sound').addEventListener('click', (e) => {
      soundOn = !soundOn;
      e.currentTarget.textContent = soundOn ? '🔊' : '🔇';
      toast(soundOn ? 'Ses açıldı.' : 'Ses kapatıldı.');
    });

    document.getElementById('mfb-btn-theme').addEventListener('click', (e) => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      e.currentTarget.textContent = next === 'dark' ? '☀️' : '🌙';
      playSound('click');
      if (cfg.onTheme) cfg.onTheme(next);
    });

    document.getElementById('mfb-btn-fs').addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });

    document.getElementById('mfb-mascot-min').addEventListener('click', () => {
      document.getElementById('mfb-mascot-stage').style.display = 'none';
      document.getElementById('mfb-mascot-open').hidden = false;
    });

    document.getElementById('mfb-mascot-open').addEventListener('click', () => {
      document.getElementById('mfb-mascot-stage').style.display = 'flex';
      document.getElementById('mfb-mascot-open').hidden = true;
      playSound('click');
    });

    const tips = cfg.pufNoktalar || [];
    document.getElementById('mfb-btn-tip').addEventListener('click', () => {
      if (!tips.length) return;
      setMascot('pufnokta', tips[tipIdx % tips.length]);
      tipIdx++;
      playSound('click');
    });

    // Sekme geçişleri
    header.querySelectorAll('.mfb-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.mfbTab;
        header.querySelectorAll('.mfb-tab').forEach((b) => {
          const a = b === btn;
          b.classList.toggle('active', a);
          b.setAttribute('aria-selected', a ? 'true' : 'false');
        });
        document.querySelectorAll('.mfb-pane').forEach((p) => {
          p.classList.toggle('active', p.id === `pane-${id}`);
        });
        playSound('click');
        if (cfg.onTab) cfg.onTab(id);
      });
    });

    return { setMascot, addScore, playSound, fireConfetti, toast, getTheme: () => document.documentElement.getAttribute('data-theme') || 'light' };
  }

  window.MFBAtolye = { initShell, loadProgress, playSound, fireConfetti };
})();
