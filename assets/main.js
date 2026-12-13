(function () {
  document.documentElement.classList.remove('no-js');

  // Mobile menu
  var btn = document.querySelector('.menu-btn');
  var links = document.getElementById('nav-links');
  if (btn && links) {
    btn.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    links.addEventListener('click', function (e) {
      if (e.target.closest('a')) { links.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && links.classList.contains('open')) {
        links.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.focus();
      }
    });
  }

  // Light/dark switch: light by default, remembers the visitor's choice
  var tt = document.querySelector('[data-theme-toggle]');
  if (tt) {
    var root = document.documentElement;
    var label = function () { tt.setAttribute('aria-label', root.dataset.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'); };
    label();
    tt.addEventListener('click', function () {
      var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      root.classList.add('theme-switching');
      if (next === 'dark') root.dataset.theme = 'dark'; else delete root.dataset.theme;
      try { localStorage.setItem('sc-theme', next); } catch (e) {}
      label();
      setTimeout(function () { root.classList.remove('theme-switching'); }, 400);
    });
  }

  // Header border on scroll
  var header = document.querySelector('.site-header');
  var onScroll = function () { if (header) header.classList.toggle('scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Reveal on scroll
  var els = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (el) { io.observe(el); });
  } else { els.forEach(function (el) { el.classList.add('in'); }); }

  // Forms -> SiteComply scanner (scan form) or Web3Forms -> matt@sitecomply.ca
  document.querySelectorAll('form[data-sc-form]').forEach(function (form) {
    var status = form.querySelector('.form-status');
    var submit = form.querySelector('button[type="submit"]');
    function validate() {
      var first = null;
      form.querySelectorAll('[required]').forEach(function (f) {
        var ok = f.checkValidity();
        f.setAttribute('aria-invalid', ok ? 'false' : 'true');
        if (!ok && !first) first = f;
      });
      return first;
    }
    form.querySelectorAll('input,textarea').forEach(function (f) {
      f.addEventListener('blur', function () { if (f.required && f.value) f.setAttribute('aria-invalid', f.checkValidity() ? 'false' : 'true'); });
      f.addEventListener('input', function () { if (f.getAttribute('aria-invalid') === 'true' && f.checkValidity()) f.setAttribute('aria-invalid', 'false'); });
    });
    // Normalise URLs typed without https://
    var url = form.querySelector('input[type="url"]');
    if (url) url.addEventListener('blur', function () {
      var v = url.value.trim();
      if (v && !/^https?:\/\//i.test(v)) url.value = 'https://' + v;
      if (url.value) url.setAttribute('aria-invalid', url.checkValidity() ? 'false' : 'true');
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      status.className = 'form-status'; status.textContent = '';
      var bad = validate();
      if (bad) { bad.focus(); status.className = 'form-status bad'; status.textContent = 'Please fill in the highlighted fields.'; return; }
      var data = new FormData(form);
      if (data.get('botcheck')) return;
      submit.disabled = true; var label = submit.textContent; submit.textContent = 'Sending…';
      function viaWeb3Forms() {
        return fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.success === 'false' || j.success === false) throw new Error(j.message || 'Request failed'); }); });
      }
      // Free scan form: send to the SiteComply scanner; fall back to email delivery if it's unreachable.
      var api = form.getAttribute('data-scan-api');
      var send = !api ? viaWeb3Forms() : fetch(api, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
          name: data.get('Name'), org: data.get('Organization'), email: data.get('email'), url: data.get('Website'),
          org_type: data.get('org_type'), botcheck: data.get('botcheck'), turnstile: data.get('cf-turnstile-response') }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.ok && j.ok) return;
          if (r.status === 400 || r.status === 429) { var e = new Error(j.error || 'Please check the form.'); e.user = true; throw e; }
          return viaWeb3Forms();
        }); }, function () { return viaWeb3Forms(); });
      send
        .then(function () {
          form.reset();
          status.className = 'form-status ok';
          status.textContent = form.getAttribute('data-success') || 'Thanks! We received your request and will be in touch within one business day.';
          status.focus();
        })
        .catch(function (err) {
          status.className = 'form-status bad';
          if (window.turnstile) try { window.turnstile.reset(); } catch (x) {}
          if (err && err.user) { status.textContent = err.message; status.focus(); return; }
          var lines = [];
          data.forEach(function (v, k) { if (['access_key','subject','from_name','botcheck','cf-turnstile-response'].indexOf(k) === -1 && v) lines.push(k + ': ' + v); });
          var href = 'mailto:matt@sitecomply.ca?subject=' + encodeURIComponent(data.get('subject') || 'SiteComply enquiry') + '&body=' + encodeURIComponent(lines.join('\n'));
          status.innerHTML = 'We couldn\u2019t send your request just now. <a href="' + href + '">Send it by email instead</a> and your details will be filled in for you.';
          status.focus();
        })
        .finally(function () { submit.disabled = false; submit.textContent = label; });
    });
  });

  // Interactive checklist with saved progress
  var list = document.querySelector('[data-checklist]');
  if (list) {
    var key = 'sc-checklist-v1', saved = {};
    try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) {}
    var boxes = list.querySelectorAll('input[type="checkbox"]');
    var out = document.querySelector('[data-progress-text]'), bar = document.querySelector('[data-progress-bar]');
    function update() {
      var n = 0; boxes.forEach(function (b) { if (b.checked) n++; });
      if (out) out.textContent = n + ' of ' + boxes.length + ' complete';
      if (bar) bar.style.width = (100 * n / boxes.length) + '%';
    }
    boxes.forEach(function (b) {
      b.checked = !!saved[b.id];
      b.addEventListener('change', function () {
        saved[b.id] = b.checked; try { localStorage.setItem(key, JSON.stringify(saved)); } catch (e) {} update();
      });
    });
    var reset = document.querySelector('[data-checklist-reset]');
    if (reset) reset.addEventListener('click', function () { boxes.forEach(function (b) { b.checked = false; }); saved = {}; try { localStorage.removeItem(key); } catch (e) {} update(); });
    var print = document.querySelector('[data-print]');
    if (print) print.addEventListener('click', function () { window.print(); });
    update();
  }

  var y = document.querySelectorAll('[data-year]'); y.forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();

// Prefill the scan form when arriving from the demo page (?url=...)
(function(){try{var u=new URLSearchParams(location.search).get("url");var f=document.getElementById("scan-url");if(u&&f){f.value=u;}}catch(e){}})();
