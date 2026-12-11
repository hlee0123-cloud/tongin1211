/* 강남 가족 포장이사 안내 페이지 — 움직임과 체크리스트 */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 0. 모든 버튼에 빛나는 효과 층 붙이기 (붙여 주신 버튼 디자인) */
  Array.prototype.slice.call(document.querySelectorAll('.btn')).forEach(function (btn) {
    if (btn.querySelector('.fx')) return; // 이미 붙어 있으면 건너뜀
    var label = document.createElement('span');
    label.className = 'fx-label';
    while (btn.firstChild) label.appendChild(btn.firstChild);
    var fx = document.createElement('span');
    fx.className = 'fx';
    fx.setAttribute('aria-hidden', 'true');
    fx.innerHTML =
      '<span class="fx-layer" style="--dur:25s"></span>' +
      '<span class="fx-layer" style="--dur:15.9s;--delay:-4s"></span>' +
      '<span class="fx-layer" style="--dur:26.4s;--delay:-9s"></span>' +
      '<span class="fx-layer" style="--dur:19.2s;--delay:-2s"></span>' +
      '<span class="fx-light"></span>';
    btn.appendChild(fx);
    btn.appendChild(label);
    btn.classList.add('btn-fx');
  });

  /* 1. 첫 화면 등장 (제목·설명·버튼이 차례로) */
  requestAnimationFrame(function () {
    requestAnimationFrame(function () { root.classList.add('is-ready'); });
  });

  /* 2. 스크롤하면 상단 메뉴에 흐린 유리 배경 */
  var header = document.getElementById('site-header');
  function onScroll() {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 24);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* 2-2. 휴대폰 메뉴 열고 닫기 */
  var menuBtn = document.getElementById('menu-toggle');
  var menu = document.getElementById('mobile-menu');
  if (menuBtn && menu) {
    function setMenu(open) {
      menu.hidden = !open;
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuBtn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
      header.classList.toggle('menu-open', open);
    }
    menuBtn.addEventListener('click', function () { setMenu(menu.hidden); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); }
    });
    window.addEventListener('resize', function () { if (window.innerWidth > 960 && !menu.hidden) setMenu(false); });
  }

  /* 3. 스크롤 등장 */
  var reveals = document.querySelectorAll('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    reveals.forEach(function (el) { io.observe(el); });
  }

  /* 4. 이사 준비 체크리스트 (이 브라우저에만 저장) */
  var KEY = 'tongin-gangnam-checklist';
  var boxes = Array.prototype.slice.call(document.querySelectorAll('#checks input[type="checkbox"]'));
  var countEl = document.getElementById('check-count');

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 저장이 막혀 있어도 체크는 됩니다 */ }
  }
  function updateCount() {
    if (!countEl) return;
    var done = boxes.filter(function (b) { return b.checked; }).length;
    countEl.textContent = boxes.length + '개 중 ' + done + '개 완료';
  }

  var state = load();
  boxes.forEach(function (b) {
    b.checked = !!state[b.id];
    b.addEventListener('change', function () {
      state[b.id] = b.checked;
      save(state);
      updateCount();
    });
  });
  updateCount();

  var resetBtn = document.getElementById('check-reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      boxes.forEach(function (b) { b.checked = false; });
      state = {};
      save(state);
      updateCount();
    });
  }

  /* 4-2. 스크롤하면 큰 사진이 천천히 다르게 움직임 (움직임 줄이기 설정 시 끔) */
  var pls = Array.prototype.slice.call(document.querySelectorAll('[data-parallax]'));
  if (pls.length && !reduceMotion) {
    var ticking = false;
    function moveAll() {
      var vh = window.innerHeight;
      pls.forEach(function (el) {
        var box = el.parentElement.getBoundingClientRect();
        if (box.bottom < -100 || box.top > vh + 100) return;
        var progress = (box.top + box.height / 2 - vh / 2) / (vh / 2 + box.height / 2); // -1 ~ 1
        progress = Math.max(-1, Math.min(1, progress));
        var shift = progress * box.height * 0.08; // 최대 위아래 8%
        el.style.transform = 'translate3d(0,' + shift.toFixed(1) + 'px,0)';
      });
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(moveAll); }
    }, { passive: true });
    window.addEventListener('resize', moveAll);
    moveAll();
  }

  /* 5. 작업 사진 크게 보기 (화살표, 키보드 좌우, 손가락 밀기, 닫기) */
  var lb = document.getElementById('lightbox');
  var items = Array.prototype.slice.call(document.querySelectorAll('#gallery-list .gal-item'));
  if (lb && items.length && typeof lb.showModal === 'function') {
    var lbImg = document.getElementById('lb-img');
    var lbAlt = document.getElementById('lb-alt');
    var lbCount = document.getElementById('lb-count');
    var current = 0;
    var lastFocus = null;

    function show(i) {
      current = (i + items.length) % items.length;
      var img = items[current].querySelector('img');
      lbImg.src = img.currentSrc || img.src;
      lbImg.alt = img.alt;
      lbAlt.textContent = img.alt;
      lbCount.textContent = (current + 1) + ' / ' + items.length;
    }
    function open(i) {
      lastFocus = document.activeElement;
      show(i);
      lb.showModal();
      root.classList.add('lb-open');
    }
    function close() { lb.close(); }

    items.forEach(function (btn, i) {
      btn.setAttribute('aria-label', '사진 ' + (i + 1) + ' 크게 보기');
      btn.addEventListener('click', function () { open(i); });
    });
    document.getElementById('lb-prev').addEventListener('click', function () { show(current - 1); });
    document.getElementById('lb-next').addEventListener('click', function () { show(current + 1); });
    document.getElementById('lb-close').addEventListener('click', close);
    lb.addEventListener('close', function () {
      root.classList.remove('lb-open');
      if (lastFocus) lastFocus.focus();
    });
    lb.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(current - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); show(current + 1); }
    });
    // 사진 바깥 어두운 곳을 누르면 닫기
    lb.addEventListener('click', function (e) {
      if (e.target === lb || e.target.classList.contains('lb-stage')) close();
    });
    // 손가락으로 밀기
    var startX = null, startY = null;
    lb.addEventListener('touchstart', function (e) {
      startX = e.touches[0].clientX; startY = e.touches[0].clientY;
    }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      var dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(current + (dx < 0 ? 1 : -1));
      startX = null;
    }, { passive: true });
  }

  var printBtn = document.getElementById('check-print');
  if (printBtn) {
    printBtn.addEventListener('click', function () { window.print(); });
  }
})();
