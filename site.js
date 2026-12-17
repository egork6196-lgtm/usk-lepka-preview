(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const $$ = (q, ctx = document) => [...ctx.querySelectorAll(q)];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const rootQuery = new URLSearchParams(location.search);

  document.documentElement.classList.add('js-ready');

  /* =========================================================================
     0. LEGACY URL REDIRECTS (WordPress search & ?attachment_id=)
     ========================================================================= */
  if (location.pathname === '/' && rootQuery.get('s')) {
    location.replace('/usk-lepka-preview/каталог/?q=' + encodeURIComponent(rootQuery.get('s')) + '#изделия');
    return;
  }
  if (location.pathname === '/' && /^\d+$/.test(rootQuery.get('attachment_id') || '')) {
    fetch('/usk-lepka-preview/assets/attachment-map.json')
      .then((r) => r.json())
      .then((map) => {
        const target = map[rootQuery.get('attachment_id')];
        if (typeof target === 'string' && target.startsWith('/') && !target.startsWith('//')) {
          location.replace(target);
        }
      })
      .catch(() => {});
  }

  /* =========================================================================
     1. DIALOG HELPER (Mobile Menu, Spec Drawer, Lightbox)
     ========================================================================= */
  function wireDialog(dialog) {
    if (!dialog) return;
    const closeBtn = dialog.querySelector('[data-close]');
    if (closeBtn) closeBtn.addEventListener('click', () => dialog.close());
    let downOutside = false;
    const isOutside = (ev) => {
      const r = dialog.getBoundingClientRect();
      return ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
    };
    dialog.addEventListener('pointerdown', (ev) => {
      downOutside = ev.target === dialog && isOutside(ev);
    });
    dialog.addEventListener('click', (ev) => {
      if (downOutside && ev.target === dialog && isOutside(ev)) dialog.close();
      downOutside = false;
    });
  }

  /* =========================================================================
     2. SEAMLESS -> LIVING FLOATING HEADER + VISUAL MEGA-MENU
     ========================================================================= */
  const header = $('header');
  const mega = $('mega');
  const megaToggle = document.querySelector('.mega-toggle');
  const menuGroup = document.querySelector('.nav-group');
  const mobileMenu = $('mobile-menu');
  const mobileOpen = document.querySelector('[data-mobile-open]');
  const heroStage = $('hero-stage');

  const setMega = (open) => {
    if (!mega || !megaToggle) return;
    mega.hidden = !open;
    megaToggle.setAttribute('aria-expanded', String(open));
    header?.classList.toggle('mega-open', open);
  };

  if (mobileMenu && mobileOpen) {
    wireDialog(mobileMenu);
    mobileOpen.addEventListener('click', () => {
      setMega(false);
      mobileMenu.showModal();
    });
    mobileMenu.addEventListener('close', () => mobileOpen.focus({ preventScroll: true }));
    $$('a', mobileMenu).forEach((a) => a.addEventListener('click', () => mobileMenu.close()));
  }

  if (mega && megaToggle && header) {
    megaToggle.addEventListener('click', () => setMega(mega.hidden));
    document.addEventListener('click', (ev) => {
      if (!header.contains(ev.target)) setMega(false);
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && !mega.hidden) {
        setMega(false);
        megaToggle.focus();
      }
    });
    if (finePointer.matches && menuGroup) {
      let tid = 0;
      const enter = () => { clearTimeout(tid); setMega(true); };
      const leave = () => { tid = setTimeout(() => setMega(false), 180); };
      menuGroup.addEventListener('pointerenter', enter);
      menuGroup.addEventListener('pointerleave', leave);
      mega.addEventListener('pointerenter', () => clearTimeout(tid));
      mega.addEventListener('pointerleave', leave);
    }
  }

  let scrollTick = false;
  let lastY = window.scrollY;
  let driftTimer = 0;

  function updateHeaderState() {
    const y = window.scrollY;
    const dy = y - lastY;
    lastY = y;

    const doc = document.documentElement;
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    const pct = Math.max(0, Math.min(1, y / maxScroll));
    header?.style.setProperty('--scroll-pct', pct.toFixed(4));

    const detached = heroStage ? y > 36 : y > 24;
    header?.classList.toggle('is-scrolled', detached);
    if (!heroStage) {
      document.body.classList.toggle('has-floating-header', detached);
    }

    // Subtle living spring-drift reacting to scroll momentum (always visible & accessible)
    if (detached && !reducedMotion.matches && header && !header.classList.contains('mega-open')) {
      const impulse = Math.max(-4, Math.min(4, dy * 0.14));
      header.style.setProperty('--header-drift', impulse.toFixed(1) + 'px');
      clearTimeout(driftTimer);
      driftTimer = setTimeout(() => header.style.setProperty('--header-drift', '0px'), 150);
    } else if (header) {
      header.style.setProperty('--header-drift', '0px');
    }

    if (heroStage) {
      const rect = heroStage.getBoundingClientRect();
      document.body.classList.toggle('show-mobile-cta', rect.bottom <= window.innerHeight * 0.45);
      if (!reducedMotion.matches && rect.bottom > 0) {
        const shift = Math.min(92, Math.max(0, y * 0.16));
        heroStage.style.setProperty('--hero-parallax', shift.toFixed(1) + 'px');
      }
    }
    scrollTick = false;
  }
  updateHeaderState();
  window.addEventListener('scroll', () => {
    if (!scrollTick) {
      scrollTick = true;
      requestAnimationFrame(updateHeaderState);
    }
  }, { passive: true });

  /* =========================================================================
     3. PURE CINEMATIC HERO VIDEO + CURSOR RAKING LIGHT (ZERO STAGE OVERLAYS)
     ========================================================================= */
  const heroVideo = $('hero-video');
  if (heroStage && heroVideo) {
    const heroLight = heroStage.querySelector('.hero-light');
    if (reducedMotion.matches) {
      heroVideo.hidden = true;
    } else {
      heroVideo.addEventListener('ended', () => {
        // Zero-seek seamless handoff to the bit-identical hero-v2-end.webp directly underneath
        heroVideo.classList.add('is-done');
      }, { once: true });
      const playPromise = heroVideo.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
    }

    if (heroLight && finePointer.matches && !reducedMotion.matches) {
      let lx = 68, ly = 46, tx = 68, ty = 46, lraf = 0;
      const stepLight = () => {
        lraf = 0;
        lx += (tx - lx) * 0.09;
        ly += (ty - ly) * 0.09;
        heroLight.style.setProperty('--light-x', lx.toFixed(1) + '%');
        heroLight.style.setProperty('--light-y', ly.toFixed(1) + '%');
        if (Math.abs(tx - lx) > 0.12 || Math.abs(ty - ly) > 0.12) lraf = requestAnimationFrame(stepLight);
      };
      heroStage.addEventListener('pointermove', (ev) => {
        tx = Math.max(12, Math.min(92, (ev.clientX / Math.max(1, window.innerWidth)) * 100));
        ty = Math.max(12, Math.min(86, (ev.clientY / Math.max(1, window.innerHeight)) * 100));
        if (!lraf) lraf = requestAnimationFrame(stepLight);
      }, { passive: true });
    }
  }

  /* =========================================================================
     4. LIVE INTERACTIVE ARCHITECTURAL GRID CANVAS (CURSOR-ILLUMINATED CELLS)
     ========================================================================= */
  function initLiveGrids() {
    const canvases = $$('[data-live-grid]');
    if (!canvases.length) return;

    const CELL = 74;
    const RADIUS = 250;

    canvases.forEach((canvas) => {
      const section = canvas.closest('section') || canvas.parentElement;
      const ctx = canvas.getContext('2d');
      if (!ctx || !section) return;

      let w = 0, h = 0, dpr = 1;
      let mx = -9999, my = -9999, sx = -9999, sy = -9999;
      let active = false;
      let intensity = 0;
      let visible = true;
      let raf = 0;
      let t0 = performance.now();

      function resize() {
        const rect = section.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = Math.max(1, Math.round(rect.width));
        h = Math.max(1, Math.round(rect.height));
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        draw(performance.now());
      }

      function draw(now) {
        raf = 0;
        ctx.clearRect(0, 0, w, h);

        // Smooth pointer inertia
        if (active) {
          if (sx < -1000) { sx = mx; sy = my; }
          sx += (mx - sx) * 0.16;
          sy += (my - sy) * 0.16;
          intensity += (1 - intensity) * 0.14;
        } else {
          intensity *= 0.91;
        }

        // Base delicate drafting grid
        ctx.strokeStyle = 'rgba(84, 29, 48, 0.048)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= w; x += CELL) {
          ctx.moveTo(x + 0.5, 0);
          ctx.lineTo(x + 0.5, h);
        }
        for (let y = 0; y <= h; y += CELL) {
          ctx.moveTo(0, y + 0.5);
          ctx.lineTo(w, y + 0.5);
        }
        ctx.stroke();

        // Subtle base crosshairs at intersections
        ctx.strokeStyle = 'rgba(184, 139, 88, 0.12)';
        ctx.beginPath();
        for (let x = CELL; x < w; x += CELL) {
          for (let y = CELL; y < h; y += CELL) {
            ctx.moveTo(x - 3, y + 0.5);
            ctx.lineTo(x + 4, y + 0.5);
            ctx.moveTo(x + 0.5, y - 3);
            ctx.lineTo(x + 0.5, y + 4);
          }
        }
        ctx.stroke();

        // Ambient breathing architectural light point when cursor isn't over section
        const elapsed = (now - t0) * 0.00035;
        const ax = w * (0.5 + 0.34 * Math.cos(elapsed));
        const ay = h * (0.45 + 0.28 * Math.sin(elapsed * 1.3));
        const px = intensity > 0.02 ? sx : ax;
        const py = intensity > 0.02 ? sy : ay;
        const power = intensity > 0.02 ? intensity : (reducedMotion.matches ? 0 : 0.34);

        if (power > 0.01) {
          const minCol = Math.max(0, Math.floor((px - RADIUS) / CELL));
          const maxCol = Math.min(Math.ceil(w / CELL), Math.ceil((px + RADIUS) / CELL));
          const minRow = Math.max(0, Math.floor((py - RADIUS) / CELL));
          const maxRow = Math.min(Math.ceil(h / CELL), Math.ceil((py + RADIUS) / CELL));

          // Soft ambient glow behind illuminated cells
          const halo = ctx.createRadialGradient(px, py, 0, px, py, RADIUS);
          halo.addColorStop(0, `rgba(217, 172, 118, ${(0.11 * power).toFixed(4)})`);
          halo.addColorStop(0.55, `rgba(135, 38, 70, ${(0.045 * power).toFixed(4)})`);
          halo.addColorStop(1, 'rgba(217, 172, 118, 0)');
          ctx.fillStyle = halo;
          ctx.fillRect(Math.max(0, px - RADIUS), Math.max(0, py - RADIUS), RADIUS * 2, RADIUS * 2);

          // Highlight square cell perimeters & inner tint around cursor
          for (let col = minCol; col < maxCol; col++) {
            for (let row = minRow; row < maxRow; row++) {
              const cx = col * CELL + CELL * 0.5;
              const cy = row * CELL + CELL * 0.5;
              const dist = Math.hypot(cx - px, cy - py);
              if (dist > RADIUS) continue;
              const f = Math.pow(1 - dist / RADIUS, 1.85) * power;
              const rx = col * CELL + 0.5;
              const ry = row * CELL + 0.5;

              if (f > 0.16) {
                ctx.fillStyle = `rgba(217, 172, 118, ${(f * 0.09).toFixed(4)})`;
                ctx.fillRect(rx + 1, ry + 1, CELL - 2, CELL - 2);
              }
              ctx.strokeStyle = `rgba(184, 139, 88, ${(f * 0.58).toFixed(4)})`;
              ctx.lineWidth = 1.15;
              ctx.strokeRect(rx, ry, CELL, CELL);
            }
          }

          // Illuminated glowing '+' crosshairs at nearby grid intersections
          for (let col = minCol; col <= maxCol; col++) {
            for (let row = minRow; row <= maxRow; row++) {
              const ix = col * CELL;
              const iy = row * CELL;
              const dist = Math.hypot(ix - px, iy - py);
              if (dist > RADIUS) continue;
              const f = Math.pow(1 - dist / RADIUS, 1.45) * power;
              const arm = 4.5 + f * 5.5;

              ctx.strokeStyle = `rgba(135, 38, 70, ${(f * 0.72).toFixed(4)})`;
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(ix - arm, iy + 0.5);
              ctx.lineTo(ix + arm, iy + 0.5);
              ctx.moveTo(ix + 0.5, iy - arm);
              ctx.lineTo(ix + 0.5, iy + arm);
              ctx.stroke();

              if (f > 0.35) {
                ctx.fillStyle = `rgba(217, 172, 118, ${(f * 0.95).toFixed(4)})`;
                ctx.beginPath();
                ctx.arc(ix + 0.5, iy + 0.5, 2.2 * f, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }

        if (visible && !reducedMotion.matches) {
          raf = requestAnimationFrame(draw);
        }
      }

      const startLoop = () => {
        if (!raf && visible && !reducedMotion.matches) raf = requestAnimationFrame(draw);
      };

      if (finePointer.matches) {
        section.addEventListener('pointermove', (ev) => {
          const r = section.getBoundingClientRect();
          mx = ev.clientX - r.left;
          my = ev.clientY - r.top;
          active = true;
          startLoop();
        }, { passive: true });
        section.addEventListener('pointerleave', () => {
          active = false;
        });
      }

      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
          visible = entries[0].isIntersecting;
          if (visible) startLoop();
          else if (raf) { cancelAnimationFrame(raf); raf = 0; }
        }, { rootMargin: '120px' });
        io.observe(section);
      }

      if ('ResizeObserver' in window) {
        new ResizeObserver(resize).observe(section);
      } else {
        window.addEventListener('resize', resize, { passive: true });
      }
      resize();
      startLoop();
    });
  }
  initLiveGrids();

  /* =========================================================================
     4B. BUILDER'S LASER LEVEL & ARCHITECTURAL MILLIMETER RULERS (SWISS CAD)
     ========================================================================= */
  function initLaserLevels() {
    const zones = $$('[data-laser-level]');
    if (!zones.length) return;

    const CELL = 74;
    const RADIUS = 240;
    const MONO = '600 9.5px ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

    zones.forEach((zone) => {
      const canvas = zone.querySelector('.laser-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) return;

      let w = 0, h = 0, dpr = 1;
      let mx = 0, my = 0, tx = 0, ty = 0;
      let lastClientX = -9999, lastClientY = -9999;
      let hover = false;
      let overContent = false;
      let beamAmp = 0.42;
      let chipAmp = 0;
      let visible = false;
      let raf = 0;
      let lastNow = performance.now();

      function resize() {
        const cr = canvas.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = Math.max(1, Math.round(cr.width));
        h = Math.max(1, Math.round(cr.height));
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        if (mx === 0 && my === 0) {
          mx = tx = w * 0.78;
          my = ty = h * 0.42;
        }
        draw(performance.now(), true);
      }

      function draw(now, singleShot = false) {
        raf = 0;
        const dt = Math.min(0.05, Math.max(0.004, (now - lastNow) / 1000));
        lastNow = now;

        const zr = zone.getBoundingClientRect();
        const cr = canvas.getBoundingClientRect();
        // Exact document scroll depth inside this zone (stays 1:1 anchored through all sticky phases!)
        const docY = Math.max(0, cr.top - zr.top);

        if (hover && lastClientX > -500) {
          tx = lastClientX - cr.left;
          ty = lastClientY - cr.top;
        } else if (!reducedMotion.matches) {
          // Gentle calm architectural level scan when pointer is outside the zone
          tx = w * (0.50 + Math.cos(now * 0.00042) * 0.34);
          ty = h * (0.48 + Math.sin(now * 0.00034) * 0.24);
        }

        const k = 1 - Math.exp(-10.5 * dt);
        mx += (tx - mx) * k;
        my += (ty - my) * k;
        const targetBeam = hover ? (overContent ? 0.62 : 1.0) : (reducedMotion.matches ? 0 : 0.42);
        const targetChip = (hover && !overContent && w >= 900) ? 1.0 : 0.0;
        beamAmp += (targetBeam - beamAmp) * (1 - Math.exp(-6 * dt));
        chipAmp += (targetChip - chipAmp) * (1 - Math.exp(-9 * dt));

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        // 1. Page-anchored 74px architectural base grid (seamless with upper catalog section!)
        const yOff = -((docY % CELL + CELL) % CELL);
        ctx.strokeStyle = 'rgba(84, 29, 48, 0.044)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= w; x += CELL) {
          ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h);
        }
        for (let y = yOff; y <= h; y += CELL) {
          ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5);
        }
        ctx.stroke();

        // Subtle gold crosshairs at page-anchored grid nodes
        ctx.strokeStyle = 'rgba(184, 139, 88, 0.12)';
        ctx.beginPath();
        for (let x = CELL; x < w; x += CELL) {
          for (let y = yOff; y < h; y += CELL) {
            if (y < 0) continue;
            ctx.moveTo(x - 3, y + 0.5); ctx.lineTo(x + 4, y + 0.5);
            ctx.moveTo(x + 0.5, y - 3); ctx.lineTo(x + 0.5, y + 4);
          }
        }
        ctx.stroke();

        // 2. Cursor-illuminated square cells & brass nodes around pointer
        if (beamAmp > 0.04) {
          const minCol = Math.max(0, Math.floor((mx - RADIUS) / CELL));
          const maxCol = Math.min(Math.ceil(w / CELL), Math.ceil((mx + RADIUS) / CELL));
          const minRow = Math.floor((my - yOff - RADIUS) / CELL);
          const maxRow = Math.ceil((my - yOff + RADIUS) / CELL);

          for (let col = minCol; col < maxCol; col++) {
            for (let row = minRow; row < maxRow; row++) {
              const rx = col * CELL + 0.5;
              const ry = yOff + row * CELL + 0.5;
              const d = Math.hypot(rx + CELL * 0.5 - mx, ry + CELL * 0.5 - my);
              if (d > RADIUS) continue;
              const f = Math.pow(1 - d / RADIUS, 2.0) * beamAmp;
              if (f > 0.14) {
                ctx.fillStyle = `rgba(217, 172, 118, ${(f * 0.068).toFixed(4)})`;
                ctx.fillRect(rx + 1, ry + 1, CELL - 2, CELL - 2);
              }
              ctx.strokeStyle = `rgba(184, 139, 88, ${(f * 0.42).toFixed(4)})`;
              ctx.lineWidth = 1;
              ctx.strokeRect(rx, ry, CELL, CELL);
            }
          }
        }

        // 3. Perimeter Architectural Millimeter Ruler Scales (scroll-anchored 1:1!)
        const showFullRuler = w >= 1060;
        const railL = showFullRuler ? 26.5 : 10.5;
        const railR = w - (showFullRuler ? 26.5 : 10.5);
        const tickOff10 = -((docY % 10 + 10) % 10);
        const startWorldY = Math.floor(docY / 10) * 10;

        ctx.save();
        ctx.strokeStyle = 'rgba(84, 29, 48, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        // Left vertical elevation scale rail
        ctx.moveTo(railL, 0); ctx.lineTo(railL, h);
        // Right vertical mirror scale rail
        ctx.moveTo(railR, 0); ctx.lineTo(railR, h);

        for (let i = 0; i * 10 + tickOff10 <= h; i++) {
          const sy = Math.round(i * 10 + tickOff10) + 0.5;
          const worldY = startWorldY + i * 10;
          const major = worldY % 100 === 0;
          const mid = worldY % 50 === 0;
          const lenL = showFullRuler ? (major ? 14 : mid ? 8.5 : 4) : (major ? 7 : 3);
          ctx.moveTo(railL, sy); ctx.lineTo(railL - lenL, sy);
          if (major || mid) {
            const lenR = showFullRuler ? (major ? 12 : 6) : (major ? 6 : 3);
            ctx.moveTo(railR, sy); ctx.lineTo(railR + lenR, sy);
          }
        }
        ctx.stroke();

        // Crisp vertical elevation numbers on wide desktop margins (scrolls 1:1 with document!)
        if (showFullRuler) {
          ctx.font = MONO;
          ctx.fillStyle = 'rgba(84, 29, 48, 0.42)';
          const first100 = Math.ceil(docY / 100) * 100;
          for (let wy = first100; wy - docY < h - 24; wy += 100) {
            const sy = wy - docY;
            if (sy < 32) continue;
            ctx.save();
            ctx.translate(10, sy + 14);
            ctx.rotate(-Math.PI * 0.5);
            ctx.fillText(String(Math.round(wy * 2.5)).padStart(4, '0'), 0, 0);
            ctx.restore();
          }
        }

        // 4. Full-Span Builder's Laser Level Beams (Horizontal + Vertical hairlines!)
        if (beamAmp > 0.04) {
          const ly = Math.round(my) + 0.5;
          const lx = Math.round(mx) + 0.5;

          // Whisper-soft studio laser aura along active axes
          const hAura = ctx.createLinearGradient(0, ly - 9, 0, ly + 9);
          hAura.addColorStop(0, 'rgba(135, 38, 70, 0)');
          hAura.addColorStop(0.5, `rgba(135, 38, 70, ${(0.075 * beamAmp).toFixed(4)})`);
          hAura.addColorStop(1, 'rgba(135, 38, 70, 0)');
          ctx.fillStyle = hAura;
          ctx.fillRect(railL, ly - 9, railR - railL, 18);

          const vAura = ctx.createLinearGradient(lx - 9, 0, lx + 9, 0);
          vAura.addColorStop(0, 'rgba(184, 139, 88, 0)');
          vAura.addColorStop(0.5, `rgba(184, 139, 88, ${(0.075 * beamAmp).toFixed(4)})`);
          vAura.addColorStop(1, 'rgba(184, 139, 88, 0)');
          ctx.fillStyle = vAura;
          ctx.fillRect(lx - 9, 0, 18, h);

          // Razor-sharp horizontal burgundy & vertical gold laser level lines
          ctx.strokeStyle = `rgba(135, 38, 70, ${(0.40 * beamAmp).toFixed(4)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(railL, ly); ctx.lineTo(railR, ly);
          ctx.stroke();

          ctx.strokeStyle = `rgba(184, 139, 88, ${(0.44 * beamAmp).toFixed(4)})`;
          ctx.beginPath();
          ctx.moveTo(lx, 0); ctx.lineTo(lx, h);
          ctx.stroke();

          // Illuminate every 74px grid intersection along both laser axes!
          ctx.fillStyle = `rgba(184, 139, 88, ${(0.72 * beamAmp).toFixed(4)})`;
          for (let x = CELL; x < railR; x += CELL) {
            if (x > railL) ctx.fillRect(x - 1.5, ly - 1.5, 3, 3);
          }
          ctx.fillStyle = `rgba(135, 38, 70, ${(0.58 * beamAmp).toFixed(4)})`;
          for (let y = yOff; y < h; y += CELL) {
            if (y > 0) ctx.fillRect(lx - 1.5, y - 1.5, 3, 3);
          }

          // Active square cell crisp perimeter frame
          const cellX = Math.floor(mx / CELL) * CELL + 0.5;
          const cellY = yOff + Math.floor((my - yOff) / CELL) * CELL + 0.5;
          ctx.strokeStyle = `rgba(135, 38, 70, ${(0.28 * beamAmp).toFixed(4)})`;
          ctx.lineWidth = 1.1;
          ctx.strokeRect(cellX, cellY, CELL, CELL);

          // Sliding vernier level triangles on Left & Right millimeter scales!
          ctx.fillStyle = `rgba(135, 38, 70, ${(0.88 * beamAmp).toFixed(4)})`;
          ctx.beginPath();
          ctx.moveTo(railL, ly); ctx.lineTo(railL - 8, ly - 4.5); ctx.lineTo(railL - 8, ly + 4.5);
          ctx.closePath(); ctx.fill();

          ctx.fillStyle = `rgba(184, 139, 88, ${(0.86 * beamAmp).toFixed(4)})`;
          ctx.beginPath();
          ctx.moveTo(railR, ly); ctx.lineTo(railR + 8, ly - 4.5); ctx.lineTo(railR + 8, ly + 4.5);
          ctx.closePath(); ctx.fill();

          // Target crosshair ring & coordinate readout (cleanly visible in open space, fades over cards!)
          if (chipAmp > 0.04) {
            ctx.strokeStyle = `rgba(135, 38, 70, ${(0.74 * chipAmp).toFixed(4)})`;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.arc(mx, my, 10, 0, Math.PI * 2);
            ctx.stroke();

            const mmX = Math.round(mx * 2.5);
            const mmY = Math.round((docY + my) * 2.5);
            const label = `X ${mmX} · Y ${mmY}`;
            const boxX = (mx + 136 > railR) ? mx - 128 : mx + 14;
            const boxY = (my < 34) ? my + 12 : my - 22;

            ctx.font = MONO;
            ctx.fillStyle = `rgba(255, 252, 246, ${(0.90 * chipAmp).toFixed(4)})`;
            ctx.fillRect(boxX, boxY, 114, 17);
            ctx.strokeStyle = `rgba(184, 139, 88, ${(0.52 * chipAmp).toFixed(4)})`;
            ctx.strokeRect(boxX + 0.5, boxY + 0.5, 113, 16);
            ctx.fillStyle = `rgba(135, 38, 70, ${(0.92 * chipAmp).toFixed(4)})`;
            ctx.fillText(label, boxX + 8, boxY + 12);
          }
        }
        ctx.restore();

        if (!singleShot && visible && !reducedMotion.matches) {
          raf = requestAnimationFrame((t) => draw(t, false));
        }
      }

      const startLoop = () => {
        if (!raf && visible && !reducedMotion.matches) {
          lastNow = performance.now();
          raf = requestAnimationFrame((t) => draw(t, false));
        }
      };

      if (finePointer.matches) {
        zone.addEventListener('pointermove', (ev) => {
          lastClientX = ev.clientX;
          lastClientY = ev.clientY;
          hover = true;
          overContent = Boolean(ev.target && ev.target.closest('a, button, input, p, h1, h2, h3, .section-head, .split-stage, .service-item, .service-visual-wrap, .architect-card, .review-card, .atelier-photos figure'));
          startLoop();
        }, { passive: true });
        zone.addEventListener('pointerleave', () => {
          hover = false;
          overContent = false;
        }, { passive: true });
      }

      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
          visible = entries[0].isIntersecting;
          if (visible) startLoop();
          else if (raf) { cancelAnimationFrame(raf); raf = 0; }
        }, { rootMargin: '160px 0px' });
        io.observe(zone);
      } else {
        visible = true;
      }

      window.addEventListener('resize', resize, { passive: true });
      resize();
      startLoop();
    });
  }
  initLaserLevels();

  /* =========================================================================
     5. SPOTLIGHT, 3D CARD TILT PARALLAX & SCROLL REVEAL
     ========================================================================= */
  if (finePointer.matches && !reducedMotion.matches) {
    $$('[data-spotlight]').forEach((el) => {
      el.addEventListener('pointermove', (ev) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (ev.clientX - r.left).toFixed(0) + 'px');
        el.style.setProperty('--my', (ev.clientY - r.top).toFixed(0) + 'px');
      }, { passive: true });
    });

    $$('[data-tilt]').forEach((card) => {
      let frame = 0;
      let tx = 0, ty = 0;
      const apply = () => {
        frame = 0;
        const rx = (-ty * 3.4).toFixed(2);
        const ry = (tx * 3.8).toFixed(2);
        const px = (-tx * 7).toFixed(1);
        const py = (-ty * 6).toFixed(1);
        card.style.setProperty('--rx', rx + 'deg');
        card.style.setProperty('--ry', ry + 'deg');
        card.style.setProperty('--px', px + 'px');
        card.style.setProperty('--py', py + 'px');
      };
      card.addEventListener('pointerenter', () => card.classList.add('is-tilting'));
      card.addEventListener('pointermove', (ev) => {
        const r = card.getBoundingClientRect();
        tx = Math.max(-1, Math.min(1, ((ev.clientX - r.left) / Math.max(1, r.width)) * 2 - 1));
        ty = Math.max(-1, Math.min(1, ((ev.clientY - r.top) / Math.max(1, r.height)) * 2 - 1));
        if (!frame) frame = requestAnimationFrame(apply);
      }, { passive: true });
      card.addEventListener('pointerleave', () => {
        if (frame) { cancelAnimationFrame(frame); frame = 0; }
        card.classList.remove('is-tilting');
        card.style.removeProperty('--rx');
        card.style.removeProperty('--ry');
        card.style.removeProperty('--px');
        card.style.removeProperty('--py');
      });
    });

  }

  /* =========================================================================
     5B. FOOTER GOLD SPOTLIGHT + INQUIRY CORNICE PROFILE EXTRUSION + SCROLL TOP
     ========================================================================= */
  $$('[data-scroll-top]').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    });
  });

  function initFooterGypsumCast() {
    const monumentWrap = document.querySelector('[data-foot-monument]');
    const monumentText = monumentWrap?.querySelector('.foot-monument');
    if (!monumentWrap || !monumentText) return;

    const isTouch = !finePointer.matches;
    let sx = 50, sy = 50, stx = 50, sty = 50;
    let sx2 = 50, sy2 = 50, sx3 = 50, sy3 = 50;
    let rad = isTouch ? 240 : 0, tRad = isTouch ? 240 : 0;
    let rad2 = 0, rad3 = 0;
    let opa = isTouch ? 0.92 : 0;
    let sHover = false, visible = false, raf = 0, lastNow = performance.now();

    function render(now) {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;

      if (isTouch && !reducedMotion.matches) {
        stx = 50 + Math.cos(now * 0.00048) * 32;
        sty = 50 + Math.sin(now * 0.00072) * 14;
      }

      // Main solidification wave locks responsively to cursor, while 2 setting-plaster trail lobes follow smoothly!
      const k1 = 1 - Math.exp(-11 * dt);
      const k2 = 1 - Math.exp(-4.2 * dt);
      const k3 = 1 - Math.exp(-2.1 * dt);
      sx += (stx - sx) * k1; sy += (sty - sy) * k1;
      sx2 += (sx - sx2) * k2; sy2 += (sy - sy2) * k2;
      sx3 += (sx2 - sx3) * k3; sy3 += (sy2 - sy3) * k3;

      const targetR = sHover ? 320 : (isTouch ? 240 : 0);
      const targetR2 = sHover ? 245 : 0;
      const targetR3 = sHover ? 185 : 0;
      const targetOpa = (sHover || isTouch) ? 1.0 : 0.0;

      const kr = 1 - Math.exp(-(sHover ? 5.2 : 2.6) * dt);
      rad += (targetR - rad) * kr;
      rad2 += (targetR2 - rad2) * (1 - Math.exp(-2.8 * dt));
      rad3 += (targetR3 - rad3) * (1 - Math.exp(-1.9 * dt));
      opa += (targetOpa - opa) * (1 - Math.exp(-(sHover ? 8.0 : 2.8) * dt));

      monumentText.style.setProperty('--fx', sx.toFixed(2) + '%');
      monumentText.style.setProperty('--fy', sy.toFixed(2) + '%');
      monumentText.style.setProperty('--fx2', sx2.toFixed(2) + '%');
      monumentText.style.setProperty('--fy2', sy2.toFixed(2) + '%');
      monumentText.style.setProperty('--fx3', sx3.toFixed(2) + '%');
      monumentText.style.setProperty('--fy3', sy3.toFixed(2) + '%');
      monumentText.style.setProperty('--fr', rad.toFixed(1) + 'px');
      monumentText.style.setProperty('--fr2', rad2.toFixed(1) + 'px');
      monumentText.style.setProperty('--fr3', rad3.toFixed(1) + 'px');
      monumentText.style.setProperty('--fglow', opa.toFixed(3));

      const active = sHover || isTouch || rad > 1.5 || rad3 > 1.5 || opa > 0.01;
      if (visible && active && !reducedMotion.matches) raf = requestAnimationFrame(render);
    }

    const startLoop = () => {
      if (!raf && visible && !reducedMotion.matches) {
        lastNow = performance.now();
        raf = requestAnimationFrame(render);
      }
    };

    if (finePointer.matches) {
      monumentWrap.addEventListener('pointerenter', (ev) => {
        const r = monumentText.getBoundingClientRect();
        const nx = Math.max(0, Math.min(100, ((ev.clientX - r.left) / Math.max(1, r.width)) * 100));
        const ny = Math.max(0, Math.min(100, ((ev.clientY - r.top) / Math.max(1, r.height)) * 100));
        if (rad < 5) { sx = sx2 = sx3 = stx = nx; sy = sy2 = sy3 = sty = ny; }
        sHover = true;
        startLoop();
      }, { passive: true });
      monumentWrap.addEventListener('pointermove', (ev) => {
        const r = monumentText.getBoundingClientRect();
        stx = Math.max(0, Math.min(100, ((ev.clientX - r.left) / Math.max(1, r.width)) * 100));
        sty = Math.max(0, Math.min(100, ((ev.clientY - r.top) / Math.max(1, r.height)) * 100));
        sHover = true;
        startLoop();
      }, { passive: true });
      monumentWrap.addEventListener('pointerleave', () => {
        sHover = false;
        startLoop();
      }, { passive: true });
    }

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible && (sHover || isTouch)) startLoop();
        else if (!visible && raf) { cancelAnimationFrame(raf); raf = 0; }
      }, { rootMargin: '120px 0px' });
      io.observe(monumentWrap);
    } else {
      visible = true;
    }
    if (isTouch) startLoop();
  }
  initFooterGypsumCast();

  function initInquiryCornice() {
    const canvas = document.querySelector('[data-inquiry-cornice]');
    if (!canvas) return;
    const section = canvas.closest('section');
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!section || !ctx) return;

    let w = 1, h = 46, dpr = 1, p = reducedMotion.matches ? 1 : 0, target = p;
    let visible = false, raf = 0, lastNow = performance.now();

    const qstep = (t) => {
      const x = Math.max(0, Math.min(1, t));
      return x * x * x * (x * (x * 6 - 15) + 10);
    };

    function resize() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, Math.round(r.width));
      h = Math.max(1, Math.round(r.height));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      draw(performance.now(), true);
    }

    function draw(now, singleShot = false) {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;

      const sr = section.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      target = reducedMotion.matches ? 1 : Math.max(0, Math.min(1, (vh * 0.94 - sr.top) / Math.max(180, vh * 0.45)));
      p += (target - p) * (1 - Math.exp(-4.5 * dt));

      const ep = qstep(p);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      if (ep > 0.005) {
        const ex = w * ep;
        const rails = [
          { y: 8, lw: 1.35, col: 'rgba(217, 172, 118, 0.58)' },
          { y: 12, lw: 0.75, col: 'rgba(255, 245, 224, 0.36)' },
          { y: 17, lw: 0.95, col: 'rgba(217, 172, 118, 0.44)' },
          { y: 27, lw: 1.1, col: 'rgba(217, 172, 118, 0.34)' },
          { y: 34, lw: 0.8, col: 'rgba(217, 172, 118, 0.22)' }
        ];
        rails.forEach((rl, idx) => {
          const rp = Math.max(0, Math.min(1, (ep - idx * 0.025) / (1 - idx * 0.025)));
          if (rp <= 0.004) return;
          ctx.strokeStyle = rl.col;
          ctx.lineWidth = rl.lw;
          ctx.beginPath();
          ctx.moveTo(0, rl.y + 0.5);
          ctx.lineTo(w * rp, rl.y + 0.5);
          ctx.stroke();
        });

        // Delicate classical antique-gold dentil rhythm band
        if (ep > 0.1) {
          ctx.fillStyle = 'rgba(217, 172, 118, 0.30)';
          for (let x = 18; x < ex - 10; x += 26) {
            ctx.fillRect(x, 19.5, 10, 4.5);
          }
        }

        // Subtle warm brass glint at leading extrusion tip while drawing
        if (ep > 0.02 && ep < 0.985) {
          const grad = ctx.createRadialGradient(ex, 21, 1, ex, 21, 26);
          grad.addColorStop(0, 'rgba(255, 248, 232, 0.92)');
          grad.addColorStop(0.5, 'rgba(217, 172, 118, 0.42)');
          grad.addColorStop(1, 'rgba(217, 172, 118, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath(); ctx.arc(ex, 21, 26, 0, Math.PI * 2); ctx.fill();
        }
      }

      if (!singleShot && visible && !reducedMotion.matches) {
        raf = requestAnimationFrame((t) => draw(t, false));
      }
    }

    const startLoop = () => {
      if (!raf && visible && !reducedMotion.matches) {
        lastNow = performance.now();
        raf = requestAnimationFrame((t) => draw(t, false));
      }
    };

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible) startLoop();
        else if (raf) { cancelAnimationFrame(raf); raf = 0; }
      }, { rootMargin: '140px 0px' });
      io.observe(section);
    } else {
      visible = true;
    }

    window.addEventListener('resize', resize, { passive: true });
    resize();
    startLoop();
  }
  initInquiryCornice();

  const reveals = $$('[data-reveal]');
  if ('IntersectionObserver' in window && !reducedMotion.matches) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('is-visible');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-visible'));
  }

  /* =========================================================================
     6. PERSISTENT SPECIFICATION DRAWER
     ========================================================================= */
  const SPEC_KEY = 'usk_spec_v2';
  const drawer = $('spec-drawer');
  const drawerList = $('drawer-list');
  const drawerEmpty = $('drawer-empty');
  const drawerFoot = $('drawer-foot');
  const drawerTotal = $('drawer-total');
  const drawerCount = $('drawer-count');
  const specTriggers = $$('[data-spec-open]');
  const specBadges = $$('[data-spec-badge]');
  const drawerClear = $('drawer-clear');
  const drawerGoQuote = $('drawer-go-quote');

  wireDialog(drawer);

  function loadSpec() {
    try {
      const raw = JSON.parse(localStorage.getItem(SPEC_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }
  let specItems = loadSpec();

  function parsePriceNumber(str) {
    if (!str || !/руб/i.test(str)) return 0;
    const digits = String(str).replace(/\s+/g, '').match(/\d+/);
    return digits ? Number(digits[0]) : 0;
  }

  function unitLabel(priceStr) {
    return /м\.п\./i.test(priceStr || '') ? 'м.п.' : 'шт.';
  }

  function formatRub(n) {
    return n.toLocaleString('ru-RU') + ' ₽';
  }

  function saveSpec(pulse = false) {
    try { localStorage.setItem(SPEC_KEY, JSON.stringify(specItems)); } catch {}
    renderSpecUI(pulse);
  }

  function renderSpecUI(pulse = false) {
    const totalCount = specItems.reduce((sum, x) => sum + (x.qty || 1), 0);
    specBadges.forEach((b) => { b.textContent = String(totalCount); });
    if (pulse) {
      specTriggers.forEach((t) => {
        t.classList.remove('pulse');
        void t.offsetWidth;
        t.classList.add('pulse');
      });
    }

    const ids = new Set(specItems.map((x) => x.id));
    $$('[data-add-spec]').forEach((btn) => {
      const added = ids.has(btn.dataset.id);
      btn.classList.toggle('is-added', added);
      btn.setAttribute('aria-pressed', String(added));
      const label = btn.querySelector('span');
      if (label) label.textContent = added ? 'В подборке' : (btn.dataset.label || 'В подборку');
    });

    if (drawerList && drawerEmpty && drawerFoot) {
      if (drawerCount) drawerCount.textContent = totalCount ? `Позиций: ${specItems.length} (${totalCount} ед.)` : 'Подборка пуста';
      drawerEmpty.hidden = specItems.length > 0;
      drawerFoot.hidden = specItems.length === 0;

      drawerList.replaceChildren(...specItems.map((item) => {
        const row = document.createElement('div');
        row.className = 'drawer-item';

        const pic = document.createElement('div');
        pic.className = 'drawer-item-pic';
        const img = document.createElement('img');
        img.src = item.img;
        img.alt = item.name;
        pic.append(img);

        const content = document.createElement('div');
        const top = document.createElement('div');
        top.className = 'drawer-item-top';
        const a = document.createElement('a');
        a.href = item.path;
        a.textContent = item.name;
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'drawer-remove';
        rm.textContent = 'Убрать';
        rm.addEventListener('click', () => {
          specItems = specItems.filter((x) => x.id !== item.id);
          saveSpec(false);
        });
        top.append(a, rm);

        const meta = document.createElement('p');
        meta.className = 'drawer-item-meta';
        meta.textContent = [item.spec, item.price || 'Цена по запросу'].filter(Boolean).join(' · ');

        const ctrl = document.createElement('div');
        ctrl.className = 'drawer-item-controls';
        const stepper = document.createElement('div');
        stepper.className = 'qty-stepper';
        const minus = document.createElement('button');
        minus.type = 'button';
        minus.textContent = '−';
        minus.setAttribute('aria-label', 'Уменьшить количество');
        const qtyEl = document.createElement('span');
        qtyEl.textContent = `${item.qty} ${unitLabel(item.price)}`;
        const plus = document.createElement('button');
        plus.type = 'button';
        plus.textContent = '+';
        plus.setAttribute('aria-label', 'Увеличить количество');
        minus.addEventListener('click', () => {
          if (item.qty > 1) item.qty -= 1;
          else specItems = specItems.filter((x) => x.id !== item.id);
          saveSpec(false);
        });
        plus.addEventListener('click', () => {
          item.qty = Math.min(999, (item.qty || 1) + 1);
          saveSpec(false);
        });
        stepper.append(minus, qtyEl, plus);

        const linePrice = document.createElement('strong');
        linePrice.className = 'num';
        const unitP = parsePriceNumber(item.price);
        linePrice.style.fontSize = '0.86rem';
        linePrice.style.color = 'var(--wine-vivid)';
        linePrice.textContent = unitP ? formatRub(unitP * item.qty) : 'По запросу';

        ctrl.append(stepper, linePrice);
        content.append(top, meta, ctrl);
        row.append(pic, content);
        return row;
      }));

      if (drawerTotal) {
        let sum = 0;
        let hasInquiry = false;
        specItems.forEach((it) => {
          const p = parsePriceNumber(it.price);
          if (p) sum += p * (it.qty || 1);
          else hasInquiry = true;
        });
        drawerTotal.textContent = sum
          ? formatRub(sum) + (hasInquiry ? ' + по запросу' : '')
          : 'По запросу';
      }
    }

    const formSpecBox = $('form-spec-box');
    const formSpecList = $('form-spec-items');
    if (formSpecBox && formSpecList) {
      formSpecBox.hidden = specItems.length === 0;
      formSpecList.replaceChildren(...specItems.map((it) => {
        const li = document.createElement('li');
        const left = document.createElement('span');
        left.textContent = it.name;
        const right = document.createElement('span');
        right.textContent = `${it.qty} ${unitLabel(it.price)}`;
        li.append(left, right);
        return li;
      }));
    }
  }

  document.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-add-spec]');
    if (!btn) return;
    const id = btn.dataset.id;
    const existing = specItems.find((x) => x.id === id);
    if (existing) {
      specItems = specItems.filter((x) => x.id !== id);
    } else {
      specItems.push({
        id,
        name: btn.dataset.name || id,
        path: btn.dataset.path || '/usk-lepka-preview/каталог/',
        img: btn.dataset.img || '',
        price: btn.dataset.price || '',
        spec: btn.dataset.spec || '',
        qty: 1
      });
    }
    saveSpec(true);
  });

  specTriggers.forEach((btn) => {
    btn.addEventListener('click', () => {
      setMega(false);
      renderSpecUI(false);
      drawer?.showModal();
    });
  });

  drawerClear?.addEventListener('click', () => {
    specItems = [];
    saveSpec(false);
  });

  drawerGoQuote?.addEventListener('click', () => {
    drawer?.close();
    const formEl = $('расчёт');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => $('q-name')?.focus({ preventScroll: true }), 450);
    } else {
      location.href = '/usk-lepka-preview/контакты/#расчёт';
    }
  });

  renderSpecUI(false);

  /* =========================================================================
     7. HOMEPAGE 50/50 SALVATORI SPLIT SHOWCASE
     ========================================================================= */
  const splitBox = document.querySelector('[data-split-showcase]');
  if (splitBox) {
    const tabs = $$('[data-split-tab]', splitBox);
    const panels = $$('[data-split-panel]', splitBox);
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const key = tab.dataset.splitTab;
        tabs.forEach((t) => t.setAttribute('aria-pressed', String(t === tab)));
        panels.forEach((p) => { p.hidden = p.dataset.splitPanel !== key; });
      });
    });
  }

  /* =========================================================================
     8. HOMEPAGE SOLIDNATURE WIDESCREEN SHOWCASE SLIDER
     ========================================================================= */
  const workSlider = document.querySelector('[data-work-slider]');
  if (workSlider) {
    const filterBtns = $$('[data-slider-filter]', workSlider);
    const thumbs = $$('[data-slider-item]', workSlider);
    const mainImg = $('slider-main-img');
    const mainTag = $('slider-main-tag');
    const mainTitle = $('slider-main-title');
    const mainDesc = $('slider-main-desc');
    const mainLink = $('slider-main-link');
    const counter = $('slider-counter');
    const prevBtn = $('slider-prev');
    const nextBtn = $('slider-next');

    let visible = [...thumbs];
    let cur = 0;

    function showSlide(index) {
      if (!visible.length) return;
      cur = (index + visible.length) % visible.length;
      const item = visible[cur];
      thumbs.forEach((t) => t.setAttribute('aria-pressed', String(t === item)));
      if (mainImg) {
        mainImg.src = item.dataset.img;
        mainImg.alt = item.dataset.title;
      }
      if (mainTag) mainTag.textContent = item.dataset.label;
      if (mainTitle) mainTitle.textContent = item.dataset.title;
      if (mainDesc) mainDesc.textContent = item.dataset.desc;
      if (mainLink) mainLink.href = item.dataset.path;
      if (counter) counter.textContent = String(cur + 1).padStart(2, '0') + ' / ' + String(visible.length).padStart(2, '0');
    }

    thumbs.forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = visible.indexOf(btn);
        if (idx >= 0) showSlide(idx);
      });
    });

    filterBtns.forEach((b) => {
      b.addEventListener('click', () => {
        const grp = b.dataset.sliderFilter;
        filterBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        visible = thumbs.filter((t) => {
          const ok = grp === 'all' || t.dataset.group === grp;
          t.hidden = !ok;
          return ok;
        });
        showSlide(0);
      });
    });

    prevBtn?.addEventListener('click', () => showSlide(cur - 1));
    nextBtn?.addEventListener('click', () => showSlide(cur + 1));
    showSlide(0);
  }

  /* =========================================================================
     9. SMOOTH ANIMATED SERVICES ACCORDION
     ========================================================================= */
  $$('[data-services]').forEach((container) => {
    const items = $$('[data-service-item]', container);
    const visWrap = container.querySelector('.service-visual-wrap');
    const visImg = visWrap?.querySelector('img');
    const visCap = visWrap?.querySelector('.service-visual-caption');

    function setVisual(item) {
      if (!visWrap || !visImg) return;
      const src = item.dataset.src;
      if (visImg.getAttribute('src') !== src) {
        visImg.src = src;
        visImg.alt = item.dataset.alt || '';
      }
      if (visCap) visCap.textContent = item.dataset.alt || '';
    }

    function openItem(target) {
      items.forEach((it) => {
        const isOpen = it === target;
        it.classList.toggle('is-open', isOpen);
        it.querySelector('.service-trigger')?.setAttribute('aria-expanded', String(isOpen));
      });
      setVisual(target);
    }

    items.forEach((item) => {
      const btn = item.querySelector('.service-trigger');
      btn?.addEventListener('click', () => {
        if (item.classList.contains('is-open')) {
          item.classList.remove('is-open');
          btn.setAttribute('aria-expanded', 'false');
        } else {
          openItem(item);
        }
      });
      if (finePointer.matches) {
        item.addEventListener('pointerenter', () => setVisual(item));
      }
    });

    if (location.hash.startsWith('#service-')) {
      const target = document.getElementById(location.hash.slice(1));
      if (target && items.includes(target)) {
        openItem(target);
        requestAnimationFrame(() => target.scrollIntoView({ block: 'center' }));
      }
    }
  });

  /* =========================================================================
     10. PRO CATALOG WORKSPACE (Top Visual Strip + Sticky Filter Rail + Search)
     ========================================================================= */
  const productList = document.querySelector('[data-product-list]');
  if (productList) {
    const search = $('browse-query');
    const cards = $$('[data-item]', productList);
    // Notice: query document for data-filter-cat so both top .cat-strip and side filter-rail stay in sync!
    const catBtns = $$('[data-filter-cat]');
    const areaBtns = $$('[data-filter-area]', productList);
    const sizeBtns = $$('[data-filter-size]', productList);
    const optBtns = $$('[data-filter-opt]', productList);
    const more = $('browse-more');
    const reset = $('browse-reset');
    const empty = $('browse-empty');
    const count = $('browse-count');
    const mobToggle = $('mobile-filter-toggle');
    const rail = $('filter-rail');

    const state = {
      q: (rootQuery.get('q') || '').slice(0, 100),
      cat: rootQuery.get('category') || '',
      area: rootQuery.get('area') || '',
      size: rootQuery.get('size') || '',
      opt: rootQuery.get('drawing') === '1' ? 'drawing' : '',
      page: 12
    };

    const normalize = (str) =>
      String(str || '')
        .normalize('NFKC')
        .toLowerCase()
        .replaceAll('ё', 'е')
        .replace(/[acegkmoptyxb]/g, (ch) => ({ a: 'а', c: 'с', e: 'е', g: 'г', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', y: 'у', x: 'х', b: 'в' }[ch] || ch));

    const index = cards.map((node) => ({
      node,
      key: normalize(node.dataset.text),
      category: node.dataset.category,
      area: node.dataset.area || '',
      size: Number(node.dataset.size || 0),
      drawing: node.dataset.drawing === '1',
      price: node.dataset.price === '1'
    }));

    if (search) search.value = state.q;

    function syncFilterButtons() {
      catBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filterCat === state.cat)));
      areaBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filterArea === state.area)));
      sizeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filterSize === state.size)));
      optBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filterOpt === state.opt)));
    }

    function renderCatalog(focusNext = false) {
      syncFilterButtons();
      const words = normalize(state.q.trim()).split(/\s+/).filter(Boolean);
      const range = state.size ? state.size.split('-').map(Number) : null;

      const hits = index.filter((item) => {
        if (state.cat && item.category !== state.cat) return false;
        if (state.area && item.area !== state.area) return false;
        if (words.length && !words.every((w) => item.key.includes(w))) return false;
        if (range && (item.size < range[0] || item.size > range[1])) return false;
        if (state.opt === 'drawing' && !item.drawing) return false;
        if (state.opt === 'price' && !item.price) return false;
        return true;
      });

      const shown = Math.min(state.page, hits.length);
      const visSet = new Set(hits.slice(0, state.page).map((x) => x.node));
      cards.forEach((n) => { n.hidden = !visSet.has(n); });

      if (count) {
        count.textContent = `Найдено изделий: ${hits.length}` + (hits.length > shown ? ` · показано: ${shown}` : '');
      }
      if (empty) empty.hidden = hits.length !== 0;
      if (more) more.hidden = hits.length <= state.page;
      const dirty = Boolean(state.q || state.cat || state.area || state.size || state.opt);
      if (reset) reset.hidden = !dirty;

      if (focusNext) hits[state.page - 12]?.node.querySelector('a')?.focus({ preventScroll: true });
    }

    search?.addEventListener('input', () => { state.q = search.value; state.page = 12; renderCatalog(); });
    catBtns.forEach((b) => b.addEventListener('click', () => { state.cat = b.dataset.filterCat; state.page = 12; renderCatalog(); }));
    areaBtns.forEach((b) => b.addEventListener('click', () => { state.area = state.area === b.dataset.filterArea ? '' : b.dataset.filterArea; state.page = 12; renderCatalog(); }));
    sizeBtns.forEach((b) => b.addEventListener('click', () => { state.size = state.size === b.dataset.filterSize ? '' : b.dataset.filterSize; state.page = 12; renderCatalog(); }));
    optBtns.forEach((b) => b.addEventListener('click', () => { state.opt = state.opt === b.dataset.filterOpt ? '' : b.dataset.filterOpt; state.page = 12; renderCatalog(); }));
    more?.addEventListener('click', () => { state.page += 12; renderCatalog(true); });
    reset?.addEventListener('click', () => {
      state.q = ''; state.cat = ''; state.area = ''; state.size = ''; state.opt = ''; state.page = 12;
      if (search) search.value = '';
      renderCatalog();
      search?.focus();
    });

    if (mobToggle && rail) {
      rail.classList.add('is-mobile-hidden');
      mobToggle.addEventListener('click', () => {
        const hidden = rail.classList.toggle('is-mobile-hidden');
        mobToggle.setAttribute('aria-expanded', String(!hidden));
      });
    }

    renderCatalog();
  }

  /* =========================================================================
     11. PORTFOLIO PAGE FILTER & LIGHTBOX + PRODUCT GALLERY
     ========================================================================= */
  const portfolioBtns = $$('[data-project-filter]');
  if (portfolioBtns.length) {
    const projects = $$('.portfolio-grid [data-group]');
    portfolioBtns.forEach((b) => {
      b.addEventListener('click', () => {
        const v = b.dataset.projectFilter;
        portfolioBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        let n = 0;
        projects.forEach((p) => {
          p.hidden = v !== 'all' && p.dataset.group !== v;
          if (!p.hidden) n++;
        });
        const cnt = $('projects-count');
        if (cnt) cnt.textContent = 'Работ: ' + n;
      });
    });
  }

  const lightbox = $('lightbox');
  if (lightbox) {
    const lightImg = $('light-img');
    const lightTitle = $('light-title');
    const lightCount = $('light-count');
    const lPrev = $('light-prev');
    const lNext = $('light-next');
    let list = [];
    let at = 0;
    let opener = null;
    let sx = 0, sy = 0;

    wireDialog(lightbox);
    const paint = () => {
      const m = list[at];
      if (!m) return;
      lightImg.src = m.dataset.photo;
      lightImg.alt = m.dataset.alt || '';
      lightTitle.textContent = m.dataset.title || '';
      lightCount.textContent = `${at + 1} / ${list.length}`;
      lPrev.disabled = lNext.disabled = list.length < 2;
    };
    const openLightbox = (item, items, trigger) => {
      list = items;
      at = Math.max(0, items.indexOf(item));
      opener = trigger;
      paint();
      lightbox.showModal();
    };
    const step = (delta) => {
      if (list.length > 1) {
        at = (at + delta + list.length) % list.length;
        paint();
      }
    };
    lPrev?.addEventListener('click', () => step(-1));
    lNext?.addEventListener('click', () => step(1));
    lightbox.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        ev.preventDefault();
        step(ev.key === 'ArrowRight' ? 1 : -1);
      }
    });
    lightbox.addEventListener('close', () => opener?.focus({ preventScroll: true }));
    lightImg?.addEventListener('touchstart', (ev) => { sx = ev.changedTouches[0].clientX; sy = ev.changedTouches[0].clientY; }, { passive: true });
    lightImg?.addEventListener('touchend', (ev) => {
      const dx = ev.changedTouches[0].clientX - sx;
      const dy = ev.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > 1.3 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
    }, { passive: true });

    $$('button[data-photo]:not([data-set="product-view"])').forEach((btn) => {
      btn.addEventListener('click', () => {
        const group = $$('button[data-photo]').filter((n) => n.dataset.set === btn.dataset.set && !n.closest('[hidden]'));
        openLightbox(btn, group, btn);
      });
    });

    $$('[data-gallery]').forEach((block) => {
      const items = $$('[data-gallery-item]', block);
      const tabs = $$('[data-gallery-select]', block);
      const trigger = block.querySelector('.product-hero');
      let chosen = 0;
      const show = (j) => {
        chosen = j;
        const a = items[j];
        if (!a || !trigger) return;
        const img = trigger.querySelector('img');
        img.src = a.dataset.photo;
        img.alt = a.dataset.alt || '';
        trigger.setAttribute('aria-label', 'Увеличить: ' + (a.dataset.alt || ''));
        tabs.forEach((s, i) => {
          s.classList.toggle('selected', i === j);
          s.setAttribute('aria-pressed', String(i === j));
        });
      };
      tabs.forEach((b, j) => b.addEventListener('click', () => show(j)));
      trigger?.addEventListener('click', () => openLightbox(items[chosen], items, trigger));
    });
  }

  /* =========================================================================
     12. QUOTE FORM + SPEC ATTACH + LOCAL ORDER JOURNAL
     ========================================================================= */
  const form = $('quote-form');
  if (!form) return;

  const nameEl = $('q-name');
  const telEl = $('q-tel');
  const commentEl = $('q-comment');
  const subjectEl = $('quote-subject');
  const consentEl = $('q-consent');
  const fileInput = $('q-files');
  const dropZone = $('drop-zone');
  const fileOut = $('file-list');
  const submitBtn = $('quote-submit');
  const receiptBox = $('form-receipt');
  const receiptId = $('receipt-id');
  const receiptBody = $('receipt-body');
  const receiptCopy = $('receipt-copy');
  const receiptReset = $('receipt-reset');
  const upStatus = $('upload-status');
  const upProgress = $('upload-progress');
  const upLabel = $('upload-label');

  const errors = {
    name: $('err-name'),
    tel: $('err-tel'),
    consent: $('err-consent'),
    files: $('err-files')
  };

  const topicParam = rootQuery.get('тема');
  if (topicParam && subjectEl) {
    const cleanTopic = topicParam.slice(0, 140);
    subjectEl.value = cleanTopic;
    const topicBanner = $('selected-topic');
    if (topicBanner) {
      topicBanner.textContent = 'Выбранная тема: ' + cleanTopic;
      topicBanner.hidden = false;
    }
  }

  const scopeChips = $$('[data-scope]', form);
  let activeScope = '';
  scopeChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const next = chip.getAttribute('aria-pressed') !== 'true';
      scopeChips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip && next)));
      activeScope = next ? chip.dataset.scope : '';
    });
  });

  let files = [];
  const MB = 1024 * 1024;
  const cfg = window.USK_QUOTE_CONFIG || {};
  let endpoint = null;
  if (cfg.enabled === true && typeof cfg.endpoint === 'string') {
    try {
      const u = new URL(cfg.endpoint, location.origin);
      if (u.origin === location.origin) endpoint = u.href;
    } catch {}
  }

  submitBtn.disabled = false;

  const setErr = (field, slot, msg) => {
    if (slot) slot.textContent = msg;
    if (field) field.setAttribute('aria-invalid', String(Boolean(msg)));
  };

  function paintFiles() {
    fileOut.replaceChildren(...files.map((f, i) => {
      const li = document.createElement('li');
      const sp = document.createElement('span');
      sp.textContent = `${f.name} · ${Math.max(0.01, Math.round((f.size / MB) * 100) / 100)} МБ`;
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.textContent = 'Убрать';
      rm.addEventListener('click', () => {
        files.splice(i, 1);
        paintFiles();
        setErr(fileInput, errors.files, '');
      });
      li.append(sp, rm);
      return li;
    }));
  }

  function addFiles(list) {
    const warnings = [];
    for (const f of list) {
      if (!/\.(pdf|jpe?g|png|webp|heic|heif|dwg|dxf)$/i.test(f.name)) {
        warnings.push(`Формат «${f.name}» не поддерживается.`);
        continue;
      }
      if (!f.size) { warnings.push(`Файл «${f.name}» пуст.`); continue; }
      if (files.some((x) => x.name === f.name && x.size === f.size)) continue;
      if (files.length >= 3) { warnings.push('Можно прикрепить до 3 файлов.'); break; }
      if (files.reduce((a, x) => a + x.size, 0) + f.size > 10 * MB) {
        warnings.push('Общий размер файлов не должен превышать 10 МБ.');
        continue;
      }
      files.push(f);
    }
    paintFiles();
    setErr(fileInput, errors.files, warnings.join(' '));
  }

  fileInput?.addEventListener('change', () => { addFiles(fileInput.files); fileInput.value = ''; });
  ['dragenter', 'dragover'].forEach((t) => dropZone?.addEventListener(t, (ev) => { ev.preventDefault(); dropZone.classList.add('is-over'); }));
  dropZone?.addEventListener('dragleave', (ev) => { if (!dropZone.contains(ev.relatedTarget)) dropZone.classList.remove('is-over'); });
  dropZone?.addEventListener('drop', (ev) => { ev.preventDefault(); dropZone.classList.remove('is-over'); addFiles(ev.dataTransfer.files); });

  [[nameEl, errors.name], [telEl, errors.tel], [consentEl, errors.consent]].forEach(([f, s]) => {
    f?.addEventListener('input', () => setErr(f, s, ''));
  });

  function validate() {
    const checks = [
      [nameEl, errors.name, (nameEl.value.trim().length < 2 || !/[\p{L}]/u.test(nameEl.value)) ? 'Укажите ваше имя.' : ''],
      [telEl, errors.tel, (!/^[+\d\s()\-]+$/.test(telEl.value.trim()) || !/^\d{10,15}$/.test(telEl.value.replace(/\D/g, ''))) ? 'Введите корректный телефон (10–15 цифр).' : ''],
      [consentEl, errors.consent, !consentEl.checked ? 'Подтвердите согласие на обработку данных.' : '']
    ];
    checks.forEach(([f, s, m]) => setErr(f, s, m));
    const bad = checks.find((x) => x[2]);
    if (bad) { bad[0].focus(); return false; }
    return true;
  }

  function showProgress(val, txt) {
    if (!upStatus || !upProgress || !upLabel) return;
    upStatus.hidden = false;
    upProgress.value = val;
    upLabel.textContent = txt;
  }

  function sendRemote(payload) {
    return new Promise((resolve, reject) => {
      const fd = new FormData();
      const map = cfg.fields || {};
      fd.append(map.name || 'name', payload.name);
      fd.append(map.phone || 'phone', payload.phone);
      fd.append(map.comment || 'comment', payload.comment);
      fd.append(map.subject || 'subject', payload.subject);
      fd.append(map.consent || 'consent', '1');
      fd.append('spec_json', JSON.stringify(payload.items));
      files.forEach((f) => fd.append(map.files || 'files[]', f, f.name));
      Object.entries(cfg.extraFields || {}).forEach(([k, v]) => fd.append(k, String(v)));

      const xhr = new XMLHttpRequest();
      xhr.open('POST', endpoint);
      xhr.timeout = 30000;
      xhr.responseType = 'json';
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) showProgress(Math.round((ev.loaded / ev.total) * 100), 'Передача файлов проекта');
      };
      xhr.onerror = xhr.ontimeout = () => reject(new Error('Не удалось связаться с сервером. Позвоните в мастерскую или повторите попытку.'));
      xhr.onload = () => {
        const r = xhr.response;
        if (xhr.status >= 200 && xhr.status < 300 && (r?.status === 'mail_sent' || r?.ok === true)) resolve();
        else reject(new Error('Сервер не подтвердил приём заявки. Проверьте данные или позвоните нам.'));
      };
      xhr.send(fd);
    });
  }

  let lastSummaryText = '';

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!validate()) return;

    const reqCode = 'УСК-' + String(Math.floor(1000 + Math.random() * 9000));
    const combinedSubject = [subjectEl?.value, activeScope].filter(Boolean).join(' · ') || 'Расчёт гипсовой лепнины';
    const payload = {
      id: reqCode,
      createdAt: new Date().toISOString(),
      name: nameEl.value.trim(),
      phone: telEl.value.trim(),
      scope: activeScope || 'Не указан',
      subject: combinedSubject,
      comment: (commentEl?.value || '').trim(),
      items: specItems.map((x) => ({ id: x.id, name: x.name, qty: x.qty, unit: unitLabel(x.price), price: x.price })),
      files: files.map((f) => f.name)
    };

    submitBtn.disabled = true;
    form.setAttribute('aria-busy', 'true');
    try {
      if (endpoint) {
        showProgress(15, 'Отправка заявки в мастерскую');
        await sendRemote(payload);
        showProgress(100, 'Заявка принята');
      } else {
        showProgress(55, 'Формирование спецификации');
        await new Promise((r) => setTimeout(r, 240));
        showProgress(100, 'Заявка сформирована');
      }

      try {
        const journal = JSON.parse(localStorage.getItem('usk_orders_v1') || '[]');
        journal.unshift(payload);
        localStorage.setItem('usk_orders_v1', JSON.stringify(journal.slice(0, 50)));
      } catch {}

      const lines = [
        `Заявка №${payload.id}`,
        `Клиент: ${payload.name} · ${payload.phone}`,
        `Направление: ${payload.subject}`
      ];
      if (payload.items.length) {
        lines.push('Подборка каталога: ' + payload.items.map((x) => `${x.name} (${x.qty} ${x.unit})`).join(', '));
      }
      if (payload.comment) lines.push(`Комментарий: ${payload.comment}`);
      if (payload.files.length) lines.push(`Файлы: ${payload.files.join(', ')}`);
      lastSummaryText = lines.join('\n');

      if (receiptBox && receiptId && receiptBody) {
        if (upStatus) upStatus.hidden = true;
        receiptId.textContent = '#' + payload.id;
        receiptBody.textContent = lastSummaryText;
        receiptBox.hidden = false;
        receiptBox.focus({ preventScroll: true });
      }
    } catch (err) {
      if (upStatus) upStatus.hidden = true;
      setErr(null, errors.files, err?.message || 'Ошибка при обработке заявки.');
    } finally {
      submitBtn.disabled = false;
      form.removeAttribute('aria-busy');
    }
  });

  receiptCopy?.addEventListener('click', async () => {
    if (!lastSummaryText) return;
    try {
      await navigator.clipboard.writeText(lastSummaryText);
      const prev = receiptCopy.textContent;
      receiptCopy.textContent = 'Сводка скопирована';
      setTimeout(() => { receiptCopy.textContent = prev; }, 2200);
    } catch {}
  });

  receiptReset?.addEventListener('click', () => {
    form.reset();
    files = [];
    paintFiles();
    activeScope = '';
    scopeChips.forEach((c) => c.setAttribute('aria-pressed', 'false'));
    if (receiptBox) receiptBox.hidden = true;
    if (upStatus) upStatus.hidden = true;
    nameEl?.focus();
  });
})();
