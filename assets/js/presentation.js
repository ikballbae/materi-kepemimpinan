(function () {
  'use strict';

  const easterEggEl = document.getElementById('easter-egg-modal');
  const breadcrumbEl = document.getElementById('nav-breadcrumb');
  const dotsEl = document.getElementById('nav-dots');
  const hintEl = document.getElementById('nav-hint');
  const skipHintEl = document.getElementById('skip-topic-hint');
  const ctrlPrevBtn = document.getElementById('ctrl-prev');
  const ctrlNextBtn = document.getElementById('ctrl-next');
  const toastEl = document.getElementById('hud-toast');

  // ==================== ANALOGY LOCK STATE ====================
  const STORAGE_KEY = 'kepemimpinan_visited_v1';
  const TOPIC_KEYS = ['t1', 't2', 't3', 't4', 't5', 't6', 't7'];
  let visited = {};
  let unlockAll = false;
  let toastTimer = null;

  const topicSlidesCache = {};
  TOPIC_KEYS.forEach((topic) => {
    const pengertian = document.querySelector(`section[data-topic="${topic}"][data-step="pengertian"]`);
    const contoh = document.querySelector(`section[data-topic="${topic}"][data-step="contoh"]`);
    const analogi = document.querySelector(`section[data-topic="${topic}"][data-step="analogi"]`);
    const stack = pengertian ? pengertian.parentElement : null;
    topicSlidesCache[topic] = { stack, pengertian, contoh, analogi };
  });

  function createEmptyVisited() {
    const obj = {};
    TOPIC_KEYS.forEach((k) => {
      obj[k] = { pengertian: false, contoh: false };
    });
    return obj;
  }

  function loadLockState() {
    visited = createEmptyVisited();
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.visited) {
          TOPIC_KEYS.forEach((k) => {
            if (parsed.visited[k]) {
              visited[k].pengertian = Boolean(parsed.visited[k].pengertian);
              visited[k].contoh = Boolean(parsed.visited[k].contoh);
            }
          });
        }
        if (parsed && parsed.unlockAll) {
          unlockAll = true;
        }
      }
    } catch (_) {
      // Ignore sessionStorage errors
    }
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('unlock') === '1') {
        unlockAll = true;
      }
    } catch (_) {
      // Ignore URLSearchParams errors
    }
  }

  function saveLockState() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ visited, unlockAll }));
    } catch (_) {
      // Ignore sessionStorage errors
    }
  }

  function isTopicUnlocked(topicKey) {
    if (unlockAll) return true;
    const state = visited[topicKey];
    return Boolean(state && state.pengertian && state.contoh);
  }

  function attachTopicSlidesInOrder(topic) {
    const entry = topicSlidesCache[topic];
    if (!entry || !entry.stack) return;
    [entry.pengertian, entry.contoh, entry.analogi].forEach((slide) => {
      if (slide && !slide.hasAttribute('data-visibility')) {
        entry.stack.appendChild(slide);
      }
    });
  }

  function applyVisibilityToDOM() {
    TOPIC_KEYS.forEach((topic) => {
      const st = visited[topic] || { pengertian: false, contoh: false };
      const entry = topicSlidesCache[topic];
      if (!entry) return;
      const { contoh, analogi } = entry;

      if (contoh) {
        if (unlockAll || st.pengertian) {
          contoh.removeAttribute('data-visibility');
        } else {
          contoh.setAttribute('data-visibility', 'hidden');
          if (contoh.parentElement) contoh.remove();
        }
      }

      if (analogi) {
        if (unlockAll || st.contoh) {
          analogi.removeAttribute('data-visibility');
        } else {
          analogi.setAttribute('data-visibility', 'hidden');
          if (analogi.parentElement) analogi.remove();
        }
      }

      attachTopicSlidesInOrder(topic);
    });
  }

  function markSlideVisited(slide) {
    if (!slide) return false;
    const topic = slide.getAttribute('data-topic');
    const step = slide.getAttribute('data-step');
    if (topic && visited[topic] && (step === 'pengertian' || step === 'contoh')) {
      const changed = !visited[topic][step];
      visited[topic][step] = true;
      if (changed) {
        saveLockState();
      }
      const nextStep = step === 'pengertian' ? 'contoh' : 'analogi';
      const entry = topicSlidesCache[topic];
      const targetSlide = entry ? entry[nextStep] : null;
      if (targetSlide && (targetSlide.hasAttribute('data-visibility') || !targetSlide.parentElement)) {
        targetSlide.removeAttribute('data-visibility');
        targetSlide.classList.remove('present', 'past');
        targetSlide.classList.add('future');
        targetSlide.setAttribute('hidden', '');
        targetSlide.setAttribute('aria-hidden', 'true');
        targetSlide.style.display = 'none';
        attachTopicSlidesInOrder(topic);
        return true;
      }
    }
    return false;
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('visible');
    }, 2200);
  }

  // ==================== CONFETTI ====================
  function fireConfetti() {
    if (typeof confetti !== 'function') return;
    const colors = ['#16A34A', '#22C55E', '#4ADE80', '#111827', '#FFFFFF'];
    confetti({ particleCount: 70, spread: 75, origin: { y: 0.65 }, colors });
    setTimeout(() => {
      confetti({ particleCount: 45, angle: 60, spread: 55, origin: { x: 0.1, y: 0.7 }, colors });
      confetti({ particleCount: 45, angle: 120, spread: 55, origin: { x: 0.9, y: 0.7 }, colors });
    }, 260);
  }

  // ==================== NAVIGATION HUD ====================
  const topicLabels = ['Pengertian', 'Contoh', 'Analogi'];

  function updateNavigationHUD(slide) {
    if (!slide) return;
    const idx = Reveal.getIndices();
    const hStacks = document.querySelectorAll('.reveal .slides > section');
    const currentStack = hStacks[idx.h];
    if (!currentStack) return;

    const stackName = currentStack.getAttribute('data-stack') || '';
    const isTopic = currentStack.getAttribute('data-topic') === 'true';
    const vSlides = currentStack.querySelectorAll(':scope > section');
    const firstTopicSlide = currentStack.querySelector(':scope > section[data-topic]');
    const topicKey = firstTopicSlide ? firstTopicSlide.getAttribute('data-topic') : null;
    const totalV = isTopic ? 3 : (vSlides.length > 0 ? vSlides.length : 1);
    const totalH = hStacks.length;

    // Dark/green mode detection for HUD contrast
    const bg = slide.getAttribute('data-background-color') || '';
    const isDark = slide.classList.contains('dark-mode') || bg === '#064E3B' || bg === '#14532D' || bg === '#0F172A' || bg === '#14213D';
    document.body.classList.toggle('on-dark', isDark);

    // Breadcrumb
    if (breadcrumbEl) {
      breadcrumbEl.textContent = totalV > 1 ? `${stackName} • ${idx.v + 1}/${totalV}` : stackName;
    }

    // Right-edge vertical dots (non-clickable position indicator)
    if (dotsEl) {
      if (totalV <= 1) {
        dotsEl.innerHTML = '';
      } else {
        const st = topicKey && visited[topicKey] ? visited[topicKey] : { pengertian: false, contoh: false };

        dotsEl.innerHTML = Array.from({ length: totalV }, (_, v) => {
          const activeClass = v === idx.v ? 'active' : '';
          const isLockedDot = Boolean(
            isTopic &&
            topicKey &&
            !unlockAll &&
            ((v === 1 && !st.pengertian) || (v === 2 && !st.contoh))
          );
          const lockedClass = isLockedDot ? 'locked' : '';
          const label = isTopic && topicLabels[v] ? `<span>${topicLabels[v]}</span>` : '';
          return `<div class="nav-dot-item ${activeClass} ${lockedClass}">${label}<span class="nav-dot-circle"></span></div>`;
        }).join('');
      }
    }

    // Bottom-center navigation hint
    if (hintEl) {
      const isLastOverall = idx.h >= totalH - 1 && idx.v >= totalV - 1;
      if (isLastOverall) {
        hintEl.style.display = 'none';
      } else {
        let hintText = 'Spasi atau ↓ untuk lanjut';
        if (idx.v < totalV - 1 && isTopic && topicLabels[idx.v + 1]) {
          hintText += ` • Berikutnya: ${topicLabels[idx.v + 1]}`;
        }
        hintEl.textContent = hintText;
        hintEl.style.display = 'block';
      }
    }

    // Skip topic hint (Topik 4 & Topik 7)
    if (skipHintEl) {
      const isSkippable = currentStack.getAttribute('data-skippable') === 'true';
      skipHintEl.classList.toggle('visible', isSkippable);
    }

    updateControlButtons();
  }

  function updateControlButtons() {
    const avail = typeof Reveal.availableFragments === 'function' ? Reveal.availableFragments() : { prev: false, next: false };
    if (ctrlPrevBtn) {
      ctrlPrevBtn.disabled = Reveal.isFirstSlide() && !avail.prev;
    }
    if (ctrlNextBtn) {
      ctrlNextBtn.disabled = Reveal.isLastSlide() && !avail.next;
    }
  }

  // ==================== SLIDE ENTRANCE ANIMATIONS ====================
  function triggerSlideAnimation(slide) {
    if (!slide) return;

    // Cover word stagger + SVG underline
    if (slide.id === 'slide-cover') {
      slide.classList.remove('animate-ready');
      const words = slide.querySelectorAll('.word-stagger');
      words.forEach((w) => w.classList.remove('animate-in'));
      void slide.offsetWidth;
      slide.classList.add('animate-ready');
      words.forEach((w) => w.classList.add('animate-in'));
    }

    // Intro photo + metadata stagger
    if (slide.id === 'slide-intro') {
      slide.classList.remove('animate-ready');
      void slide.offsetWidth;
      slide.classList.add('animate-ready');
    }

    // T4 Tuckman curve auto-draw
    if (slide.id === 'slide-t4-pengertian') {
      drawT4Curve(0, 520, 25);
    }
  }

  // ==================== WIDGETS & AUTO-RESET ====================
  // 1. Hand-raise counter
  let handCount = 0;
  const handCountEl = document.getElementById('hand-count');
  const handBarEl = document.getElementById('hand-bar');

  function updateHandCounter(delta, reset) {
    handCount = reset ? 0 : Math.max(0, handCount + delta);
    if (handCountEl) handCountEl.textContent = String(handCount);
    if (handBarEl) handBarEl.style.width = `${Math.min(100, handCount * 5)}%`;
  }

  const handPlusBtn = document.getElementById('hand-plus');
  const handMinusBtn = document.getElementById('hand-minus');
  if (handPlusBtn) handPlusBtn.addEventListener('click', () => updateHandCounter(1, false));
  if (handMinusBtn) handMinusBtn.addEventListener('click', () => updateHandCounter(-1, false));

  // 2. T1 Analogi: Admin vs Penggerak
  const t1AdminBtn = document.getElementById('t1-btn-admin');
  const t1MoverBtn = document.getElementById('t1-btn-mover');
  const t1AdminRights = document.getElementById('t1-admin-rights');
  const t1MoverMsg = document.getElementById('t1-mover-msg');

  function resetT1Widget() {
    if (t1AdminRights) t1AdminRights.classList.remove('visible');
    if (t1MoverMsg) t1MoverMsg.classList.remove('visible');
    if (t1AdminBtn) t1AdminBtn.classList.remove('active');
    if (t1MoverBtn) t1MoverBtn.classList.remove('active');
    const adminRect = document.querySelector('#t1-svg-admin rect');
    if (adminRect) {
      adminRect.style.transform = 'scale(1)';
    }
    document.querySelectorAll('#t1-svg-admin .t1-dot').forEach((dot) => {
      dot.style.transform = 'translate(0px, 0px)';
      dot.style.opacity = '1';
      dot.style.transitionDelay = '0ms';
    });
    document.querySelectorAll('#t1-svg-mover .t1-dot').forEach((dot) => {
      dot.style.transform = 'translate(0px, 0px)';
      dot.style.transitionDelay = '0ms';
    });
  }

  if (t1AdminBtn) {
    t1AdminBtn.addEventListener('click', () => {
      t1AdminBtn.classList.add('active');
      if (t1AdminRights) t1AdminRights.classList.add('visible');
      const adminRect = document.querySelector('#t1-svg-admin rect');
      if (adminRect) {
        adminRect.style.transition = 'transform 0.35s ease';
        adminRect.style.transformOrigin = '130px 55px';
        adminRect.style.transform = 'scale(1.15)';
      }
      const adminOffsets = [
        [-12, -8],
        [12, -8],
        [-14, 0],
        [14, 0],
        [-10, 8],
        [22, 10]
      ];
      document.querySelectorAll('#t1-svg-admin .t1-dot').forEach((dot, i) => {
        const [ox, oy] = adminOffsets[i] || [0, 0];
        dot.style.transitionDelay = `${i * 55}ms`;
        dot.style.transform = `translate(${ox}px, ${oy}px)`;
        if (i === 5) dot.style.opacity = '0.22';
      });
    });
  }

  if (t1MoverBtn) {
    t1MoverBtn.addEventListener('click', () => {
      t1MoverBtn.classList.add('active');
      if (t1MoverMsg) t1MoverMsg.classList.add('visible');
      document.querySelectorAll('#t1-svg-mover .t1-dot').forEach((dot, i) => {
        const dx = dot.getAttribute('data-dx') || '0';
        const dy = dot.getAttribute('data-dy') || '0';
        dot.style.transitionDelay = `${i * 75}ms`;
        dot.style.transform = `translate(${dx}px, ${dy}px)`;
      });
    });
  }

  // 3. T2 Analogi: Touring dots
  const t2InfoEl = document.getElementById('t2-info');
  const t2Messages = {
    depan: 'Depan (Road Captain) | Ing ngarsa sung tuladha: memberi teladan nyata.',
    tengah: 'Tengah (Rider) | Ing madya mangun karsa: membangun semangat dan ritme.',
    belakang: 'Belakang (Sweeper) | Tut wuri handayani: memberi dorongan dan ruang.'
  };

  function highlightT2Pos(pos) {
    document.querySelectorAll('#slide-t2-analogi .t2-dot').forEach((d) => {
      const isMatch = d.getAttribute('data-pos') === pos;
      d.setAttribute('r', isMatch ? '15' : '10');
    });
    if (t2InfoEl) {
      t2InfoEl.textContent = pos ? t2Messages[pos] : 'Klik titik pada jalur untuk melihat makna posisinya.';
    }
  }

  document.querySelectorAll('#slide-t2-analogi .t2-dot').forEach((dot) => {
    dot.addEventListener('click', () => highlightT2Pos(dot.getAttribute('data-pos')));
  });

  // 4. T3 Analogi: Susun Tim
  let t3Team = [];
  const t3Builder = document.getElementById('t3-builder');
  const t3Status = document.getElementById('t3-status');

  function renderT3Builder() {
    if (!t3Builder) return;
    const slots = t3Builder.querySelectorAll('.t3-slot');
    slots.forEach((slot, i) => {
      if (t3Team[i]) {
        slot.textContent = t3Team[i];
        slot.classList.add('filled');
      } else {
        slot.textContent = 'Kosong';
        slot.classList.remove('filled');
      }
    });

    t3Builder.classList.remove('balanced', 'imbalanced');
    if (t3Team.length === 5) {
      const unique = new Set(t3Team).size;
      if (unique === 1) {
        void t3Builder.offsetWidth;
        t3Builder.classList.add('imbalanced');
        if (t3Status) t3Status.textContent = 'Tidak seimbang: seluruh slot diisi peran yang sama.';
      } else if (unique === 5) {
        t3Builder.classList.add('balanced');
        if (t3Status) t3Status.textContent = 'Seimbang: kelima peran utama tim terisi lengkap.';
      } else {
        if (t3Status) t3Status.textContent = `Belum lengkap: baru ${unique} dari 5 peran yang terisi.`;
      }
    } else if (t3Status) {
      t3Status.textContent = `Terisi ${t3Team.length} dari 5 slot tim.`;
    }
  }

  document.querySelectorAll('.t3-pick').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (t3Team.length < 5) {
        t3Team.push(btn.getAttribute('data-role'));
        renderT3Builder();
      }
    });
  });

  const t3ResetBtn = document.getElementById('t3-reset');
  if (t3ResetBtn) {
    t3ResetBtn.addEventListener('click', () => {
      t3Team = [];
      renderT3Builder();
    });
  }

  // 5. T4 Pengertian: Tuckman Curve
  const t4Path = document.getElementById('t4-path');
  const t4Marker = document.getElementById('t4-marker');

  function drawT4Curve(offset, mx, my) {
    if (t4Path) t4Path.style.strokeDashoffset = String(offset);
    if (t4Marker) {
      t4Marker.setAttribute('cx', String(mx));
      t4Marker.setAttribute('cy', String(my));
    }
  }

  document.querySelectorAll('.t4-stage-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.t4-stage-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      drawT4Curve(
        parseInt(btn.getAttribute('data-offset'), 10),
        parseInt(btn.getAttribute('data-x'), 10),
        parseInt(btn.getAttribute('data-y'), 10)
      );
    });
  });

  // 6. T5 Pengertian: Delegasi Meter
  let t5Selected = new Set();
  const t5LinesEl = document.getElementById('t5-lines');
  const t5MeterFill = document.getElementById('t5-meter-fill');
  const t5MeterLabel = document.getElementById('t5-meter-label');

  function renderT5Widget() {
    if (!t5LinesEl || !t5MeterFill || !t5MeterLabel) return;
    t5LinesEl.innerHTML = Array.from(t5Selected).map((txt) => `<li>${txt}</li>`).join('');
    const count = t5Selected.size;
    if (count === 0) {
      t5MeterFill.style.width = '20%';
      t5MeterFill.style.background = 'var(--coral)';
      t5MeterLabel.textContent = 'Kejelasan delegasi: Kabur';
    } else if (count < 3) {
      t5MeterFill.style.width = count === 1 ? '50%' : '75%';
      t5MeterFill.style.background = 'var(--mustard)';
      t5MeterLabel.textContent = 'Kejelasan delegasi: Cukup';
    } else {
      t5MeterFill.style.width = '100%';
      t5MeterFill.style.background = '#16A34A';
      t5MeterLabel.textContent = 'Kejelasan delegasi: Jelas';
    }
  }

  document.querySelectorAll('.t5-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const line = btn.getAttribute('data-line');
      if (t5Selected.has(line)) {
        t5Selected.delete(line);
        btn.classList.remove('active');
      } else {
        t5Selected.add(line);
        btn.classList.add('active');
      }
      renderT5Widget();
    });
  });

  // 7. T6 Analogi: Merge Conflict
  const t6LineA = document.getElementById('t6-line-a');
  const t6LineB = document.getElementById('t6-line-b');
  const t6Status = document.getElementById('t6-status');

  function resetT6Widget() {
    if (t6LineA) {
      t6LineA.textContent = 'Menambah durasi sesi diskusi selama 20 menit.';
      t6LineA.classList.remove('t6-strike');
    }
    if (t6LineB) {
      t6LineB.textContent = 'Menjaga waktu makan siang tetap sesuai jadwal.';
      t6LineB.classList.remove('t6-strike');
    }
    if (t6Status) t6Status.textContent = '';
    document.querySelectorAll('.t6-act').forEach((b) => b.classList.remove('active'));
  }

  document.querySelectorAll('.t6-act').forEach((btn) => {
    btn.addEventListener('click', () => {
      resetT6Widget();
      btn.classList.add('active');
      const mode = btn.getAttribute('data-mode');
      if (mode === 'a') {
        if (t6LineB) t6LineB.classList.add('t6-strike');
        if (t6Status) t6Status.innerHTML = '<span class="coral">Kepentingan pihak lain terabaikan (waktu makan terganggu).</span>';
      } else if (mode === 'b') {
        if (t6LineA) t6LineA.classList.add('t6-strike');
        if (t6Status) t6Status.innerHTML = '<span class="coral">Kepentingan pihak lain terabaikan (diskusi terpotong).</span>';
      } else if (mode === 'merge') {
        if (t6LineA) t6LineA.textContent = '✓ Solusi kompromi: Diskusi ditambah 10 menit dan makan siang dibagikan bertahap di ruang sesi.';
        if (t6LineB) t6LineB.textContent = '';
        if (t6Status) t6Status.innerHTML = '<span class="mustard">✓ Kedua kepentingan terakomodasi dan siap dievaluasi.</span>';
      }
    });
  });

  // 8. T7 Analogi: Atap Rumah Interaktif (Fragment-driven)
  const t7Slide = document.getElementById('slide-t7-analogi');
  const t7Svg = document.getElementById('t7-svg');
  const t7Roof = document.getElementById('t7-roof');
  const t7Status = document.getElementById('t7-status');
  const t7StatusMessages = {
    'no-roof': 'Tekan Spasi atau ↓ untuk melihat peran atap pelindung.',
    intact: 'Atap kokoh terpasang: penghuni merasa aman di dalam.',
    rain: 'Hujan turun di luar, namun tim tetap fokus berkarya dengan tenang.',
    leaky: 'Atap bocor! Rasa aman terganggu dan fokus penghuni buyar.'
  };

  function setT7Mode(mode) {
    const nextMode = mode || 'no-roof';
    if (t7Svg) {
      t7Svg.classList.remove('no-roof', 'intact', 'rain', 'leaky');
      t7Svg.classList.add(nextMode);
    }
    if (t7Roof) {
      t7Roof.setAttribute('fill', nextMode === 'leaky' ? '#F87171' : '#4ADE80');
    }
    if (t7Status) {
      t7Status.textContent = t7StatusMessages[nextMode] || '';
    }
  }

  function syncT7FromFragments() {
    if (!t7Slide) return;
    const visibleStages = t7Slide.querySelectorAll('.fragment.visible[data-t7-stage]');
    if (visibleStages.length === 0) {
      setT7Mode('no-roof');
      return;
    }
    const last = visibleStages[visibleStages.length - 1];
    setT7Mode(last.getAttribute('data-t7-stage'));
  }

  // 9. Studi Kasus Interactive Options
  const caseConsequences = {
    A: 'Konsekuensi A: Beban dipikul sendiri dan tim tidak mengetahui risiko sebenarnya.',
    B: 'Konsekuensi B: Tim memahami kondisi secara terbuka dan ikut mencari solusi bersama.',
    C: 'Konsekuensi C: Kerja keras panitia dan waktu peserta terbuang tanpa dialog.'
  };
  const caseConsequenceEl = document.getElementById('case-consequence');

  function resetCaseWidget() {
    document.querySelectorAll('.case-option').forEach((opt) => opt.classList.remove('selected', 'dimmed'));
    if (caseConsequenceEl) caseConsequenceEl.textContent = 'Klik salah satu opsi untuk melihat konsekuensinya.';
  }

  document.querySelectorAll('.case-option').forEach((opt) => {
    opt.addEventListener('click', () => {
      const choice = opt.getAttribute('data-case');
      document.querySelectorAll('.case-option').forEach((el) => {
        el.classList.toggle('selected', el === opt);
        el.classList.toggle('dimmed', el !== opt);
      });
      if (caseConsequenceEl) caseConsequenceEl.textContent = caseConsequences[choice] || '';
    });
  });

  function resetAllWidgets() {
    updateHandCounter(0, true);
    resetT1Widget();
    highlightT2Pos(null);
    t3Team = [];
    renderT3Builder();
    document.querySelectorAll('.t4-stage-btn').forEach((b) => b.classList.remove('active'));
    if (t4Path) t4Path.style.strokeDashoffset = '760';
    t5Selected.clear();
    document.querySelectorAll('.t5-chip').forEach((b) => b.classList.remove('active'));
    renderT5Widget();
    resetT6Widget();
    setT7Mode('no-roof');
    resetCaseWidget();
  }

  // ==================== SLIDE STATE HANDLER ====================
  function handleSlideState(slide) {
    if (!slide) return;

    const unlockedNew = markSlideVisited(slide);
    if (unlockedNew) {
      Reveal.sync();
      Reveal.layout();
    }
    updateNavigationHUD(slide);
    triggerSlideAnimation(slide);
    if (slide.id === 'slide-t7-analogi') {
      syncT7FromFragments();
    }

    if (slide.getAttribute('data-confetti') === 'true') {
      fireConfetti();
    }
  }

  // ==================== KEYBOARD CONTROLS ====================
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    // Shift+U: unlock all Analogi slides
    if (e.shiftKey && e.code === 'KeyU') {
      unlockAll = true;
      saveLockState();
      applyVisibilityToDOM();
      Reveal.sync();
      Reveal.layout();
      updateNavigationHUD(Reveal.getCurrentSlide());
      showToast('Semua analogi terbuka');
      return;
    }

    // Shift+L: relock all Analogi slides and clear storage
    if (e.shiftKey && e.code === 'KeyL') {
      unlockAll = false;
      visited = createEmptyVisited();
      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch (_) {
        // Ignore sessionStorage errors
      }
      const cur = Reveal.getCurrentSlide();
      const curIdx = Reveal.getIndices();
      const curStep = cur ? cur.getAttribute('data-step') : null;
      if (curStep === 'contoh' || curStep === 'analogi') {
        Reveal.slide(curIdx.h, 0);
      }
      applyVisibilityToDOM();
      markSlideVisited(Reveal.getCurrentSlide());
      Reveal.sync();
      Reveal.layout();
      updateNavigationHUD(Reveal.getCurrentSlide());
      showToast('Semua analogi dikunci ulang');
      return;
    }

    // + / - for hand-raise counter when on Pertanyaan Pembuka
    const current = Reveal.getCurrentSlide();
    if (current && current.id === 'slide-hand-raise') {
      if (e.key === '+' || e.key === '=') {
        updateHandCounter(1, false);
        return;
      }
      if (e.key === '-' || e.key === '_') {
        updateHandCounter(-1, false);
        return;
      }
    }

    // R to replay current slide animation & reset widget
    if (e.code === 'KeyR') {
      resetAllWidgets();
      if (current) {
        triggerSlideAnimation(current);
      }
      return;
    }

    // E to toggle Easter Egg
    if (e.code === 'KeyE' && easterEggEl) {
      easterEggEl.classList.toggle('open');
      return;
    }

    if (e.code === 'Escape' && easterEggEl && easterEggEl.classList.contains('open')) {
      easterEggEl.classList.remove('open');
    }
  });

  if (easterEggEl) {
    easterEggEl.addEventListener('click', (e) => {
      if (e.target === easterEggEl) {
        easterEggEl.classList.remove('open');
      }
    });
  }

  if (ctrlPrevBtn) {
    ctrlPrevBtn.addEventListener('click', () => Reveal.prev());
  }
  if (ctrlNextBtn) {
    ctrlNextBtn.addEventListener('click', () => Reveal.next());
  }

  function skipToNextTopic() {
    const idx = Reveal.getIndices();
    const totalH = document.querySelectorAll('.reveal .slides > section').length;
    if (idx.h < totalH - 1) {
      Reveal.slide(idx.h + 1, 0);
    }
  }

  // ==================== PORTFOLIO QR ====================
  const qrEl = document.getElementById('portfolio-qr');
  if (qrEl && typeof qrcode === 'function') {
    const qrUrl = qrEl.getAttribute('data-qr-url') || 'https://akhmadikbal.dev';
    const qr = qrcode(0, 'M');
    qr.addData(qrUrl);
    qr.make();
    qrEl.innerHTML = qr.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
  }

  // ==================== REVEAL.JS INIT ====================
  loadLockState();
  applyVisibilityToDOM();
  Reveal.initialize({
    width: 1280,
    height: 720,
    margin: 0.04,
    minScale: 0.2,
    maxScale: 2.0,
    hash: true,
    controls: false,
    navigationMode: 'default',
    progress: true,
    slideNumber: false,
    center: true,
    touch: false,
    mouseWheel: false,
    keyboard: {
      37: null,
      39: skipToNextTopic,
      40: () => Reveal.next(),
      38: () => Reveal.prev(),
      33: () => Reveal.prev(),
      34: () => Reveal.next(),
      32: () => Reveal.next()
    },
    overview: true,
    transition: 'slide',
    transitionSpeed: 'default',
    autoAnimateEasing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    autoAnimateDuration: 0.7,
    plugins: [RevealNotes]
  });

  Reveal.on('ready', (event) => {
    handleSlideState(event.currentSlide);
  });

  Reveal.on('slidechanged', (event) => {
    resetAllWidgets();
    handleSlideState(event.currentSlide);
  });

  Reveal.on('fragmentshown', (event) => {
    const pos = event.fragment && event.fragment.getAttribute('data-t2-pos');
    if (pos) highlightT2Pos(pos);
    if (event.fragment && event.fragment.hasAttribute('data-t7-stage')) {
      syncT7FromFragments();
    }
    updateControlButtons();
  });

  Reveal.on('fragmenthidden', (event) => {
    if (event.fragment && event.fragment.hasAttribute('data-t7-stage')) {
      syncT7FromFragments();
    }
    updateControlButtons();
  });
})();
