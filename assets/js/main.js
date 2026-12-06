/* ==========================================================================
   Down South Surf Camp — site interactions
   Plain JavaScript, no dependencies. Every feature is a progressive
   enhancement: the page reads fine and all links work without it.
   ========================================================================== */
(() => {
  'use strict';

  /* ---------- Camp details used by the booking form ---------- */
  const CAMP = {
    name: 'Down South Surf Camp',
    whatsapp: '94740894330', // international format, digits only
  };

  const $ = (sel, scope = document) => scope.querySelector(sel);
  const $$ = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));
  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const autoplayOK = () => !reducedMotion.matches && !saveData;
  const pad2 = (n) => String(n).padStart(2, '0');
  const hasIO = 'IntersectionObserver' in window;

  root.classList.add('js-ready');

  /* Videos carry their file in data-src so nothing is downloaded until needed. */
  function arm(video) {
    if (video && !video.getAttribute('src') && video.dataset.src) {
      video.src = video.dataset.src;
    }
  }

  /* ---------- Scroll lock while a dialog is open ---------- */
  let locks = 0;
  function lockScroll() {
    if (locks++ === 0) {
      root.style.setProperty('--sbw', `${window.innerWidth - root.clientWidth}px`);
      root.classList.add('is-locked');
    }
  }
  function unlockScroll() {
    if (locks > 0 && --locks === 0) {
      root.classList.remove('is-locked');
      root.style.removeProperty('--sbw');
    }
  }

  /* ---------- Header state, floating CTAs, parallax ---------- */
  const header = $('[data-header]');
  const parallaxEls = $$('[data-parallax]');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  function parallax() {
    if (!parallaxEls.length || reducedMotion.matches || !finePointer.matches) return;
    const vh = window.innerHeight;
    parallaxEls.forEach((el) => {
      const prev = el._shift || 0;
      const r = el.getBoundingClientRect();
      const top = r.top - prev; // position without our own offset
      if (top + r.height < -200 || top > vh + 200) return;
      const shift = (top + r.height / 2 - vh / 2) * parseFloat(el.dataset.parallax);
      el._shift = shift;
      el.style.translate = `0 ${shift.toFixed(1)}px`;
    });
  }

  let scrollQueued = false;
  function onScroll() {
    scrollQueued = false;
    const y = window.scrollY;
    if (header) header.classList.toggle('is-scrolled', y > 16);
    root.classList.toggle('is-past-hero', y > window.innerHeight * 0.6);
    parallax();
  }
  function queueScroll() {
    if (!scrollQueued) {
      scrollQueued = true;
      requestAnimationFrame(onScroll);
    }
  }
  window.addEventListener('scroll', queueScroll, { passive: true });
  window.addEventListener('resize', queueScroll);
  onScroll();

  /* Hide the floating booking buttons while the booking section or the footer
     (which has its own contact links) is on screen */
  const quietZones = [$('#book'), $('.footer')].filter(Boolean);
  if (quietZones.length && hasIO) {
    const visible = new Set();
    const quiet = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        });
        root.classList.toggle('is-booking', visible.size > 0);
      },
      { rootMargin: '0px 0px -20% 0px' }
    );
    quietZones.forEach((zone) => quiet.observe(zone));
  }

  /* Highlight the nav link of the section currently in the middle of the screen */
  const navLinks = $$('.nav a[href^="#"]');
  if (navLinks.length && hasIO) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = `#${entry.target.id}`;
          navLinks.forEach((a) => {
            if (a.getAttribute('href') === id) a.setAttribute('aria-current', 'true');
            else a.removeAttribute('aria-current');
          });
        });
      },
      { rootMargin: '-45% 0px -50% 0px' }
    );
    $$('main > section[id]').forEach((s) => spy.observe(s));
  }

  /* ---------- Mobile menu (native <dialog>) ---------- */
  const menu = $('#menu');
  const menuBtn = $('[data-menu-open]');
  if (menu && menuBtn) {
    if (typeof menu.showModal === 'function') {
      const closeMenu = (animate = true) => {
        if (!menu.open) return;
        if (!animate || reducedMotion.matches) {
          menu.classList.remove('is-closing');
          menu.close();
          return;
        }
        menu.classList.add('is-closing');
        let done = false;
        const finish = (e) => {
          if (done || (e && (e.target !== menu || e.animationName !== 'menu-out'))) return;
          done = true;
          menu.removeEventListener('animationend', finish);
          menu.classList.remove('is-closing');
          if (menu.open) menu.close();
        };
        menu.addEventListener('animationend', finish);
        setTimeout(() => finish(), 420);
      };

      menuBtn.addEventListener('click', () => {
        menu.classList.remove('is-closing');
        menu.showModal();
        menuBtn.setAttribute('aria-expanded', 'true');
        lockScroll();
      });
      menu.addEventListener('close', () => {
        menuBtn.setAttribute('aria-expanded', 'false');
        unlockScroll();
      });
      $$('[data-menu-close]', menu).forEach((b) => b.addEventListener('click', () => closeMenu()));
      $$('[data-menu-link]', menu).forEach((a) => {
        a.addEventListener('click', (e) => {
          const hash = a.getAttribute('href');
          const target = hash && hash.length > 1 ? $(hash) : null;
          closeMenu(false);
          if (!target) return;
          e.preventDefault();
          requestAnimationFrame(() => {
            target.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
            history.pushState(null, '', hash);
          });
        });
      });
      window.matchMedia('(min-width: 1040px)').addEventListener('change', (e) => {
        if (e.matches) closeMenu(false);
      });
    } else {
      // Very old browsers: send people to the footer navigation instead
      menuBtn.addEventListener('click', () => {
        const footer = $('.footer');
        if (footer) footer.scrollIntoView();
      });
    }
  }

  /* ---------- Reveal on scroll ---------- */
  const revealEls = $$('[data-reveal]');
  if (hasIO && !reducedMotion.matches) {
    const revealer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-in');
          revealer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -7% 0px', threshold: 0.08 }
    );
    revealEls.forEach((el) => revealer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-in'));
  }

  /* ---------- Hero: silent loops in the floating cards ---------- */
  const loops = $$('video[data-autoplay]');
  loops.forEach((v) => v.addEventListener('playing', () => v.classList.add('is-playing')));
  if (loops.length && hasIO) {
    const watcher = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const v = entry.target;
          if (entry.isIntersecting && autoplayOK() && !document.hidden) {
            arm(v);
            const p = v.play();
            if (p && p.catch) p.catch(() => {});
          } else {
            v.pause();
          }
        });
      },
      { threshold: 0.2 }
    );
    loops.forEach((v) => watcher.observe(v));
  }

  /* ---------- Lessons: story-style walkthrough ---------- */
  function initStories(el) {
    const slides = $$('.story', el);
    const bars = $$('.stories__bar i', el);
    const stepBtns = $$('[data-steps] [data-step]');
    const countEl = $('[data-stories-count]', el);
    const titleEl = $('[data-stories-title]', el);
    const toggleBtn = $('[data-stories-toggle]', el);
    const total = slides.length;
    const PHOTO_MS = 6500;
    if (!total) return;

    let index = 0;
    let inView = false;
    let wantPlay = autoplayOK();
    let running = false;
    let raf = 0;
    let timed = false; // photo slides (and clips that refuse to play) advance on a timer
    let timerStart = 0;
    let timerElapsed = 0;

    const videoOf = (i) => $('video', slides[i]);
    const setBar = (i, p) => {
      if (bars[i]) bars[i].style.setProperty('--p', Math.min(1, Math.max(0, p)).toFixed(4));
    };

    function paint() {
      slides.forEach((s, i) => s.classList.toggle('is-active', i === index));
      bars.forEach((_, i) => setBar(i, i < index ? 1 : 0));
      stepBtns.forEach((b) => {
        const on = Number(b.dataset.step) === index;
        const li = b.closest('.step');
        if (li) li.classList.toggle('is-active', on);
        if (on) b.setAttribute('aria-current', 'step');
        else b.removeAttribute('aria-current');
      });
      if (countEl) countEl.textContent = `${pad2(index + 1)} / ${pad2(total)}`;
      if (titleEl) titleEl.textContent = slides[index].dataset.title || '';
    }

    function tick() {
      const v = videoOf(index);
      if (v && !timed) {
        if (v.duration) setBar(index, v.currentTime / v.duration);
      } else {
        const p = (timerElapsed + performance.now() - timerStart) / PHOTO_MS;
        setBar(index, p);
        if (p >= 1) {
          go(index + 1);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    }

    function start() {
      running = true;
      const v = videoOf(index);
      timed = !v;
      timerStart = performance.now();
      if (v) {
        arm(v);
        const p = v.play();
        if (p && p.catch) {
          p.catch(() => {
            // autoplay refused or file missing: keep the story moving on a timer
            if (running && videoOf(index) === v) {
              timed = true;
              timerStart = performance.now();
            }
          });
        }
      }
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    }

    function stop() {
      running = false;
      cancelAnimationFrame(raf);
      const v = videoOf(index);
      if (v) v.pause();
      if (timed) timerElapsed += performance.now() - timerStart;
    }

    function sync() {
      const should = wantPlay && inView && !document.hidden;
      if (should && !running) start();
      else if (!should && running) stop();
      el.classList.toggle('is-paused', !wantPlay);
      if (toggleBtn) toggleBtn.setAttribute('aria-label', wantPlay ? 'Pause' : 'Play');
    }

    function go(i) {
      cancelAnimationFrame(raf);
      running = false;
      const old = videoOf(index);
      if (old) old.pause();
      index = ((i % total) + total) % total;
      timerElapsed = 0;
      timed = false;
      const v = videoOf(index);
      if (v) {
        try {
          v.currentTime = 0;
        } catch (err) {
          /* not seekable yet */
        }
      }
      paint();
      // get the following clip ready so the hand-over is instant
      const next = videoOf((index + 1) % total);
      if (next && wantPlay && inView) {
        next.preload = 'metadata';
        arm(next);
      }
      sync();
    }

    slides.forEach((s, i) => {
      const v = $('video', s);
      if (!v) return;
      v.addEventListener('playing', () => v.classList.add('is-playing'));
      v.addEventListener('ended', () => {
        if (i === index && running) go(index + 1);
      });
    });

    stepBtns.forEach((b) => {
      b.addEventListener('click', () => {
        go(Number(b.dataset.step));
        if (!inView) el.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'center' });
      });
    });
    const prev = $('[data-stories-prev]', el);
    const next = $('[data-stories-next]', el);
    if (prev) prev.addEventListener('click', () => go(index - 1));
    if (next) next.addEventListener('click', () => go(index + 1));
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        wantPlay = !wantPlay;
        sync();
      });
    }
    el.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') go(index + 1);
      else if (e.key === 'ArrowLeft') go(index - 1);
    });

    if (hasIO) {
      new IntersectionObserver(
        ([entry]) => {
          inView = entry.isIntersecting;
          sync();
        },
        { threshold: 0.35 }
      ).observe(el);
    } else {
      inView = true;
    }
    document.addEventListener('visibilitychange', sync);
    paint();
    sync();
  }
  $$('[data-stories]').forEach(initStories);

  /* ---------- Camp-life reels ---------- */
  function initReels(el) {
    const track = $('.reels__track', el);
    const cards = $$('.reel', el);
    const prevBtn = $('[data-reels-prev]');
    const nextBtn = $('[data-reels-next]');
    if (!track || !cards.length) return;
    let current = null;
    let justDragged = false;

    const pause = (card) => $('video', card).pause();
    const play = (card) => {
      if (current && current !== card) pause(current);
      current = card;
      const v = $('video', card);
      arm(v);
      card.classList.add('is-loading');
      const p = v.play();
      if (p && p.catch) p.catch(() => card.classList.remove('is-loading'));
    };

    cards.forEach((card) => {
      const btn = $('.reel__btn', card);
      const v = $('video', card);
      const title = btn.dataset.title || 'video';
      btn.addEventListener('click', (e) => {
        if (justDragged) {
          e.preventDefault();
          return;
        }
        if (v.paused) play(card);
        else pause(card);
      });
      v.addEventListener('playing', () => {
        card.classList.remove('is-loading');
        card.classList.add('is-playing');
        btn.setAttribute('aria-label', `Pause video: ${title}`);
      });
      v.addEventListener('pause', () => {
        card.classList.remove('is-playing', 'is-loading');
        btn.setAttribute('aria-label', `Play video: ${title}`);
      });
      v.addEventListener('timeupdate', () => {
        if (v.duration) card.style.setProperty('--p', (v.currentTime / v.duration).toFixed(3));
      });
    });

    // stop a clip once its card is scrolled away
    if (hasIO) {
      const watcher = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) pause(entry.target);
          });
        },
        { threshold: 0.4 }
      );
      cards.forEach((c) => watcher.observe(c));
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && current) pause(current);
    });

    // arrows
    const gap = () => parseFloat(getComputedStyle(track).columnGap) || 16;
    const cardStep = () => cards[0].getBoundingClientRect().width + gap();
    const updateNav = () => {
      if (!prevBtn || !nextBtn) return;
      const max = track.scrollWidth - track.clientWidth - 2;
      prevBtn.disabled = track.scrollLeft <= 2;
      nextBtn.disabled = track.scrollLeft >= max;
    };
    const scrollCards = (dir) => {
      track.scrollBy({ left: dir * cardStep() * 2, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    };
    if (prevBtn) prevBtn.addEventListener('click', () => scrollCards(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => scrollCards(1));
    let navQueued = false;
    track.addEventListener(
      'scroll',
      () => {
        if (navQueued) return;
        navQueued = true;
        requestAnimationFrame(() => {
          navQueued = false;
          updateNav();
        });
      },
      { passive: true }
    );
    window.addEventListener('resize', updateNav);
    updateNav();

    // drag to scroll with a mouse (touch devices scroll natively)
    let down = false;
    let startX = 0;
    let startLeft = 0;
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true;
      startX = e.clientX;
      startLeft = track.scrollLeft;
    });
    window.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (!track.classList.contains('is-dragging') && Math.abs(dx) < 7) return;
      track.classList.add('is-dragging');
      track.scrollLeft = startLeft - dx;
    });
    const endDrag = () => {
      if (!down) return;
      down = false;
      if (!track.classList.contains('is-dragging')) return;
      justDragged = true;
      setTimeout(() => {
        justDragged = false;
      }, 0);
      // settle on the nearest card, then hand control back to CSS scroll-snap
      const step = cardStep();
      const max = track.scrollWidth - track.clientWidth;
      const target = Math.min(max, Math.max(0, Math.round(track.scrollLeft / step) * step));
      track.scrollTo({ left: target, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      setTimeout(() => track.classList.remove('is-dragging'), 450);
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
  }
  $$('[data-reels]').forEach(initReels);

  /* ---------- Surf calendar: mark the current month ---------- */
  const month = new Date().getMonth();
  $$('[data-month]').forEach((el) => {
    if (Number(el.dataset.month) === month) {
      el.classList.add('is-now');
      el.setAttribute('aria-current', 'date');
    }
  });
  const seasonNow = $('[data-season-now]');
  if (seasonNow) {
    const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const mid = 'we are right in the main season';
    const wet = 'monsoon season, with a wilder ocean and a quieter beach';
    const notes = [mid, mid, mid, 'these are the last weeks of the main season', 'the monsoon is on its way and the beach is getting quieter', wet, wet, wet, wet,
      'the monsoon is winding down and the main season is around the corner', 'the main season is just getting started', mid];
    seasonNow.textContent = `It's ${names[month]}: ${notes[month]}.`;
    seasonNow.hidden = false;
  }

  /* ---------- Gallery lightbox (native <dialog>) ---------- */
  (function initLightbox() {
    const dlg = $('#lightbox');
    const links = $$('[data-lightbox]');
    // Without <dialog> support the tiles simply stay normal links to the large photos.
    if (!dlg || !links.length || typeof dlg.showModal !== 'function') return;
    const media = $('[data-lb-media]', dlg);
    const caption = $('[data-lb-caption]', dlg);
    const count = $('[data-lb-count]', dlg);
    const stage = $('[data-lb-stage]', dlg);
    let index = 0;
    let token = 0;

    function render() {
      const a = links[index];
      const mine = ++token;
      dlg.classList.add('is-loading');
      const pic = document.createElement('picture');
      const source = document.createElement('source');
      source.type = 'image/webp';
      source.srcset = a.dataset.webp;
      const img = document.createElement('img');
      img.alt = a.dataset.caption || '';
      img.width = Number(a.dataset.w);
      img.height = Number(a.dataset.h);
      pic.append(source, img);
      img.src = a.getAttribute('href');
      const show = () => {
        if (mine !== token) return;
        media.replaceChildren(pic);
        dlg.classList.remove('is-loading');
      };
      (img.decode ? img.decode() : Promise.resolve()).then(show, show);
      caption.textContent = a.dataset.caption || '';
      count.textContent = `${index + 1} / ${links.length}`;
      // warm up the neighbours
      [index + 1, index - 1].forEach((k) => {
        const n = links[(k + links.length) % links.length];
        new Image().src = n.dataset.webp;
      });
    }
    const step = (dir) => {
      index = (index + dir + links.length) % links.length;
      render();
    };

    links.forEach((a, i) => {
      a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // let people open in a new tab
        e.preventDefault();
        index = i;
        media.replaceChildren();
        render();
        dlg.showModal();
        lockScroll();
      });
    });
    dlg.addEventListener('close', () => {
      unlockScroll();
      token++;
      media.replaceChildren();
    });
    $('[data-lb-close]', dlg).addEventListener('click', () => dlg.close());
    $('[data-lb-prev]', dlg).addEventListener('click', () => step(-1));
    $('[data-lb-next]', dlg).addEventListener('click', () => step(1));
    dlg.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
    });

    // swipe between photos; a plain click on the dark area closes the viewer
    let downX = null;
    let swiped = false;
    stage.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      swiped = false;
    });
    stage.addEventListener('pointerup', (e) => {
      if (downX === null) return;
      const dx = e.clientX - downX;
      downX = null;
      if (Math.abs(dx) > 56) {
        swiped = true;
        step(dx < 0 ? 1 : -1);
      }
    });
    stage.addEventListener('pointercancel', () => {
      downX = null;
    });
    dlg.addEventListener('click', (e) => {
      if (swiped) {
        swiped = false;
        return;
      }
      if (e.target === dlg || e.target === stage || e.target === media) dlg.close();
    });
  })();

  /* ---------- Map: load Google Maps only when asked ---------- */
  const map = $('[data-map]');
  const mapBtn = map ? $('[data-map-load]', map) : null;
  if (map && mapBtn) {
    mapBtn.addEventListener('click', () => {
      const frame = document.createElement('iframe');
      frame.src = map.dataset.src;
      frame.title = `Map showing ${CAMP.name} in Weligama`;
      frame.loading = 'lazy';
      frame.referrerPolicy = 'no-referrer-when-downgrade';
      frame.setAttribute('allowfullscreen', '');
      map.appendChild(frame);
      map.classList.add('is-loaded');
    });
  }

  /* ---------- Booking form -> WhatsApp message ---------- */
  const form = $('[data-booking]');
  if (form) {
    const nameInput = $('#bf-name', form);
    const dateInput = $('#bf-date', form);
    const peopleInput = $('#bf-people', form);
    const nameError = $('#bf-name-error', form);
    const clampPeople = (v) => Math.min(40, Math.max(1, Math.round(Number(v)) || 1));

    const today = new Date();
    dateInput.min = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`;

    $('[data-step-up]', form).addEventListener('click', () => {
      peopleInput.value = clampPeople(Number(peopleInput.value) + 1);
    });
    $('[data-step-down]', form).addEventListener('click', () => {
      peopleInput.value = clampPeople(Number(peopleInput.value) - 1);
    });
    peopleInput.addEventListener('change', () => {
      peopleInput.value = clampPeople(peopleInput.value);
    });
    nameInput.addEventListener('input', () => {
      nameInput.removeAttribute('aria-invalid');
      nameError.hidden = true;
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const who = nameInput.value.trim();
      if (!who) {
        nameInput.setAttribute('aria-invalid', 'true');
        nameError.hidden = false;
        nameInput.focus();
        return;
      }
      const data = new FormData(form);
      const lines = [`Hi ${CAMP.name}!`, '', `Name: ${who}`, `Interested in: ${data.get('interest')}`];
      if (dateInput.value) {
        const d = new Date(`${dateInput.value}T12:00:00`);
        const pretty = Number.isNaN(d.getTime())
          ? dateInput.value
          : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
        lines.push(`Date: ${pretty}`);
      } else {
        lines.push('Date: flexible');
      }
      lines.push(`People: ${clampPeople(peopleInput.value)}`, `Surf experience: ${data.get('experience')}`);
      const notes = String(data.get('notes') || '').trim();
      if (notes) lines.push(`Notes: ${notes}`);

      const url = `https://wa.me/${CAMP.whatsapp}?text=${encodeURIComponent(lines.join('\n'))}`;
      const win = window.open(url, '_blank');
      if (win) win.opener = null;
      else window.location.href = url; // pop-up blocked: continue in this tab
    });
  }

  /* ---------- Footer year ---------- */
  $$('[data-year]').forEach((el) => {
    el.textContent = new Date().getFullYear();
  });
})();
