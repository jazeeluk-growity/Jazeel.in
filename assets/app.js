(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  var payloadEl = $('cms-payload');
  var DATA = {};
  if (payloadEl) {
    try { DATA = JSON.parse(payloadEl.textContent || '{}'); } catch (_) { DATA = {}; }
  }

  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Mobile Drawer
  var bg = $('bg');
  var drawer = $('drawer');
  var backdrop = $('drawer-backdrop');
  var drawerClose = $('drawer-close');

  function setDrawer(open) {
    if (!drawer || !bg) return;
    drawer.classList.toggle('o', open);
    if (backdrop) backdrop.classList.toggle('o', open);
    bg.setAttribute('aria-expanded', open ? 'true' : 'false');
    drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
    document.body.style.overflow = open ? 'hidden' : '';
    if (open && drawerClose) drawerClose.focus();
    if (!open && document.activeElement && drawer.contains(document.activeElement)) bg.focus();
  }

  if (bg && drawer) {
    bg.addEventListener('click', function () {
      setDrawer(!drawer.classList.contains('o'));
    });
    if (drawerClose) drawerClose.addEventListener('click', function () { setDrawer(false); });
    if (backdrop) backdrop.addEventListener('click', function () { setDrawer(false); });
    drawer.addEventListener('click', function (e) {
      if (e.target.closest('a')) setDrawer(false);
    });
  }

  // Modal
  var mo = $('mo');
  var mb = $('mb');
  var lastTrigger = null;

  function closeModal() {
    if (!mo) return;
    mo.classList.remove('o');
    if (mb) mb.className = 'mb';
    document.body.style.overflow = '';
    if (lastTrigger) {
      lastTrigger.focus();
      lastTrigger = null;
    }
  }

  if (mo) {
    mo.addEventListener('click', function (e) {
      if (e.target === mo) closeModal();
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (mo && mo.classList.contains('o')) closeModal();
      if (drawer && drawer.classList.contains('o')) setDrawer(false);
    }
  });

  function renderLogoHtml(j) {
    if (j.logo) {
      return '<div class="lgo" style="background:' + esc(j.logoBg || 'transparent') + '">' +
        '<img src="' + esc(j.logo) + '" alt="' + esc(j.org) + ' logo" width="' + esc(j.logoWidth || 160) + '" height="' + esc(j.logoHeight || 160) + '" loading="lazy">' +
        '</div>';
    }
    return '<div class="lgo"><span class="mn" aria-hidden="true">' + esc(j.mono || '') + '</span></div>';
  }

  // Expertise Accordion
  document.querySelectorAll('#ex .cd.acc').forEach(function (card) {
    card.addEventListener('click', function () {
      var expanded = card.classList.toggle('x');
      card.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      var hint = card.querySelector('small');
      if (hint) hint.textContent = expanded ? 'Tap to collapse' : 'Tap to expand';
    });
  });

  // Projects Modal
  var projects = DATA.projects || [];
  document.querySelectorAll('[data-p]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var idx = Number(btn.getAttribute('data-p'));
      var p = projects[idx];
      if (!p || !mb || !mo) return;
      lastTrigger = btn;
      var tagsHtml = (p.tags && p.tags.length)
        ? '<div style="margin:14px 0 20px">' + p.tags.map(function (t) { return '<span class="tg">' + esc(t) + '</span>'; }).join('') + '</div>'
        : '';
      var linkHtml = p.url
        ? '<a class="b p" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer">Visit Project</a> '
        : '';
      mb.className = 'mb';
      mb.innerHTML =
        '<button class="x2" id="cx" aria-label="Close modal">&times;</button>' +
        '<h3 id="mt-title">' + esc(p.title) + '</h3>' +
        '<div class="eb">' + esc(p.category) + '</div>' +
        '<p class="mu">' + esc(p.description) + '</p>' +
        tagsHtml +
        '<p style="margin-top:20px;display:flex;gap:10px;flex-wrap:wrap">' + linkHtml +
        '<button class="b" id="cx-btn" type="button">Close</button></p>';
      mo.setAttribute('aria-labelledby', 'mt-title');
      mo.classList.add('o');
      document.body.style.overflow = 'hidden';
      $('cx').onclick = $('cx-btn').onclick = closeModal;
      $('cx').focus();
    });
  });

  // Organisations Modal
  var orgs = DATA.organisations || [];
  var og = $('og');
  if (og) {
    og.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-o]');
      if (!btn || !mb || !mo) return;
      var j = orgs[Number(btn.getAttribute('data-o'))];
      if (!j) return;
      lastTrigger = btn;
      var groupsHtml = (j.groups || []).map(function (g) {
        return '<h4>' + esc(g.title) + '</h4><ul>' +
          (g.items || []).map(function (item) { return '<li>' + esc(item) + '</li>'; }).join('') +
          '</ul>';
      }).join('');
      var focusHtml = (j.focus && j.focus.length)
        ? '<h4>Key focus areas</h4><div>' + j.focus.map(function (t) { return '<span class="tg">' + esc(t) + '</span>'; }).join('') + '</div>'
        : '';
      var initHtml = (j.init && j.init.length)
        ? '<h4>Initiatives</h4><div>' + j.init.map(function (t) { return '<span class="tg">' + esc(t) + '</span>'; }).join('') + '</div>'
        : '';
      var siteBtn = j.url
        ? '<a class="b p" href="' + esc(j.url) + '" target="_blank" rel="noopener noreferrer">Visit ' + esc(j.url.replace(/^https?:\/\//, '')) + '</a> '
        : '';

      mb.className = 'mb wide';
      mb.innerHTML =
        '<button class="x2" id="cx2" aria-label="Close modal">&times;</button>' +
        '<div class="oh">' + renderLogoHtml(j) +
        '<div><h3 id="ot" style="margin:0">' + esc(j.org) + '</h3>' +
        '<div class="mu">' + esc(j.role) + '</div>' +
        (j.loc ? '<small class="mu" style="display:block">' + esc(j.loc) + '</small>' : '') +
        (j.dur ? '<small class="mu" style="display:block">Period: ' + esc(j.dur) + '</small>' : '') +
        '</div></div>' +
        '<p class="mu" style="margin-top:18px">' + esc(j.sum) + '</p>' +
        groupsHtml + focusHtml + initHtml +
        '<p style="margin-top:24px;display:flex;gap:10px;flex-wrap:wrap">' + siteBtn +
        '<button class="b" id="cx3" type="button">Close</button></p>';
      mo.setAttribute('aria-labelledby', 'ot');
      mo.classList.add('o');
      document.body.style.overflow = 'hidden';
      $('cx2').onclick = $('cx3').onclick = closeModal;
      $('cx2').focus();
    });
  }

  // Insights Filter & Search
  var filterWrap = $('fl');
  var postGrid = $('post-grid');
  var searchInput = $('insights-search');
  var emptyMsg = $('insights-empty');
  var activeCat = 'All';

  function applyPostFilter() {
    if (!postGrid) return;
    var q = searchInput ? searchInput.value.trim().toLowerCase() : '';
    var cards = postGrid.querySelectorAll('.post-card');
    var visible = 0;
    cards.forEach(function (card) {
      var cat = card.getAttribute('data-cat') || '';
      var text = (card.textContent || '').toLowerCase();
      var matchCat = activeCat === 'All' || cat === activeCat;
      var matchQ = !q || text.indexOf(q) !== -1;
      var show = matchCat && matchQ;
      card.hidden = !show;
      if (show) visible++;
    });
    if (emptyMsg) emptyMsg.hidden = visible > 0;
  }

  if (filterWrap) {
    filterWrap.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-cat]');
      if (!btn) return;
      activeCat = btn.getAttribute('data-cat') || 'All';
      filterWrap.querySelectorAll('button').forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      applyPostFilter();
    });
  }
  if (searchInput) {
    searchInput.addEventListener('input', applyPostFilter);
  }

  // Rotating hero word
  var rot = $('rot');
  var rotWords = (DATA.rotatingWords && DATA.rotatingWords.length) ? DATA.rotatingWords : [];
  if (rot && rotWords.length > 1 && !reducedMotion) {
    var wi = 0;
    setInterval(function () {
      rot.classList.add('f');
      setTimeout(function () {
        wi = (wi + 1) % rotWords.length;
        rot.textContent = rotWords[wi];
        rot.classList.remove('f');
      }, 300);
    }, 2700);
  }

  // Reveal Observer
  var revEls = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window && !reducedMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    revEls.forEach(function (el) { io.observe(el); });
  } else {
    revEls.forEach(function (el) { el.classList.add('in'); });
  }

  // Scrollspy & Nav state
  var nv = $('nv');
  var pb = $('pb');
  var tl = document.querySelector('.tl');
  var ph = document.querySelector('.hero .ph');

  function onScroll() {
    var y = window.scrollY || window.pageYOffset || 0;
    if (nv) nv.classList.toggle('s', y > 24);
    if (pb) {
      var doc = document.documentElement;
      var max = Math.max(1, doc.scrollHeight - window.innerHeight);
      pb.style.width = Math.min(100, Math.max(0, (y / max) * 100)) + '%';
    }
    if (tl) {
      var r = tl.getBoundingClientRect();
      var pct = Math.max(0, Math.min(1, (window.innerHeight * 0.65 - r.top) / Math.max(1, r.height))) * 100;
      tl.style.setProperty('--tp', pct + '%');
    }
    if (ph && finePointer && !reducedMotion && y < window.innerHeight) {
      ph.style.transform = 'translateY(' + (-y * 0.06) + 'px)';
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if ('IntersectionObserver' in window) {
    var sections = document.querySelectorAll('section[id], header[id]');
    if (sections.length) {
      var so = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var hash = '#' + entry.target.id;
            document.querySelectorAll('.lk a, .drawer a').forEach(function (a) {
              var href = a.getAttribute('href') || '';
              a.classList.toggle('on', href === hash || href === '/' + hash);
            });
          }
        });
      }, { rootMargin: '-42% 0px -50% 0px' });
      sections.forEach(function (s) { so.observe(s); });
    }
  }

  // Contact Form (API + mailto fallback)
  var form = $('f');
  if (form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var n = $('n').value.trim();
      var e = $('e').value.trim();
      var t = $('t').value;
      var m = $('m').value.trim();
      var hp = $('hp') ? $('hp').value : '';
      var ok = true;

      $('en').textContent = n.length < 2 ? (ok = false, 'Please enter your name.') : '';
      $('ee').textContent = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? '' : (ok = false, 'Please enter a valid email.');
      $('em').textContent = m.length < 10 ? (ok = false, 'Please share a few more details.') : '';
      if (!ok || hp) return;

      var statusEl = $('ok');
      var submitBtn = form.querySelector('button[type="submit"]');
      var emailTo = DATA.contactEmail || 'jazeel@scalora.agency';
      if (submitBtn) submitBtn.disabled = true;
      statusEl.style.color = 'var(--cy)';
      statusEl.textContent = 'Sending your message...';

      fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: n, email: e, topic: t, message: m, website: hp })
      })
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .then(function () {
          statusEl.textContent = 'Thank you! Your message has been received and saved. I will get back to you soon.';
          form.reset();
        })
        .catch(function () {
          var subject = 'Collaboration inquiry: ' + t;
          var body = 'Name: ' + n + '\nEmail: ' + e + '\n\n' + m;
          window.location.href = 'mailto:' + emailTo + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
          statusEl.textContent = 'Opening your email app. You can also reach me directly on WhatsApp.';
          form.reset();
        })
        .finally(function () {
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  // Desktop-only pointer enhancements
  if (finePointer && !reducedMotion) {
    var cr = $('cr');
    var sp = $('sp');
    var heroEl = document.querySelector('.hero');
    var o1 = document.querySelector('.o1');
    var o2 = document.querySelector('.o2');

    if (cr) cr.style.display = 'block';
    window.addEventListener('mousemove', function (e) {
      if (cr) {
        cr.style.transform = 'translate(' + (e.clientX - 17) + 'px,' + (e.clientY - 17) + 'px)';
        cr.classList.toggle('h', !!e.target.closest('a,button,.cd,.post-card'));
      }
      if (sp) {
        sp.style.setProperty('--sx', e.clientX + 'px');
        sp.style.setProperty('--sy', e.clientY + 'px');
        sp.classList.add('on');
      }
      if (o1 && o2) {
        var dx = (e.clientX / window.innerWidth - 0.5) * 36;
        var dy = (e.clientY / window.innerHeight - 0.5) * 36;
        o1.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
        o2.style.transform = 'translate(' + (-dx) + 'px,' + (-dy) + 'px)';
      }
    }, { passive: true });

    if (heroEl) {
      heroEl.addEventListener('mousemove', function (e) {
        heroEl.style.setProperty('--hx', e.clientX + 'px');
        heroEl.style.setProperty('--hy', e.clientY + 'px');
      }, { passive: true });
    }

    document.addEventListener('mouseleave', function () {
      if (sp) sp.classList.remove('on');
    });

    document.querySelectorAll('.cd').forEach(function (c) {
      c.addEventListener('mousemove', function (e) {
        var r = c.getBoundingClientRect();
        var x = e.clientX - r.left;
        var y = e.clientY - r.top;
        c.style.setProperty('--mx', x + 'px');
        c.style.setProperty('--my', y + 'px');
      }, { passive: true });
    });
  }
})();
