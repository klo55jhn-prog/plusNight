/* ------------------------------------------------------------------
   CUANDO LA APP ESTÉ EN LAS TIENDAS, PEGA AQUÍ LOS ENLACES.
   Los "Muy pronto" de la página cambian solos a "Descárgala".
------------------------------------------------------------------- */
const TIENDAS = {
  ios: '',      // por ejemplo: 'https://apps.apple.com/es/app/...'
  android: '',  // por ejemplo: 'https://play.google.com/store/apps/details?id=...'
};

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const ico = (n) => `<i class="i i-${n}" aria-hidden="true"></i>`;
const may = (s) => s[0].toUpperCase() + s.slice(1);

/* ---------- Tiendas ---------- */
const hay = Object.values(TIENDAS).some(Boolean);
$$('[data-tienda]').forEach((a) => {
  const url = TIENDAS[a.dataset.tienda];
  if (!url) return;
  a.href = url;
  a.querySelector('small').textContent = 'Descárgala en';
});
if (hay) {
  const donde = TIENDAS.ios && TIENDAS.android ? 'iPhone y Android' : TIENDAS.ios ? 'iPhone' : 'Android';
  $$('[data-estado]').forEach((e) => (e.textContent = 'Descárgala'));
  $('[data-tienda-texto]').textContent = `Descárgala para ${donde}`;
  $('[data-tienda-final]').textContent = `+Night ya está en ${donde}.`;
  $('[data-tienda-duda]').textContent = `Ya. Está disponible para ${donde}; tienes el enlace al final de esta página.`;
}

/* ---------- Contacto ----------
   Los mensajes se guardan en la tabla "contactos" de Supabase (ver contacto.sql).
   La clave es la pública de la app: con ella se puede enviar, pero no leer. */
const API = 'https://evqwwiuyqmlclgzqajnl.supabase.co/rest/v1/rpc/';
const CLAVE = 'sb_publishable_x9alme1e42KT_psO-viYDg_kdX_O7e8';
const pedir = async (funcion, datos) => {
  const r = await fetch(API + funcion, { method: 'POST', headers: { apikey: CLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(datos) });
  if (!r.ok) throw new Error(r.status);
  return r.json();
};
/* El apartado solo sale si Supabase está preparado para recibir mensajes */
pedir('contacto_listo', {}).then((si) => {
  if (si !== true) return;
  $$('[data-contacto]').forEach((e) => (e.hidden = false));
  if (location.hash === '#contacto') $('#contacto').scrollIntoView();
}).catch(() => {});

$('#formulario').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const boton = f.querySelector('button');
  const aviso = $('#c-aviso');
  const d = Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, v.trim()]));
  const mal = [
    ['nombre', !d.nombre, 'Dinos tu nombre.'],
    ['correo', !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.correo), 'Revisa el correo: lo necesitamos para contestarte.'],
    ['mensaje', d.mensaje.length < 5, 'Cuéntanos un poco más en el mensaje.'],
  ].filter(([campo, fallo]) => {
    $(`#c-${campo}`).setAttribute('aria-invalid', fallo);
    return fallo;
  });
  aviso.textContent = mal.length ? mal[0][2] : '';
  if (mal.length) return $(`#c-${mal[0][0]}`).focus();
  if (boton.disabled) return;
  boton.disabled = true;
  boton.textContent = 'Enviando…';
  let r;
  try {
    r = d.web ? 'ok' : await pedir('enviar_contacto', { p_tipo: d.tipo, p_nombre: d.nombre, p_correo: d.correo, p_mensaje: d.mensaje });
  } catch {
    r = 'error';
  }
  boton.disabled = false;
  boton.textContent = 'Enviar mensaje';
  if (r === 'ok') {
    $('#enviado b').textContent = d.correo;
    f.hidden = true;
    $('#enviado').hidden = false;
    return $('#enviado').focus();
  }
  aviso.textContent = {
    limite: 'Ya nos han llegado varios mensajes seguidos. Prueba dentro de una hora.',
    datos: 'Hay algo que no cuadra. Revisa los datos.',
  }[r] || 'No se ha podido enviar. Tu mensaje sigue aquí: inténtalo otra vez.';
});

/* ---------- Locales de ejemplo (inventados) ---------- */
const TIPOS = {
  discoteca: { uno: 'Discoteca', varios: 'Discotecas', emoji: '🪩', color: '#FF3DCB' },
  sala: { uno: 'Sala de conciertos', varios: 'Salas', emoji: '🎸', color: '#FFD60A' },
  pub: { uno: 'Pub', varios: 'Pubs', emoji: '🍻', color: '#22D3EE' },
  bar: { uno: 'Bar', varios: 'Bares', emoji: '🍸', color: '#FF9F1C' },
};
const LOCALES = [
  ['Bar Neón', 'bar', 140, ['house', 'cócteles', 'terraza'], 24, 78],
  ['Club Órbita', 'discoteca', 200, ['techno', 'house', 'bailar'], 62, 66],
  ['Pub Eclipse', 'pub', 260, ['indie', 'rock', 'con amigos'], 40, 54],
  ['Café Trece', 'bar', 310, ['jazz', 'soul', 'tranquilo'], 82, 80],
  ['Sala Marea', 'sala', 380, ['indie', 'rock', 'en directo'], 13, 50],
  ['Fuego Lento', 'discoteca', 450, ['reguetón', 'latino', 'bailar'], 74, 48],
  ['Azotea Nueve', 'bar', 520, ['jazz', 'cócteles', 'terraza'], 90, 58],
  ['Sótano 4', 'discoteca', 600, ['techno', 'electrónica', 'underground'], 52, 82],
  ['Karaoke Luna', 'pub', 680, ['pop', 'karaoke', 'con amigos'], 33, 67],
  ['Pub Trébol', 'pub', 750, ['rock', 'irlandés', 'terraza'], 7, 72],
  ['Perreo Club', 'discoteca', 830, ['reguetón', 'comercial', 'fiesta'], 47, 45],
].map(([nombre, tipo, m, estilos, x, y]) => ({ nombre, tipo, m, estilos, x, y }));
const MUSICA = ['techno', 'house', 'electrónica', 'reguetón', 'latino', 'comercial', 'pop', 'indie', 'rock', 'jazz', 'soul'];

const ficha = (v, compacta) => {
  const t = TIPOS[v.tipo];
  return `<article class="ficha" style="--c:${t.color}"><span aria-hidden="true">${t.emoji}</span><div><h4>${v.nombre}${compacta ? '' : `<small>${v.m} m</small>`}</h4><em><b>${t.uno}</b></em>${compacta ? '' : `<div class="ets">${v.estilos.map((e) => `<span>${e}</span>`).join('')}</div>`}</div></article>`;
};

/* Calles dibujadas, no son de ninguna ciudad real */
const calles = (w, h) => {
  let n = 77, d = '', a = '';
  const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = -4; i < w / 40 + 4; i++) {
    const p = `M${i * 40 + r() * 10} -10L${i * 40 - h * 0.3 + r() * 20} ${h + 10}`;
    i % 4 ? (d += p) : (a += p);
  }
  for (let i = -Math.ceil(w / 150); i < h / 34 + 2; i++) {
    const p = `M-10 ${i * 34 + r() * 8}L${w + 10} ${i * 34 + w * 0.2 + r() * 14}`;
    i % 5 ? (d += p) : (a += p);
  }
  return `<g stroke="#2a1d45" fill="none"><path d="${d}" stroke-width="3"/><path d="${a}" stroke-width="9"/></g>`;
};

/* ---------- Buscador ---------- */
const GRUPOS = {
  tipo: { nombre: 'Tipo', titulo: 'Tipo de sitio', color: '#22D3EE', todas: Object.keys(TIPOS) },
  musica: { nombre: 'Música', titulo: '¿Qué música quieres?', color: '#FF3DCB', todas: MUSICA },
  ambiente: { nombre: 'Ambiente', titulo: '¿Qué ambiente buscas?', color: '#FFD60A', todas: [...new Set(LOCALES.flatMap((v) => v.estilos))].filter((e) => !MUSICA.includes(e)) },
};
const PALABRAS = [['Techno', 'musica'], ['Terraza', 'ambiente'], ['Reguetón', 'musica'], ['Cócteles', 'ambiente'], ['Jazz', 'musica'], ['Karaoke', 'ambiente'], ['Rock', 'musica']];
const vacio = () => ({ tipo: [], musica: [], ambiente: [] });
let filtros = vacio();
let abierto = null;

const cumple = (v, menos) => Object.keys(GRUPOS).every((g) => g === menos || !filtros[g].length || filtros[g].some((f) => (g === 'tipo' ? v.tipo === f : v.estilos.includes(f))));
const rotulo = (g, k) => (g === 'tipo' ? TIPOS[k].varios : may(k));

$('#tel-buscar').innerHTML = `<div class="mapa"><svg viewBox="0 0 322 236" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${calles(322, 236)}</svg>${LOCALES.map((v) => `<span class="pin" style="left:${v.x}%;top:${v.y}%;--c:${TIPOS[v.tipo].color}"></span>`).join('')}<div class="busca" aria-hidden="true"><span>${ico('search')}Nombre, estilo o ciudad</span><span class="redondo">${ico('locate')}</span></div></div>
<div class="hoja"><div class="filtros"></div><p class="cuenta" aria-live="polite"></p><div class="lista" tabindex="0" aria-label="Resultados de ejemplo"></div></div><div class="cajon"></div>`;

function pintarBusqueda() {
  const res = LOCALES.filter((v) => cumple(v));
  const alguno = Object.values(filtros).some((f) => f.length);
  $('.filtros').innerHTML = Object.entries(GRUPOS).map(([g, x]) => {
    const f = filtros[g];
    return `<button type="button" data-abrir="${g}" class="${f.length ? 'on' : ''}" style="--c:${x.color}" aria-expanded="${abierto === g}">${f.length === 1 ? rotulo(g, f[0]) : f.length ? `${x.nombre} · ${f.length}` : x.nombre}${ico('chevron-down')}</button>`;
  }).join('') + (alguno ? `<button type="button" class="x" data-quitar aria-label="Quitar todos los filtros">${ico('close')}</button>` : '');
  const cuantos = `${res.length} ${res.length === 1 ? 'sitio' : 'sitios'}`;
  $('.cuenta').textContent = `${cuantos} · Cerca de ti`;
  $('.lista').innerHTML = res.length ? res.map((v) => ficha(v)).join('') : '<p class="cuenta">Nada con esa mezcla. Quita algún filtro.</p>';
  $('.lista').scrollTop = 0;
  $$('.pin').forEach((p, i) => p.classList.toggle('no', !cumple(LOCALES[i])));
  $('#palabras').innerHTML = PALABRAS.map(([p, g]) => `<button type="button" data-palabra="${p}" aria-pressed="${filtros[g].includes(p.toLowerCase())}">${p}</button>`).join('');
  if (!abierto) return void ($('.cajon').innerHTML = '');
  const x = GRUPOS[abierto];
  const n = (k) => LOCALES.filter((v) => cumple(v, abierto) && (abierto === 'tipo' ? v.tipo === k : v.estilos.includes(k))).length;
  $('.cajon').innerHTML = `<div class="panel" style="--c:${x.color}"><h3>${x.titulo}<button type="button" class="redondo" data-cerrar aria-label="Cerrar">${ico('close')}</button></h3><div class="ops">${x.todas.filter((k) => n(k) || filtros[abierto].includes(k)).map((k) => `<button type="button" data-op="${k}" aria-pressed="${filtros[abierto].includes(k)}">${rotulo(abierto, k)} · ${n(k)}</button>`).join('')}</div><button type="button" class="boton" data-cerrar>Ver ${cuantos}</button></div>`;
}
/* Al repintar se devuelve el foco al mismo botón, para quien usa teclado */
const repintar = (sel) => {
  pintarBusqueda();
  const b = sel && $(sel);
  if (b) b.focus({ preventScroll: true });
};
$('#tel-buscar').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.abrir) { abierto = d.abrir; repintar('.panel [data-cerrar]'); }
  else if ('quitar' in d) { filtros = vacio(); repintar('[data-abrir="tipo"]'); }
  else if ('cerrar' in d) { const g = abierto; abierto = null; repintar(`[data-abrir="${g}"]`); }
  else if (d.op) { const f = filtros[abierto]; filtros[abierto] = f.includes(d.op) ? f.filter((k) => k !== d.op) : [...f, d.op]; repintar(`[data-op="${d.op}"]`); }
});
$('#palabras').addEventListener('click', (e) => {
  const p = e.target.closest('button')?.dataset.palabra;
  if (!p) return;
  const g = PALABRAS.find((x) => x[0] === p)[1];
  const k = p.toLowerCase();
  const estaba = filtros[g].includes(k);
  filtros = vacio();
  if (!estaba) filtros[g] = [k];
  abierto = null;
  repintar(`[data-palabra="${p}"]`);
});
filtros.ambiente = ['terraza'];
pintarBusqueda();

/* ---------- Plan de la noche ---------- */
const GANAS = [
  { k: 'bailar', emoji: '🪩', t: 'Bailar hasta tarde', d: 'Copas y acabar en la pista', c: '#FF3DCB' },
  { k: 'directo', emoji: '🎷', t: 'Música en directo', d: 'Salas, conciertos y sesiones', c: '#FFD60A' },
  { k: 'tranquilo', emoji: '🍻', t: 'Algo tranquilo', d: 'Buena charla y sin prisa', c: '#22D3EE' },
  { k: 'sorpresa', emoji: '🎲', t: 'Sorpréndeme', d: 'Deja que +Night decida', c: '#A98BFF' },
];
// [hora, momento, local, minutos andando, x, y] con x, y en % del mapa
const PLANES = {
  bailar: [['21:30', 'Para empezar', 'Bar Neón', 4, 20, 62], ['23:30', 'Para calentar', 'Pub Eclipse', 6, 48, 34], ['01:30', 'Para bailar', 'Club Órbita', 5, 80, 60]],
  directo: [['21:30', 'Para empezar', 'Café Trece', 3, 16, 36], ['22:30', 'Para escuchar', 'Sala Marea', 7, 52, 66], ['00:30', 'La última', 'Pub Trébol', 4, 82, 32]],
  tranquilo: [['21:30', 'Para empezar', 'Azotea Nueve', 5, 30, 38], ['23:00', 'Para quedarse', 'Pub Eclipse', 6, 70, 62]],
};
let gana = 'bailar';
let ultimo = '';
function pintarPlan() {
  let k = gana;
  if (k === 'sorpresa') {
    const otros = Object.keys(PLANES).filter((p) => p !== ultimo);
    k = otros[Math.floor(Math.random() * otros.length)];
  }
  ultimo = k;
  $('#ganas').innerHTML = GANAS.map((g) => `<button type="button" data-gana="${g.k}" aria-pressed="${g.k === gana}" style="--c:${g.c}"><span aria-hidden="true">${g.emoji}</span><div><b>${g.t}</b><small>${g.d}</small></div></button>`).join('');
  const plan = PLANES[k].map(([hora, momento, nombre, min, x, y]) => ({ hora, momento, min, x, y, v: LOCALES.find((l) => l.nombre === nombre) }));
  const pts = [[5, 84], ...plan.map((p) => [p.x, p.y])].map(([x, y]) => `${x * 12.4} ${y * 3.4}`);
  $('#mapaza').innerHTML = `<svg viewBox="0 0 1240 340" preserveAspectRatio="none">${calles(1240, 340)}<path d="M-10 330C240 250 420 372 700 322S1080 300 1250 322V350H-10Z" fill="#07030f"/><path class="traza" pathLength="100" d="M${pts.join('L')}" fill="none" stroke="#FF3DCB" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg><span class="n" style="left:5%;top:84%;width:22px;height:22px;--c:#3b82f6;border-color:#fff"></span>${plan.map((p, i) => `<span class="n" style="left:${p.x}%;top:${p.y}%;--c:${TIPOS[p.v.tipo].color}">${i + 1}</span>`).join('')}`;
  $('#paradas').innerHTML = plan.map((p, i) => `<li style="--c:${TIPOS[p.v.tipo].color}"><time datetime="${p.hora}">${p.hora}</time><div><strong>${p.v.nombre}</strong><p>${p.momento} · ${TIPOS[p.v.tipo].uno}</p><div class="ets">${p.v.estilos.map((e) => `<span>${e}</span>`).join('')}</div><p class="paso">${ico('walk')}${i ? '' : 'Desde donde estás, '}${p.min} min andando</p></div></li>`).join('');
}
$('#ganas').addEventListener('click', (e) => {
  const k = e.target.closest('button')?.dataset.gana;
  if (!k) return;
  gana = k;
  pintarPlan();
  $(`[data-gana="${k}"]`).focus({ preventScroll: true });
});
pintarPlan();

/* ---------- Grupo con votación ---------- */
const VOTACION = [['Club Órbita', '🌙🎧'], ['Fuego Lento', '🍸'], ['Sala Marea', '']];
let miVoto = null;
$('#tel-chat').innerHTML = `<div class="arriba"><span class="redondo" aria-hidden="true">${ico('chevron-back')}</span><div><b>🪩 Finde Madrid</b><span>Tú, Marta, Leo, Nora</span></div><span class="redondo" style="color:#FF3DCB" aria-hidden="true">${ico('person-add')}</span></div>
<div class="chat"><p class="autor">🎧 Leo</p><p class="globo">Yo salgo, pero decidid vosotros</p><p class="globo yo">Ni hablar. Se vota 😌</p><div class="globo voto"></div><p class="autor">🌙 Marta</p><p class="globo">Órbita, por favor 🙏</p></div>
<div class="escribe" aria-hidden="true"><span class="redondo" style="color:#FF3DCB">${ico('location')}</span><span>Escribe al grupo…</span><span class="redondo">${ico('send')}</span></div>`;
function pintarVoto() {
  const total = 3 + (miVoto === null ? 0 : 1);
  $('.voto').innerHTML = `<b>¿Dónde vamos?</b>${VOTACION.map(([nombre, v], i) => {
    const t = TIPOS[LOCALES.find((l) => l.nombre === nombre).tipo];
    const n = [...v].length + (miVoto === i ? 1 : 0);
    return `<button type="button" data-voto="${i}" aria-pressed="${miVoto === i}" style="--c:${t.color};--p:${n / 4}"><span aria-hidden="true">${t.emoji}</span><b>${nombre}</b><u aria-hidden="true">${v}${miVoto === i ? '😎' : ''}</u><em aria-label="${n} ${n === 1 ? 'voto' : 'votos'}">${n}</em></button>`;
  }).join('')}<small aria-live="polite">${miVoto === null ? `Han votado ${total} de 4. Faltas tú.` : 'Habéis votado todos.'}</small>`;
}
$('.voto').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const i = +b.dataset.voto;
  miVoto = miVoto === i ? null : i;
  pintarVoto();
  $(`[data-voto="${i}"]`).focus({ preventScroll: true });
});
pintarVoto();

/* ---------- Estrellas ---------- */
$$('[data-est]').forEach((e) => {
  const n = +e.dataset.est;
  e.setAttribute('role', 'img');
  e.setAttribute('aria-label', `${n} de 5 estrellas`);
  e.innerHTML = [1, 2, 3, 4, 5].map((k) => `<i class="i i-star${k > n ? ' no' : ''}"></i>`).join('');
});

/* ---------- Votar el estilo de un sitio ---------- */
const ESTILOS = [['Techno', 14], ['House', 9], ['Bailar', 8], ['Underground', 5], ['Electrónica', 4], ['Con amigos', 2]];
$('#votos').innerHTML = ESTILOS.map(([e, n]) => `<button type="button" aria-pressed="false" data-n="${n}">${e}<span>${n}</span></button>`).join('');
$('#votos').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const si = b.getAttribute('aria-pressed') !== 'true';
  b.setAttribute('aria-pressed', si);
  b.querySelector('span').textContent = +b.dataset.n + (si ? 1 : 0);
});
