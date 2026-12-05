(function () {
  'use strict';

  /* Header: senka posle skrola + mobilni meni */
  var header = document.querySelector('.site-header');
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('meni');

  function onScroll() { header.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  function closeNav() {
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  }
  toggle.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) closeNav(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeNav(); });

  /* Logo: uvek vraća na početak strane */
  document.querySelectorAll('a.logo[href="#top"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      closeNav();
      window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    });
  });

  /* Google recenzije: učitavanje uživo preko Places API (New) + pokretna traka */
  var marquee = document.getElementById('google-reviews');
  var track = marquee && marquee.querySelector('.marquee-track');

  function plural(n) {
    var d = n % 10, h = n % 100;
    if (d === 1 && h !== 11) return n + ' recenzija';
    if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return n + ' recenzije';
    return n + ' recenzija';
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function reviewCard(r) {
    var card = el('blockquote', 'quote');
    var stars = el('p', 'quote-stars');
    var n = Math.round(r.rating || 0);
    stars.textContent = '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
    stars.setAttribute('aria-label', 'Ocena ' + n + ' od 5');
    card.appendChild(stars);
    var txt = (r.originalText && r.originalText.text) || (r.text && r.text.text) || '';
    card.appendChild(el('p', 'quote-text', txt));
    var foot = el('footer');
    var a = r.authorAttribution || {};
    var who = a.uri ? el('a', 'quote-author', a.displayName) : el('span', 'quote-author', a.displayName || 'Google korisnik');
    if (a.uri) { who.href = a.uri; who.target = '_blank'; who.rel = 'noopener nofollow'; }
    foot.appendChild(who);
    if (r.relativePublishTimeDescription) foot.appendChild(el('span', 'quote-date', r.relativePublishTimeDescription));
    if (r.googleMapsUri) {
      var src = el('a', 'quote-src', 'Pogledajte na Google-u');
      src.href = r.googleMapsUri; src.target = '_blank'; src.rel = 'noopener';
      foot.appendChild(src);
    }
    card.appendChild(foot);
    return card;
  }

  function startMarquee() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    Array.prototype.slice.call(track.children).forEach(function (card) {
      var c = card.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      c.querySelectorAll('a').forEach(function (l) { l.tabIndex = -1; });
      track.appendChild(c);
    });
    track.style.setProperty('--marquee-dur', (track.children.length * 5) + 's');
  }

  function renderPlace(place) {
    if (!place) return;
    if (place.rating) document.querySelector('[data-g="rating"]').textContent = String(place.rating.toFixed(1)).replace('.', ',');
    if (place.userRatingCount) document.querySelector('[data-g="count"]').textContent = plural(place.userRatingCount);
    if (place.googleMapsUri) document.querySelector('[data-g="link"]').href = place.googleMapsUri;
    var reviews = (place.reviews || []).filter(function (r) {
      return (r.originalText && r.originalText.text) || (r.text && r.text.text);
    });
    if (!reviews.length) return;
    reviews.forEach(function (r) { track.appendChild(reviewCard(r)); });
    marquee.hidden = false;
    var attrib = document.querySelector('.reviews-attrib');
    if (attrib) attrib.hidden = false;
    startMarquee();
  }

  function loadGoogleReviews() {
    var key = marquee.getAttribute('data-google-key');
    if (!key) return; /* bez ključa: ostaje samo ocena i link ka Google-u */
    var fields = 'id,rating,userRatingCount,googleMapsUri,reviews';
    var placeId = marquee.getAttribute('data-place-id');
    var req = placeId
      ? fetch('https://places.googleapis.com/v1/places/' + encodeURIComponent(placeId) + '?languageCode=sr', {
          headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': fields }
        }).then(function (r) { return r.json(); })
      : fetch('https://places.googleapis.com/v1/places:searchText', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': fields.split(',').map(function (f) { return 'places.' + f; }).join(',') },
          body: JSON.stringify({ textQuery: marquee.getAttribute('data-place-query'), languageCode: 'sr', regionCode: 'RS', pageSize: 1 })
        }).then(function (r) { return r.json(); }).then(function (d) { return d.places && d.places[0]; });
    req.then(renderPlace).catch(function (err) {
      if (window.console) console.warn('Google recenzije nisu učitane:', err);
    });
  }

  if (marquee && track) {
    window.SvetixReviews = { render: renderPlace }; /* za testiranje bez ključa */
    if ('IntersectionObserver' in window) {
      var rio = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { rio.disconnect(); loadGoogleReviews(); }
      }, { rootMargin: '600px 0px' });
      rio.observe(document.getElementById('recenzije'));
    } else {
      loadGoogleReviews();
    }
  }

  /* Animacije na skrol */
  var items = document.querySelectorAll('.reveal');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  }

  /* Galerija: lightbox */
  var box = document.getElementById('lightbox');
  var boxImg = document.getElementById('lb-img');
  var thumbs = Array.prototype.slice.call(document.querySelectorAll('.g-item'));
  var current = 0;

  function show(i) {
    current = (i + thumbs.length) % thumbs.length;
    var t = thumbs[current];
    boxImg.src = t.getAttribute('data-full');
    boxImg.alt = t.querySelector('img').alt;
  }
  thumbs.forEach(function (t, i) {
    t.setAttribute('aria-label', 'Uvećajte: ' + t.querySelector('img').alt);
    t.addEventListener('click', function () {
      show(i);
      if (typeof box.showModal === 'function') box.showModal();
      else window.open(t.getAttribute('data-full'), '_blank');
    });
  });
  box.addEventListener('click', function (e) {
    var act = e.target.getAttribute('data-lb');
    if (act === 'close' || e.target === box) box.close();
    else if (act === 'prev') show(current - 1);
    else if (act === 'next') show(current + 1);
  });
  box.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') show(current - 1);
    if (e.key === 'ArrowRight') show(current + 1);
  });
  var startX = null;
  box.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', function (e) {
    if (startX === null) return;
    var dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
    startX = null;
  });

  /* Forma: validacija */
  var form = document.getElementById('forma');
  var status = document.getElementById('status');
  var rules = {
    ime: function (v) { return v.trim().length >= 3 ? '' : 'Unesite ime i prezime.'; },
    tel: function (v) { return /^[+0-9 ()\/-]{6,20}$/.test(v.trim()) && v.replace(/\D/g, '').length >= 6 ? '' : 'Unesite ispravan broj telefona, npr. 062 255 222.'; },
    email: function (v) { return v.trim() === '' || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Proverite email adresu.'; },
    poruka: function (v) { return v.trim().length >= 10 ? '' : 'Napišite nam bar nekoliko reči o tome šta Vam treba.'; }
  };

  function check(id) {
    var el = document.getElementById(id);
    var msg = rules[id](el.value);
    var err = document.getElementById(id + '-err');
    err.textContent = msg;
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) el.setAttribute('aria-describedby', id + '-err'); else el.removeAttribute('aria-describedby');
    return !msg;
  }
  Object.keys(rules).forEach(function (id) {
    document.getElementById(id).addEventListener('blur', function () { check(id); });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var ok = Object.keys(rules).map(check).every(Boolean);
    if (!ok) {
      status.textContent = '';
      var first = form.querySelector('[aria-invalid="true"]');
      if (first) first.focus();
      return;
    }
    /* PLACEHOLDER: povezati formu sa servisom za slanje (npr. Netlify Forms ili Formspree).
       Do tada se otvara email program sa popunjenom porukom. */
    var d = new FormData(form);
    var body = 'Ime i prezime: ' + d.get('ime') + '\nTelefon: ' + d.get('telefon') + '\nEmail: ' + d.get('email') + '\n\n' + d.get('poruka');
    window.location.href = 'mailto:office@svetix.rs?subject=' + encodeURIComponent('Upit sa sajta') + '&body=' + encodeURIComponent(body);
    status.textContent = 'Otvorili smo Vaš email program sa popunjenom porukom. Pošaljite je, a mi se javljamo telefonom.';
  });
})();
