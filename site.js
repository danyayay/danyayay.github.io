/* Danya Li's site: the logo, the portrait, the study pictures, the line in Background and analytics.
   The 3D town is in town.js. No libraries and no build step. */
(function () {
  'use strict';
  /* ---------- the duck in the logo (D is its body, L its head and beak) watches the pointer ---------- */
  addEventListener('pointermove', e => {
    document.querySelectorAll('.mark .face').forEach(f => { const r = f.ownerSVGElement.getBoundingClientRect(), dx = e.clientX - (r.left + r.width * 0.65), dy = e.clientY - (r.top + r.height * 0.16), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 60) * 1.5; f.style.transform = 'translate(' + (dx / d * k).toFixed(2) + 'px,' + (dy / d * k).toFixed(2) + 'px)'; });
  }, { passive: true });

  const face = document.querySelector('.portrait'); face.addEventListener('click', e => { if (e.detail && matchMedia('(hover: hover)').matches) return; face.setAttribute('aria-pressed', face.getAttribute('aria-pressed') !== 'true'); });      // with a mouse, hovering shows the real photo; a tap or the Enter key swaps the two

  /* ---------- one gesture, one section ---------- */
  // The page is a stack of full screens. A wheel notch, a swipe on a trackpad or an arrow key glides to the next one. A section taller than the window scrolls freely until its end.
  // Tablets don't need this, they snap with CSS (style.css). On phones the texts are longer than the screen, so there align() only lines up a heading that is already close to its place.
  const roomy = matchMedia('(min-width: 60.01rem), (min-aspect-ratio: 11/10)'), finger = matchMedia('(pointer: coarse)'), paged = { get matches() { return roomy.matches && !finger.matches; } }, still = matchMedia('(prefers-reduced-motion: reduce)'), heads = [...document.querySelectorAll('[data-chapter]'), document.querySelector('#background')];
  let glide = 0, wheelAt = 0, wheelBy = 0, sum = 0, spent = false, was = scrollY, way = 1;      // spent: this gesture has done its work, and what is still coming is only momentum
  // The sections as [first, last] scroll positions; both are the same when a section fits the window.
  function screens() { const end = document.documentElement.scrollHeight - innerHeight, tops = heads.map((e, i) => i ? Math.min(end, Math.round(e.getBoundingClientRect().top + scrollY)) : 0); return tops.map((t, i) => { const last = i + 1 < tops.length ? tops[i + 1] - innerHeight : end; return [t, last - t > 20 ? last : t]; }); }
  const inside = (s, y) => { let i = s.length - 1; while (i && s[i][0] > y + 2) i--; return i; };
  function go(to) {
    cancelAnimationFrame(glide); const from = scrollY, far = to - from, time = still.matches ? 0 : Math.min(950, 520 + Math.abs(far) * 0.28), t0 = performance.now(); if (Math.abs(far) < 1) { glide = 0; return; }
    let mine = from; const step = t => { if (Math.abs(scrollY - mine) > 3) { glide = 0; return; } const k = time ? Math.min(1, Math.max(0, (t - t0) / time)) : 1, e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2; scrollTo({ top: k < 1 ? from + far * e : to, behavior: 'instant' }); mine = scrollY; glide = k < 1 ? requestAnimationFrame(step) : 0; };
    glide = requestAnimationFrame(step);
  }
  // Where a step in this direction leads, or null while there is more to read in this section.
  function next(dir) { const s = screens(), y = scrollY, i = inside(s, y), [a, b] = s[i]; if (dir > 0) return y < b - 2 ? null : i + 1 < s.length ? s[i + 1][0] : y; return y > a + 2 ? (y <= b + 2 && b > a ? null : b) : i ? s[i - 1][1] : 0; }
  addEventListener('wheel', e => {
    if (!paged.matches || e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY || document.querySelector('dialog[open]')) return;
    const by = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1), size = Math.abs(by), fresh = e.timeStamp - wheelAt > 180 || by * wheelBy < 0 || (!glide && (size > Math.abs(wheelBy) * 1.6 + 4 || (size >= 80 && size >= Math.abs(wheelBy))));      // momentum fades, a mouse wheel that keeps turning does not
    wheelAt = e.timeStamp; wheelBy = by;
    if (glide) { e.preventDefault(); return; } if (fresh) { spent = false; sum = 0; } if (spent) { e.preventDefault(); return; }
    const to = next(Math.sign(by)); if (to === null) { const s = screens(), [a, b] = s[inside(s, scrollY)], edge = by > 0 ? b : a; if (Math.abs(edge - scrollY) <= Math.abs(by)) { e.preventDefault(); spent = true; go(edge); } return; }
    e.preventDefault(); sum += by; if (Math.abs(sum) > 8) { spent = true; go(to); }
  }, { passive: false });
  addEventListener('keydown', e => {
    if (!paged.matches || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input, textarea, select, dialog') || (e.key === ' ' && e.target.closest('button, a'))) return;
    const dir = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? 1 : e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === ' ' ? -1 : 0; if (!dir) return; if (glide) { e.preventDefault(); return; } const to = next(dir); if (to !== null) { e.preventDefault(); go(to); }
  });
  // Whatever else moved the page (the scrollbar, a link, the Tab key, a new window size): finish on a full section.
  let touching = false; for (const [type, on] of [['touchstart', true], ['touchend', false], ['touchcancel', false]]) addEventListener(type, () => { touching = on; }, { passive: true });
  function align() {
    if (!roomy.matches || (finger.matches && innerHeight < 576)) { if (glide || touching) return; for (const e of heads.slice(1, -1)) { const off = e.getBoundingClientRect().top - parseFloat(getComputedStyle(e).scrollMarginTop); if (Math.abs(off) > 1 && Math.abs(off) < 90) { go(Math.round(scrollY + off)); return; } } return; }
    if (!paged.matches || glide) return; const s = screens(), y = scrollY, i = inside(s, y), [a, b] = s[i]; if (y <= b + 2) return; const n = i + 1 < s.length ? s[i + 1][0] : b, k = (y - b) / (n - b || 1); go(k > (way > 0 ? 0.25 : 0.75) ? n : b);
  }
  let quiet = 0; addEventListener('scroll', () => { if (scrollY !== was) { way = Math.sign(scrollY - was); was = scrollY; } if (!('onscrollend' in window)) { clearTimeout(quiet); quiet = setTimeout(align, 260); } }, { passive: true });
  addEventListener('scrollend', align); addEventListener('resize', () => { clearTimeout(quiet); quiet = setTimeout(align, 260); });
  // Turning a phone or a tablet changes the height of every section, so come back to the one that was being read: spot is its number and how far into it.
  const startOf = e => e === heads[0] ? 0 : e.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(e).scrollMarginTop) || 0), endOf = i => i + 1 < heads.length ? startOf(heads[i + 1]) : document.documentElement.scrollHeight - innerHeight;
  let width = innerWidth, spot = [0, 0], noting = 0;
  function note() { if (innerWidth !== width) return; let i = heads.length - 1; while (i && startOf(heads[i]) > scrollY + 40) i--; const a = startOf(heads[i]); spot = [i, Math.max(0, (scrollY - a) / Math.max(1, endOf(i) - a))]; }
  function back() { const [i, k] = spot, a = startOf(heads[i]), fits = roomy.matches && heads[i].offsetHeight <= innerHeight + 20; cancelAnimationFrame(glide); glide = 0; scrollTo({ top: a + (fits ? 0 : k * (endOf(i) - a)), behavior: 'instant' }); }
  addEventListener('scroll', () => { clearTimeout(noting); noting = setTimeout(note, 100); }, { passive: true });
  addEventListener('resize', () => { if (innerWidth === width) return; width = innerWidth; const keep = spot; clearTimeout(noting); back(); setTimeout(() => { spot = keep; back(); }, 300); });      // a second time, when the bars of the browser have settled
  for (const type of ['pointerdown', 'touchstart']) addEventListener(type, () => { if (glide) { cancelAnimationFrame(glide); glide = 0; } }, { passive: true });

  /* ---------- pictures from the study open larger ---------- */
  const photo = document.querySelector('.photo'); document.querySelectorAll('.shots button').forEach(b => b.addEventListener('click', () => { const i = b.querySelector('img'), p = photo.querySelector('img'); p.src = i.src; p.alt = i.alt; photo.querySelector('p').textContent = i.alt + '.'; photo.showModal(); }));
  photo.addEventListener('click', e => { if (e.target === photo) photo.close(); });

  /* ---------- the shuttle drives along the line in Background ---------- */
  const route = document.querySelector('.route'), stops = [...route.querySelectorAll('dl > div')], cab = route.querySelector('.rider');
  function drive() { const r = route.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; const last = stops[stops.length - 1].offsetTop + 14; cab.style.setProperty('--at', Math.max(14, Math.min(last, innerHeight * 0.45 - r.top)).toFixed(1) + 'px'); }
  addEventListener('scroll', drive, { passive: true }); drive();

  // ===== Analytics: GA4 key events (event names + params listed in CLAUDE.md) =====
  (function() {
      const DEBUG = /[?&]ga_debug\b/.test(location.search);
      function track(name, params) {
          if (DEBUG) console.log('[ga]', name, params || {});
          if (typeof gtag === 'function') gtag('event', name, params);
      }
      const slug = s => s.trim().toLowerCase().replace(/&/g, 'and')
          .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 100);

      function contactMethod(href) {
          if (href.startsWith('mailto:')) return 'email';
          if (href.includes('scholar.google')) return 'google_scholar';
          if (href.includes('linkedin.com')) return 'linkedin';
          if (href.includes('github.com')) return 'github';
          return 'other';
      }

      // --- Link clicks: one delegated listener covers every outgoing link ---
      function onLinkClick(e) {
          if (e.type === 'auxclick' && e.button !== 1) return;   // middle-click opens a tab too
          const a = e.target.closest('a[href]');
          if (!a || a.getAttribute('href').startsWith('#')) return;
          const link_url = a.href;
          const pub = a.closest('.pub-item');

          if (a.closest('.contact-links')) {
              track('contact_click', { method: contactMethod(a.getAttribute('href')), link_url });
          } else if (pub) {
              const heading = pub.closest('.pub-list')?.previousElementSibling;
              track('publication_click', {
                  paper: pub.dataset.paper || slug(pub.querySelector('.pub-item-title').textContent),
                  link_type: slug(a.textContent),              // paper / arxiv / code / project_page / interactive_website
                  pub_category: heading ? slug(heading.textContent) : 'other',
                  link_url
              });
          } else if (a.classList.contains('project-card')) {
              track('project_click', {
                  project: a.dataset.project || slug(a.textContent),
                  link_url
              });
          } else {
              track('external_link_click', {
                  link_text: a.textContent.trim().slice(0, 100),
                  section: a.closest('section')?.id || 'other',
                  link_url
              });
          }
      }
      document.addEventListener('click', onLinkClick);
      document.addEventListener('auxclick', onLinkClick);

      // --- Town square: which demo was started ---
      document.addEventListener('click', e => { const b = e.target.closest('[data-ask], [data-do]'); if (b) track('demo_play', { demo: b.dataset.ask || b.dataset.do }); });

      // Many people copy the address instead of clicking mailto:
      document.addEventListener('copy', () => {
          if (String(window.getSelection()).includes('@')) track('contact_click', { method: 'email_copy' });
      });

      // --- Scroll depth milestones (bottom of viewport vs page height, like GA's own scroll event) ---
      const marks = [25, 50, 75, 90];
      let maxPct = 0;
      window.addEventListener('scroll', () => {
          const pct = (window.scrollY + window.innerHeight) / document.documentElement.scrollHeight * 100;
          maxPct = Math.max(maxPct, pct);
          while (marks.length && maxPct >= marks[0]) track('scroll_depth', { percent_scrolled: marks.shift() });
          checkReadComplete();
      }, { passive: true });

      // --- Read complete: reached 90% AND spent >= 30 s with the tab visible ---
      let visibleSec = 0, readDone = false;
      const readTimer = setInterval(() => {
          if (!document.hidden) visibleSec++;
          checkReadComplete();
      }, 1000);
      function checkReadComplete() {
          if (readDone || maxPct < 90 || visibleSec < 30) return;
          readDone = true;
          clearInterval(readTimer);
          track('read_complete');
      }

      // --- Section views: a section counts once it fills the screen (or is half visible) for 1 s ---
      const dwell = {};
      const secObs = new IntersectionObserver(entries => {
          entries.forEach(en => {
              const id = en.target.id;
              const inView = en.intersectionRatio >= 0.5 || en.intersectionRect.height >= window.innerHeight * 0.4;
              if (inView && !dwell[id]) {
                  dwell[id] = setTimeout(() => {
                      secObs.unobserve(en.target);
                      track('section_view', { section: id });
                  }, 1000);
              } else if (!inView && dwell[id]) {
                  clearTimeout(dwell[id]);
                  delete dwell[id];
              }
          });
      }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
      document.querySelectorAll('section[id]:not(#about)').forEach(s => secObs.observe(s));
  })();
})();
