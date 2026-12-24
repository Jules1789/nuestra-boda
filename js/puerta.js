/* Entrada de la invitación: la cabaña en acuarela y su puerta.
   Los datos llegan de site.js con Puerta.listo(cfg, guest); aquí no hay nada personal. */
(function () {
  'use strict';
  const root = document.documentElement;
  const el = document.getElementById('puerta');
  const nada = { listo() {}, activa: false };
  if (!el) { window.Puerta = nada; return; }
  if (!root.classList.contains('con-puerta')) { el.remove(); window.Puerta = nada; return; }

  const $ = (s) => el.querySelector(s);
  const escena = $('.escena'), boton = $('.tocar'), etiqueta = $('.tocar span'), foto = $('.foto');
  const casa = $('.casa img'), cerca = $('.cerca'), izq = $('.izq'), der = $('.der');
  // Recuadro de cada dibujo, en sus propias unidades: x, y, ancho, alto
  const VERTICAL = [-30, -160, 1140, 2220], HORIZONTAL = [-690, 170, 2460, 1390];
  const ancha = matchMedia('(min-aspect-ratio: 7/10)');
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const detras = [...document.body.children].filter((n) => n !== el && !/^(SCRIPT|STYLE)$/.test(n.tagName));
  let u = 1, cfg = null, abierta = false, medidaFoto = null;
  detras.forEach((n) => { n.inert = true; });

  function acomodar() {
    if (abierta) return;
    const [bx, by, w, h] = ancha.matches ? HORIZONTAL : VERTICAL;
    const vw = el.clientWidth, vh = el.clientHeight;
    u = Math.max(vw / w, vh / h);
    // La puerta siempre al centro; lo que sobra de alto se recorta más de abajo que del cielo
    const x = Math.min(0, Math.max(vw - w * u, vw / 2 - (540 - bx) * u));
    const y = (vh - h * u) * (ancha.matches ? .75 : .2);
    const v = { u, x: x + 'px', y: y + 'px', w, h, bx, by };
    Object.keys(v).forEach((k) => escena.style.setProperty('--' + k, v[k]));
  }

  function encuadrar() {
    if (!medidaFoto || !cfg) return;
    const B = window.Boda, f = /^\d{1,3}% \d{1,3}%$/.test(cfg.heroFocus || '') ? cfg.heroFocus : '50% 30%';
    foto.style.backgroundPosition = B.focusPosition(f, medidaFoto[0], medidaFoto[1], 164, 294, 0.5, 0.36);
  }

  function activar() {
    if (boton.disabled === false) return;
    boton.disabled = false;
    etiqueta.textContent = 'Toca la puerta';
    el.classList.add('activa');
  }

  function salir() {
    detras.forEach((n) => { n.inert = false; });
    root.classList.remove('con-puerta');
    el.remove();
    window.removeEventListener('resize', acomodar);
    const inicio = document.getElementById('inicio');
    if (inicio) { inicio.tabIndex = -1; inicio.style.outline = 'none'; inicio.focus({ preventScroll: true }); }
  }

  function abrir() {
    if (abierta || boton.disabled) return;
    abierta = true;
    try { sessionStorage.setItem('boda_puerta', '1'); } catch (e) { /* navegación privada */ }
    el.classList.add('abriendo');
    if (quieto.matches || !el.animate) {
      if (!el.animate) { salir(); return; }
      el.animate({ opacity: [1, 0] }, { duration: 350, fill: 'forwards' }).onfinish = salir;
      return;
    }
    const vw = el.clientWidth, vh = el.clientHeight, r = $('.vano').getBoundingClientRect();
    const z = Math.max(vw / (150 * u), vh / (268 * u));
    const dx = vw / 2 - (r.left + r.width / 2), dy = vh / 2 - (r.top + r.height * .54);
    const giro = { duration: 1250, easing: 'cubic-bezier(.45, .05, .25, 1)', fill: 'forwards' };
    izq.animate({ transform: ['rotateY(0)', 'rotateY(98deg)'] }, giro);
    der.animate({ transform: ['rotateY(0)', 'rotateY(-98deg)'] }, giro);
    // Acercamiento parejo a la vista: la escala crece de forma exponencial
    const pasos = 24, cuadros = [];
    for (let i = 0; i <= pasos; i++) {
      const p = i / pasos, e = p * p * (3 - 2 * p), k = Math.exp(Math.log(z) * e), q = z > 1 ? (k - 1) / (z - 1) : e;
      const m = Math.min(1, q * 3);
      cuadros.push({ transform: 'translate(' + (dx * m).toFixed(1) + 'px,' + (dy * m).toFixed(1) + 'px) scale(' + k.toFixed(4) + ')' });
    }
    escena.animate(cuadros, { duration: 2100, delay: 350, easing: 'linear', fill: 'forwards' });
    cerca.animate({ opacity: [0, 1] }, { duration: 450, delay: 800, fill: 'forwards' });
    el.animate({ opacity: [1, 0] }, { duration: 500, delay: 2150, easing: 'ease-in', fill: 'forwards' }).onfinish = salir;
    setTimeout(() => { if (el.isConnected) salir(); }, 4000); // por si el celular pausa la animación
  }

  function pintada() { acomodar(); el.classList.add('lista'); }
  window.addEventListener('resize', acomodar);
  casa.addEventListener('load', pintada);
  casa.addEventListener('error', salir);
  if (casa.complete) { if (casa.naturalWidth) pintada(); else salir(); }
  acomodar();
  boton.addEventListener('click', abrir);
  setTimeout(activar, 12000); // si los datos tardan demasiado, de todos modos se puede entrar

  window.Puerta = {
    activa: true,
    listo(c, guest) {
      if (abierta || !el.isConnected) return;
      const B = window.Boda; cfg = c;
      B.applyNames(c, $('.names'));
      $('.fecha').textContent = B.formatLongDate(c) || '';
      if (guest) $('.para').textContent = 'Con cariño, para ' + B.groupLabel(guest);
      $('.letrero').classList.remove('espera');
      if (!c.heroImage) { activar(); return; }
      const im = new Image(), tope = setTimeout(activar, 4000);
      im.onload = () => {
        medidaFoto = [im.naturalWidth, im.naturalHeight];
        foto.style.backgroundImage = 'url("' + c.heroImage.replace(/"/g, '%22') + '")';
        encuadrar(); clearTimeout(tope); activar();
      };
      im.onerror = () => { clearTimeout(tope); activar(); };
      im.src = c.heroImage;
    }
  };
})();
