/* Web pública de la boda */
(function () {
  'use strict';
  const B = window.Boda;
  const { $, $$, esc } = B;
  const params = new URLSearchParams(location.search);
  const guestId = params.get('g') || '';
  let cfg = B.withDefaults({});
  let guest = null;
  const pageUrl = () => B.siteBaseUrl(cfg);

  async function init() {
    // Enlace personal (?g=) o, si no, la invitación que abrió antes en este celular
    const saved = remembered();
    const mem = saved && (!guestId || saved.id === guestId) ? saved : null;
    try {
      const res = await B.api('public', { g: guestId || (mem && mem.id) || '' });
      if (res && res.ok) { cfg = B.withDefaults(res.config); guest = res.guest || null; }
    } catch (e) {
      console.warn('No se pudo cargar la configuración', e);
    }
    render();
    startCountdown();
    setupRsvp();
    setupNav();
    // Todos ven la invitación completa. El saludo personal sale si vienen con su enlace o ya respondieron aquí.
    personalize();
    if (mem && guest && mem.phone) verifyRsvp(mem.phone);
    // Un enlace directo (por ejemplo #confirmar) baja a su sección cuando la página ya tiene su tamaño final
    const destino = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (destino) destino.scrollIntoView({ behavior: 'instant' });
    window.Puerta.listo(cfg, guest);
    $('#loading').classList.add('out');
  }

  // Saludo con su nombre o el de su familia y sus lugares
  function personalize() {
    if (!guest) return;
    // Debajo de la cuenta regresiva: "Con cariño, esta invitación es para — Familia Bustos Reyna"
    const label = B.groupLabel(guest);
    const n = (guest.members || []).length || Math.max(1, guest.invited || 1);
    $('#heroFor').hidden = false;
    setText('#forName', label);
    setText('#forText', n > 1 ? 'Hemos reservado ' + n + ' lugares para ustedes.' : 'Hemos reservado un lugar especialmente para ti.');
    // La cabaña de cada quien es privada: solo la ven los novios en el panel
  }


  function setText(sel, txt) { const el = $(sel); if (el) el.textContent = txt || ''; }
  function showIf(sel, cond) { const el = $(sel); if (el) el.hidden = !cond; }

  function render() {
    B.applyTheme(cfg);
    document.title = cfg.name1 + ' & ' + cfg.name2 + ' · Nuestra boda';
    B.applyNames(cfg, $('#heroNames'));
    setText('#brand', (cfg.name1 || ' ')[0] + '&' + (cfg.name2 || ' ')[0]);
    setText('#footNames', cfg.name1 + ' & ' + cfg.name2);
    const longDate = B.formatLongDate(cfg);
    setText('#heroDate', longDate);
    setText('#heroPlace', cfg.ceremonyAddress || cfg.address || cfg.venueName);
    setText('#footDate', longDate);
    // Hashtags del pie de página: uno o varios (separados por espacio, coma o renglón)
    const tags = String(cfg.hashtag || '').split(/[\s,;]+/).map((t) => t.replace(/^#+/, '').trim()).filter(Boolean);
    $('#hashtag').innerHTML = tags.map((t) => '<span>#' + esc(t) + '</span>').join('');
    if (cfg.contactPhone) {
      const wa = B.waPhone(cfg.contactPhone, cfg.countryCode);
      $('#contact').innerHTML = '¿Dudas? <a href="https://wa.me/' + wa + '?text=' + encodeURIComponent('¡Hola ' + cfg.name1 + '! Tengo una duda sobre la boda: ') + '" target="_blank" rel="noopener">Escríbele a ' + esc(cfg.name1) + ' por WhatsApp</a>';
    }
    if (cfg.heroImage) {
      $('.hero').classList.add('has-photo');
      $('#heroBg').style.backgroundImage = 'url("' + cfg.heroImage.replace(/"/g, '%22') + '")';
      // Punto de enfoque elegido en el panel (normalmente las caras) para que no se corten
      // Transparencia (0–100): un velo del color de fondo sobre la foto. Difuminado (0–100): desenfoque.
      const veil = Math.max(0, Math.min(100, parseInt(cfg.heroVeil, 10) || 0));
      const blur = Math.max(0, Math.min(100, parseInt(cfg.heroBlur, 10) || 0));
      $('#heroVeil').style.opacity = (veil / 100 * 0.92).toFixed(3);
      $('#heroBg').style.filter = blur ? 'blur(' + (blur / 100 * 14).toFixed(1) + 'px)' : '';
      $('#heroBg').classList.toggle('blurred', blur > 0);
      // Con la foto muy transparente, las letras vuelven a ser oscuras para que se lean
      $('.hero').classList.toggle('veiled', veil >= 55);
      const focus = /^\d{1,3}% \d{1,3}%$/.test(cfg.heroFocus || '') ? cfg.heroFocus : '50% 30%';
      const bgEl = $('#heroBg');
      bgEl.style.backgroundPosition = focus;
      bgEl.style.transformOrigin = focus;
      // Con el tamaño real de la foto, centramos las caras en la zona visible (arriba de las montañas)
      const probe = new Image();
      probe.onload = () => {
        const place = () => {
          const r = bgEl.getBoundingClientRect();
          const pos = B.focusPosition(focus, probe.naturalWidth, probe.naturalHeight, r.width, r.height, 0.5, 0.36);
          bgEl.style.backgroundPosition = pos;
          bgEl.style.transformOrigin = pos;
        };
        place();
        window.addEventListener('resize', place, { passive: true });
      };
      probe.src = cfg.heroImage;
    }


    const places = B.places(cfg);
    setText('#message', cfg.message);
    setText('#dWhen', longDate);

    $('#placeCards').innerHTML = places.map((p) => '<article class="card"><div class="ico">' + B.iconHtml(cfg, p.ico) + '</div><h3>' + esc(p.title) + '</h3>' +
      (p.time ? '<p class="time">' + esc(p.time) + '</p>' : '') + '<p>' + esc(p.name || '') + '</p><p class="muted">' + esc(p.address || '') + '</p>' +
      '<a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="' + esc(B.mapsLink(p)) + '">' + B.svgIcon('pin') + ' ' + esc(cfg.lblDirBtn || 'Cómo llegar') + '</a></article>').join('');
    // Código de vestimenta con fotos de ejemplo (clic = verla en grande)
    const dress = B.parseItems(cfg.dressExamples);
    setText('#dDress', cfg.dressCode);
    showIf('#cardDress', cfg.dressCode || dress.length);
    $('#dressExamples').innerHTML = dress.map((d, i) => '<figure class="ex">' +
      (d.image ? '<button type="button" class="ex-img" data-ex="' + i + '"><img loading="lazy" src="' + esc(d.image) + '" alt="' + esc(d.title || 'Ejemplo') + '"></button>' : '') +
      (d.title ? '<figcaption><b>' + esc(d.title) + '</b>' + (d.text ? '<span>' + esc(d.text) + '</span>' : '') + '</figcaption>' : (d.text ? '<figcaption><span>' + esc(d.text) + '</span></figcaption>' : '')) + '</figure>').join('');
    const dressImgs = dress.filter((d) => d.image).map((d) => d.image);
    $$('[data-ex]', $('#dressExamples')).forEach((b) => { b.onclick = () => openLightbox(dressImgs, dressImgs.indexOf(dress[+b.dataset.ex].image)); });

    // Recomendaciones para ese día: foto, título, descripción y ubicación
    const recs = B.parseItems(cfg.recommendations).filter((r) => r.title || r.text || r.image);
    showIf('#recomendaciones', recs.length);
    const recCard = (r) => {
      const img = r.image ? '<img loading="lazy" src="' + esc(r.image) + '" alt="' + esc(r.title || '') + '">' : '';
      return '<article class="rec">' + (img ? (r.url ? '<a class="rec-img" target="_blank" rel="noopener" href="' + esc(r.url) + '">' + img + '</a>' : '<div class="rec-img">' + img + '</div>') : '') +
        '<div class="rec-body">' + (r.title ? '<h4>' + esc(r.title) + '</h4>' : '') + (r.text ? '<p class="pre">' + esc(r.text) + '</p>' : '') +
        (r.url ? '<a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="' + esc(r.url) + '">' + B.svgIcon('pin') + ' Ver ubicación</a>' : '') + '</div></article>';
    };
    $('#recs').innerHTML = recs.map(recCard).join('');
    // Opciones de hospedaje (mismo formato que las recomendaciones)
    const lrecs = B.parseItems(cfg.lodgingRecs).filter((r) => r.title || r.text || r.image);
    showIf('#lodgingRecsBox', lrecs.length);
    $('#lodgingRecs').innerHTML = lrecs.map(recCard).join('');

    // Preguntas frecuentes con buscador
    const faq = B.parseItems(cfg.faq).filter((f) => f.q && f.a);
    showIf('#faq', faq.length);
    $('#faqList').innerHTML = faq.map((f) => '<details class="faq-item"><summary>' + esc(f.q) + '</summary><p class="pre">' + esc(f.a) + '</p></details>').join('');
    $('#faqSearch').oninput = () => {
      const q = B.norm($('#faqSearch').value);
      let shown = 0;
      $$('.faq-item').forEach((d) => { const ok = !q || B.norm(d.textContent).includes(q); d.hidden = !ok; if (ok) shown++; if (q && ok) d.open = true; });
      $('#faqEmpty').hidden = shown > 0;
    };
    setText('#dLodging', cfg.lodging); showIf('#dLodging', cfg.lodging); showIf('#cardLodging', cfg.lodging || cfg.lodgingUrl);
    if (cfg.lodgingUrl) { $('#lodgingLink').href = cfg.lodgingUrl; $('#lodgingLink').innerHTML = B.svgIcon('pin') + ' ' + esc(cfg.lblLodgingBtn || 'Ver ubicación'); }
    showIf('#lodgingLink', cfg.lodgingUrl);
    setText('#dInstr', cfg.instructions); showIf('#cardInstr', cfg.instructions);
    // Mesa de regalos: foto y nombre de la tienda llevan directo a la mesa (el enlace no se muestra como texto)
    const gi = B.giftsInfo(cfg);
    setText('#dGifts', gi.text);
    showIf('#dGifts', gi.text);
    showIf('#cardGifts', gi.url || gi.text || gi.image);
    if (gi.url) {
      $('#giftLink').href = gi.url; $('#giftLink').hidden = false;
      $('#giftLink').innerHTML = '🎁 Ver nuestra mesa en <b>' + esc(gi.store) + '</b>';
      $('#giftPhoto').href = gi.url;
    }
    if (gi.image) { $('#giftImg').src = gi.image; $('#giftPhoto').hidden = false; if (!gi.url) $('#giftPhoto').removeAttribute('href'); }

    // Programa
    const lines = String(cfg.itinerary || '').split('\n').map((l) => l.trim()).filter(Boolean);
    showIf('#itineraryBox', lines.length);
    $('#itinerary').innerHTML = lines.map((l) => {
      const [t, ...rest] = l.split('|');
      const what = rest.join('|').trim();
      return what
        ? '<div class="tl-item reveal"><div class="tl-time">' + esc(t.trim()) + '</div><div class="tl-what">' + esc(what) + '</div></div>'
        : '<div class="tl-item reveal"><div class="tl-time"></div><div class="tl-what">' + esc(t.trim()) + '</div></div>';
    }).join('');

    // Sin fecha todavía: se ocultan la cuenta regresiva, el calendario y "Cuándo"
    const hasDate = !!B.eventDates(cfg).start;
    showIf('#countdown', hasDate); showIf('#cardWhen', hasDate);
    // Sin lugares todavía: se oculta "Cómo llegar"
    showIf('#ubicacion', places.length);

    // Calendario
    const url = pageUrl();
    if (hasDate) {
    $('#calGoogle').href = B.googleCalUrl(cfg, url);
    $('#calOutlook').href = B.outlookUrl(cfg, url, false);
    $('#calOffice').href = B.outlookUrl(cfg, url, true);
    $('#calApple').href = B.icsDataUrl(cfg, url);
    $('#calApple').download = 'Boda-' + cfg.name1 + '-y-' + cfg.name2 + '.ics';
    }

    // Mapa
    $('#places').innerHTML = places.map((p, i) => '<div class="place">' +
      '<h3><span class="p-ico">' + B.iconHtml(cfg, p.ico) + '</span> ' + esc(p.title) + (p.time ? ' · ' + esc(p.time) : '') + '</h3>' +
      '<p class="muted">' + esc([p.name, p.address].filter(Boolean).join(' · ')) + '</p>' +
      '<div class="map-wrap"><iframe title="Mapa: ' + esc(p.title) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="' + esc(B.mapEmbed(p)) + '"></iframe></div>' +
      '<div class="map-buttons"><a class="btn btn-primary" target="_blank" rel="noopener" href="' + esc(B.mapsLink(p)) + '">' + esc(cfg.lblMapsBtn || 'Abrir en Google Maps') + '</a>' +
      '<a class="btn btn-ghost" target="_blank" rel="noopener" href="' + esc(B.wazeLink(p)) + '">Waze</a>' +
      '<a class="btn btn-ghost" target="_blank" rel="noopener" href="' + esc(B.appleMapsLink(p)) + '">Apple Maps</a></div>' +
      (i < places.length - 1 ? '<p class="between">' + esc(cfg.lblBetween || 'De la iglesia a la fiesta:') + ' ' + esc(places[i + 1].time ? 'te esperamos a las ' + places[i + 1].time : '') + '</p>' : '') +
      '</div>').join('');

    // Música y video de la boda
    const pl = cfg.playlistUrl && B.ytEmbed(cfg.playlistUrl);
    showIf('#musica', pl);
    if (pl) {
      $('#playlistFrame').src = pl;
      $('#ytMusic').href = B.ytMusicLink(cfg.playlistUrl);
    }
    const vid = cfg.videoUrl && B.ytEmbed(cfg.videoUrl);
    showIf('#video', vid);
    if (vid) $('#videoFrame').src = vid;

    // Nuestra historia + fotos
    const storyParas = String(cfg.story || '').split(/\n/).map((x) => x.trim()).filter(Boolean);
    const photos = String(cfg.gallery || '').split('\n').map((x) => x.trim()).filter(Boolean);
    showIf('#historia', storyParas.length || photos.length);
    showIf('#navHistoria', storyParas.length || photos.length);
    setText('#storyTitle', cfg.storyTitle || 'Nuestra historia');
    $('#story').innerHTML = storyParas.map((p) => '<p>' + esc(p) + '</p>').join('');
    $('#gallery').innerHTML = photos.map((u, i) => '<button type="button" data-i="' + i + '" aria-label="Ver foto ' + (i + 1) + '"><img loading="lazy" alt="" src="' + esc(u) + '"></button>').join('');
    setupLightbox(photos);

    // Videos preboda (uno por línea)
    const pre = String(cfg.preweddingVideos || '').split('\n').map((u) => B.ytEmbed(u.trim())).filter(Boolean);
    showIf('#preboda', pre.length);
    $('#preVideos').innerHTML = pre.map((src, i) => '<div class="video-wrap"><iframe title="Video preboda ' + (i + 1) + '" loading="lazy" src="' + esc(src) + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>').join('');

    if (cfg.rsvpDeadline) {
      const d = new Date(cfg.rsvpDeadline + 'T12:00');
      if (!isNaN(d)) setText('#deadline', 'Por favor confirma antes del ' + d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) + '.');
    }

    // Títulos personalizados e íconos
    $$('[data-lbl]').forEach((el) => { const v = cfg[el.dataset.lbl]; if (v) el.textContent = v; });
    $$('[data-ico]').forEach((el) => { el.innerHTML = B.iconHtml(cfg, el.dataset.ico); });
    // Orden de las secciones elegido en el panel
    const mainEl = $('main');
    B.sectionOrder(cfg.sectionOrder).forEach((id) => { const el = document.getElementById(id); if (el && el.parentNode === mainEl) mainEl.appendChild(el); });
    // Secciones que los novios decidieron ocultar
    String(cfg.hiddenSections || '').split(',').map((x) => x.trim()).filter(Boolean).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.hidden = true;
      if (id === 'historia') showIf('#navHistoria', false);
    });
    addDividers();
    renderBookmarks();
    setupReveal();
  }

  /* -------- Fotos en grande (galería, vestimenta…) -------- */
  let lbList = [], lbIdx = 0, lbReady = false;
  function lbShow(i) { if (!lbList.length) return; lbIdx = (i + lbList.length) % lbList.length; $('#lbImg').src = lbList[lbIdx]; $('#lightbox').hidden = false; }
  function openLightbox(list, i) { initLightbox(); lbList = list; lbShow(Math.max(0, i)); }
  function setupLightbox(photos) {
    $$('#gallery button').forEach((b) => { b.onclick = () => openLightbox(photos, +b.dataset.i); });
    initLightbox();
  }
  function initLightbox() {
    if (lbReady) return;
    lbReady = true;
    const lb = $('#lightbox');
    $('#lbClose').onclick = () => { lb.hidden = true; };
    $('#lbPrev').onclick = (e) => { e.stopPropagation(); lbShow(lbIdx - 1); };
    $('#lbNext').onclick = (e) => { e.stopPropagation(); lbShow(lbIdx + 1); };
    lb.onclick = (e) => { if (e.target === lb) lb.hidden = true; };
    document.addEventListener('keydown', (e) => {
      if (lb.hidden) return;
      if (e.key === 'Escape') lb.hidden = true;
      if (e.key === 'ArrowLeft') lbShow(lbIdx - 1);
      if (e.key === 'ArrowRight') lbShow(lbIdx + 1);
    });
    let x0 = null;
    lb.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) lbShow(lbIdx + (dx < 0 ? 1 : -1)); x0 = null; });
  }

  /* -------- Separadores en acuarela entre secciones -------- */
  const SEPARADORES = [['sep-1', 340], ['sep-2', 300], ['sep-3', 268]];

  function addDividers() {
    let n = 0;
    $$('main > section').forEach((sec) => {
      if (sec.id === 'bienvenida' || sec.querySelector(':scope > .divider')) return;
      const [nombre, alto] = SEPARADORES[n++ % SEPARADORES.length];
      sec.insertAdjacentHTML('afterbegin', '<div class="divider ' + nombre + '" aria-hidden="true"><img src="img/' + nombre + '.webp" width="1280" height="' + alto + '" loading="lazy" alt=""></div>');
    });
  }

  /* -------- Marcadores al final -------- */
  function renderBookmarks() {
    const items = [['inicio', 'Inicio', 'icoInicio']].concat($$('main > section[data-icon]').filter((s) => !s.hidden).map((s) => {
      const h2 = $('h2', s);
      return [s.id, (h2 && s.dataset.mark !== h2.textContent && h2.dataset.lbl && cfg[h2.dataset.lbl] !== B.DEFAULT_CONFIG[h2.dataset.lbl]) ? h2.textContent : s.dataset.mark, s.dataset.icon];
    }));
    $('#bookmarks').innerHTML = items.map(([id, label, ic]) => '<a class="bm' + (id === 'confirmar' ? ' cta' : '') + '" href="#' + id + '"><i>' + B.iconHtml(cfg, ic) + '</i>' + esc(label) + '</a>').join('');
  }

  /* -------- Cuenta regresiva -------- */
  function startCountdown() {
    const { start, end } = B.eventDates(cfg);
    if (!start) return;
    const pad = (n) => String(n).padStart(2, '0');
    function tick() {
      const now = Date.now();
      let diff = start.getTime() - now;
      if (diff <= 0) {
        $('#countdown').hidden = true;
        const m = $('#cdMsg'); m.hidden = false;
        m.textContent = now < end.getTime() ? '¡Hoy es el gran día! 💍' : '¡Gracias por celebrar con nosotros! 💛';
        return;
      }
      const d = Math.floor(diff / 864e5); diff -= d * 864e5;
      const h = Math.floor(diff / 36e5); diff -= h * 36e5;
      const m = Math.floor(diff / 6e4); diff -= m * 6e4;
      const s = Math.floor(diff / 1e3);
      $('#cdD').textContent = d; $('#cdH').textContent = pad(h); $('#cdM').textContent = pad(m); $('#cdS').textContent = pad(s);
      setTimeout(tick, 1000 - (Date.now() % 1000));
    }
    tick();
  }

  /* -------- Confirmación: 1) ¿asisten?  2) celular  3) detalles  4) gracias -------- */
  const ME_KEY = 'boda_mi_respuesta';
  const remembered = () => { try { return JSON.parse(localStorage.getItem(ME_KEY)) || null; } catch (e) { return null; } };
  const remember = (id, phone) => { try { localStorage.setItem(ME_KEY, JSON.stringify({ id, phone })); } catch (e) { /* nada */ } };
  let phoneOk = '';            // celular ya verificado (10 dígitos)
  let choice = 'si';           // 'si' = Confirmar asistencia · 'no' = No podremos asistir
  let groupMembers = [];       // integrantes de la invitación

  function rsvpStep(n) {
    $('#stepChoice').hidden = n !== 1;
    $('#stepPhone').hidden = n !== 2;
    $('#stepAnswer').hidden = n !== 3;
    $('#rsvpForm').hidden = n === 4;
    $('#rsvpDone').hidden = n !== 4;
  }

  function choose(c) {
    choice = c;
    if (phoneOk && guest) { showAnswerStep(); return; }
    $('#phoneError').hidden = true;
    rsvpStep(2);
    setTimeout(() => $('#fPhone').focus(), 50);
  }

  // Paso 3: si confirman, casillas de la familia + restricciones + canción + mensaje; si no, solo mensaje
  function showAnswerStep() {
    groupMembers = guest.members && guest.members.length ? guest.members.slice() : [guest.name];
    const yes = choice === 'si';
    const marked = guest.status === 'si' ? String(guest.attendees || '').split(',').filter(Boolean).map(Number) : null;
    const n = groupMembers.length;
    $('#who').innerHTML = '<span>' + (yes ? '🥂' : '💌') + ' Invitación de <b>' + esc(B.groupLabel(guest)) + '</b>' + (n > 1 ? ' · ' + n + ' lugares' : '') +
      '</span><button type="button" id="otherChoice">' + (yes ? 'Mejor no podremos ir' : 'Mejor sí iremos') + '</button>';
    $('#membersBox').hidden = !yes || n < 2;
    $('#checksLegend').textContent = '¿Quiénes de tu familia asistirán?';
    $('#memberChecks').innerHTML = groupMembers.map((m, i) => {
      const on = marked ? marked.includes(i) : true;
      const name = B.isPlaceholderName(m) ? '<input data-slot="' + i + '" placeholder="Nombre de tu acompañante" value="">' : esc(m);
      return '<label class="mcheck' + (on ? ' on' : '') + '"><input type="checkbox" data-i="' + i + '"' + (on ? ' checked' : '') + '><span class="nm">' + name + '</span></label>';
    }).join('');
    $('#yesFields').hidden = !yes;
    const diets = String(guest.diet || '').split(',').map((x) => x.trim()).filter(Boolean);
    const known = $$('#dietChips input').map((i) => i.value);
    $$('#dietChips input').forEach((i) => { i.checked = diets.includes(i.value); });
    $('#fDietOther').value = diets.filter((d) => !known.includes(d)).join(', ');
    $('#fSong').value = guest.song || '';
    $('#fComments').value = guest.comments || '';
    $('#rsvpBtn').textContent = yes ? 'Enviar confirmación' : 'Enviar respuesta';
    $('#otherChoice').onclick = () => { choice = yes ? 'no' : 'si'; showAnswerStep(); };
    rsvpStep(3);
  }

  async function continuePhone() {
    const err = (t) => { const el = $('#phoneError'); el.textContent = t; el.hidden = false; };
    const p1 = B.normPhone($('#fPhone').value), p2 = B.normPhone($('#fPhone2').value);
    $('#fPhone').closest('.field').classList.toggle('error', !p1);
    $('#fPhone2').closest('.field').classList.toggle('error', !p2 || p1 !== p2);
    if (!p1) return err('Escribe tu número de celular a 10 dígitos.');
    if (p1 !== p2) return err('Los dos números no coinciden. Revísalos, por favor.');
    const askName = !$('#nameField').hidden;
    const name = $('#fName').value.trim();
    if (askName && !name) { $('#fName').closest('.field').classList.add('error'); return err('Escribe tu nombre completo.'); }
    const btn = $('#btnContinue');
    btn.disabled = true; btn.textContent = 'Buscando tu invitación…';
    try {
      const r = await B.api('lookup', { g: guestId, phone: p1, name: askName ? name : '' });
      if (r && r.ok && r.guest) {
        guest = r.guest; phoneOk = p1;
        remember(guest.id, p1);
        personalize();
        showAnswerStep();
        return;
      }
      if (!askName) { $('#nameField').hidden = false; $('#fName').focus(); return; }
      err('No encontramos tu invitación con ese nombre. Escríbelo como viene en tu invitación, o pídeles a los novios tu enlace personal.');
    } catch (e) {
      err('No pudimos conectarnos. Revisa tu internet e inténtalo de nuevo.');
    } finally {
      btn.disabled = false; btn.textContent = 'Continuar';
    }
  }

  // Ya respondió desde este celular: le mostramos su respuesta (con opción de cambiarla)
  function verifyRsvp(phone) {
    phoneOk = phone;
    $('#fPhone').value = phone; $('#fPhone2').value = phone;
    if (guest.status === 'si' || guest.status === 'no') showDone(false); else rsvpStep(1);
  }

  function setupRsvp() {
    const form = $('#rsvpForm');
    rsvpStep(1);
    $('#cYes').onclick = () => choose('si');
    $('#cNo').onclick = () => choose('no');
    $('#btnContinue').onclick = continuePhone;
    $('#phoneBack').onclick = () => rsvpStep(1);
    $('#answerBack').onclick = () => rsvpStep(1);
    ['#fPhone', '#fPhone2', '#fName'].forEach((s) => $(s).addEventListener('input', () => { $(s).closest('.field').classList.remove('error'); $('#phoneError').hidden = true; }));
    ['#fPhone2', '#fName'].forEach((s) => $(s).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); continuePhone(); } }));
    $('#memberChecks').addEventListener('change', () => $$('#memberChecks .mcheck').forEach((l) => l.classList.toggle('on', l.querySelector('input[type=checkbox]').checked)));
    // Cualquier botón "Confirmar asistencia" de la página (portada, marcadores) lleva aquí
    $$('a[href="#confirmar"]').forEach((a) => a.addEventListener('click', () => { if (!$('#rsvpDone').hidden) return; rsvpStep(phoneOk && guest ? ($('#stepAnswer').hidden ? 1 : 3) : 1); }));

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!phoneOk || !guest) { rsvpStep(2); return; }
      const yes = choice === 'si';
      let attendees = [];
      if (yes) {
        attendees = groupMembers.length < 2 ? [0] : $$('#memberChecks input[type=checkbox]').filter((b) => b.checked).map((b) => +b.dataset.i);
        if (!attendees.length) { B.toast('Marca quién asistirá, o elige “No podremos asistir”', 'warn'); return; }
      }
      const memberNames = groupMembers.map((m, i) => { const inp = $('input[data-slot="' + i + '"]', $('#memberChecks')); return inp ? inp.value.trim() : ''; });
      const diet = yes ? $$('#dietChips input:checked').map((i) => i.value).concat($('#fDietOther').value.trim() ? [$('#fDietOther').value.trim()] : []).join(', ') : '';
      const btn = $('#rsvpBtn');
      btn.disabled = true; btn.textContent = 'Enviando…';
      try {
        const res = await B.api('rsvp', {
          g: guest.id, phone: phoneOk, name: groupMembers[0], attendees, memberNames,
          diet, song: yes ? $('#fSong').value.trim() : '', comments: $('#fComments').value.trim()
        });
        if (!res || !res.ok) throw new Error((res && res.error) || 'Error');
        if (res.guest) guest = res.guest;
        remember(guest.id, phoneOk);
        showDone(true);
      } catch (e) {
        B.toast(e.message && e.message !== 'Error' && !/fetch/i.test(e.message) ? esc(e.message) : 'No pudimos enviar tu respuesta. Revisa tu conexión e inténtalo de nuevo.', 'error', 5000);
      } finally {
        btn.disabled = false; btn.textContent = yes ? 'Enviar confirmación' : 'Enviar respuesta';
      }
    });

    $('#rsvpEdit').onclick = () => { rsvpStep(1); $('#confirmar').scrollIntoView({ behavior: 'smooth' }); };
  }

  // Gracias: resumen de quiénes van, o el mensaje para quienes no podrán asistir
  function showDone(scroll) {
    rsvpStep(4);
    const g = guest || {};
    const ms = g.members || groupMembers;
    const idx = g.status === 'si' ? String(g.attendees || '').split(',').filter(Boolean).map(Number) : [];
    const first = String(B.groupLabel(g) || ms[0] || '');
    $('#rsvpSub').textContent = 'Ya recibimos tu respuesta. Si algo cambió, puedes actualizarla aquí.';
    if (idx.length) {
      $('#doneIcon').textContent = '🥂';
      $('#doneTitle').textContent = '¡Gracias por confirmar!';
      const names = idx.map((i) => ms[i]).filter(Boolean);
      $('#doneText').innerHTML = '<b>' + esc(first) + '</b>: ' + (idx.length > 1 ? 'asistirán ' + idx.length + ' personas' : 'asistirá 1 persona') +
        (ms.length > 1 ? ' (' + esc(names.join(', ')) + ')' : '') + '. ¡Nos vemos ahí!';
    } else {
      $('#doneIcon').textContent = '💌';
      $('#doneTitle').textContent = 'Gracias por avisarnos';
      $('#doneText').textContent = cfg.declineMessage || 'Te vamos a extrañar. Si cambian tus planes, puedes actualizar tu respuesta aquí mismo.';
    }
    if (scroll) $('#rsvpDone').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* -------- Navegación y animaciones -------- */
  function setupNav() {
    const nav = $('#topnav'), top = $('#toTop');
    const layers = $$('.landscape .layer');
    const speeds = [0.08, 0.16, 0.26, 0.34];
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let ticking = false;
    const onScroll = () => {
      const y = window.scrollY;
      nav.classList.toggle('show', y > window.innerHeight * 0.6);
      top.classList.toggle('show', y > window.innerHeight * 1.2);
      if (!reduce && !ticking && y < window.innerHeight * 1.2) {
        ticking = true;
        requestAnimationFrame(() => {
          // Efecto de profundidad: las capas de montañas se mueven a distinta velocidad
          layers.forEach((l, i) => { l.style.translate = '0 ' + (y * speeds[i]).toFixed(1) + 'px'; });
          ticking = false;
        });
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  function setupReveal() {
    $$('.card, .section h2, .lead, .map-wrap, .video-wrap, .cal-buttons, .story, .gallery button, .bm').forEach((el) => el.classList.add('reveal'));
    const all = $$('.reveal, .divider');
    if (!('IntersectionObserver' in window)) { all.forEach((el) => el.classList.add('in')); return; }
    const io = new IntersectionObserver((ents) => ents.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
    all.forEach((el) => io.observe(el));
  }

  init();
})();
