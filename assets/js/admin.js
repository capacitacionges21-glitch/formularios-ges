/* Formularios GES · panel de administración (constructor, diseño, compartir, resultados, usuarios). */
(function () {
  'use strict';
  const FG = window.FG;
  const h = FG.h;
  const CFG = window.FG_CONFIG || {};
  const MARCA = CFG.MARCA || 'Formularios GES';
  const VERSION = CFG.VERSION || '1.0.0';
  const raiz = document.getElementById('raiz');
  const ROLES = { lector: 'Consulta', editor: 'Editor', admin: 'Administrador' };
  const NIVEL = { lector: 1, editor: 2, admin: 3 };
  const ESTADOS = { borrador: 'Borrador', publicado: 'Publicado', cerrado: 'Cerrado', archivado: 'Archivado' };
  let ses = null;
  let ed = null; // formulario abierto en el editor

  /* =====================================================================
   * UTILIDADES
   * ===================================================================== */
  const ICONOS = {
    arriba: 'M12 19V5M5 12l7-7 7 7', abajo: 'M12 5v14M19 12l-7 7-7-7',
    copiar: 'M9 9h11v11H9zM5 15H4V4h11v1', borrar: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
    imagen: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15 9.5h.01', enlace: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    grafica: 'M4 20V10M10 20V4M16 20v-7M2 20h20', editar: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
    archivar: 'M3 4h18v4H3zM5 8v12h14V8M10 12h4', restaurar: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
    ojo: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6', cerrar: 'M6 6l12 12M18 6L6 18'
  };
  function svg(nombre) { return h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: ICONOS[nombre] })); }
  function ico(nombre, titulo, fn, attrs) {
    return h('button', Object.assign({ type: 'button', class: 'ico', title: titulo, 'aria-label': titulo, onclick: function (e) { e.stopPropagation(); fn(e); } }, attrs || {}), svg(nombre));
  }
  function aviso(msg, error) {
    const el = h('div', { class: 'aviso' + (error ? ' aviso-error' : ''), role: error ? 'alert' : 'status' }, msg);
    document.getElementById('avisos').appendChild(el);
    setTimeout(function () { el.remove(); }, error ? 7000 : 3500);
  }
  function fecha(v, conHora) {
    if (!v) return '—';
    const d = new Date(v);
    if (isNaN(d)) return String(v);
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) + (conHora ? ' ' + d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) : '');
  }
  function chipEstado(r) {
    return [h('span', { class: 'chip chip-' + r.estado }, ESTADOS[r.estado] || r.estado), r.pendiente ? h('span', { class: 'chip chip-pendiente', title: 'Hay cambios guardados que todavía no se publican' }, 'Cambios sin publicar') : null];
  }
  function puede(rol) { return ses && NIVEL[ses.rol] >= NIVEL[rol]; }
  function clonar(x) { return JSON.parse(JSON.stringify(x)); }
  const scripts = {};
  function cargarScript(url) {
    if (!scripts[url]) scripts[url] = new Promise(function (ok, mal) {
      const s = document.createElement('script'); s.src = url; s.onload = ok;
      s.onerror = function () { delete scripts[url]; mal(new Error('No se pudo cargar una librería externa. Revisa tu conexión.')); };
      document.head.appendChild(s);
    });
    return scripts[url];
  }
  function autoAlto(ta) { ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 2) + 'px'; }

  async function llamar(accion, datos) {
    try { return await FG.api(accion, datos, ses && ses.token); }
    catch (e) {
      if (e.codigo === 'SESION') { ses = null; guardarSesion(); ed = null; aviso(e.message, true); ir(); }
      else if (e.codigo === 'CAMBIAR' && ses) { ses.debeCambiar = true; guardarSesion(); ir(); }
      throw e;
    }
  }
  function cargarSesion() { try { ses = JSON.parse(sessionStorage.getItem('fg_ses') || 'null'); } catch (e) { ses = null; } }
  function guardarSesion() { try { if (ses) sessionStorage.setItem('fg_ses', JSON.stringify(ses)); else sessionStorage.removeItem('fg_ses'); } catch (e) { /* sin almacenamiento */ } }

  /* ---------- ventanas ---------- */
  function abrirModal(contenido, acciones, ancho) {
    let cerrarFn;
    const velo = h('div', { class: 'velo', onclick: function (e) { if (e.target === velo) cerrarFn(); } },
      h('div', { class: 'modal' + (ancho ? ' modal-ancho' : ''), role: 'dialog', 'aria-modal': 'true' },
        h('div', { class: 'modal-c' }, contenido),
        acciones && acciones.length ? h('div', { class: 'modal-acc' }, acciones) : null));
    const tecla = function (e) { if (e.key === 'Escape') cerrarFn(); };
    cerrarFn = function () { velo.remove(); document.removeEventListener('keydown', tecla); };
    document.addEventListener('keydown', tecla);
    document.body.appendChild(velo);
    const f = velo.querySelector('input,select,textarea,button.btn');
    if (f) setTimeout(function () { f.focus(); }, 30);
    return cerrarFn;
  }
  function confirmar(titulo, texto, boton, peligro) {
    return new Promise(function (ok) {
      let cerrar;
      const si = h('button', { class: 'btn' + (peligro ? ' btn-peligro' : ''), onclick: function () { cerrar(); ok(true); } }, boton || 'Aceptar');
      const no = h('button', { class: 'btn btn-sec', onclick: function () { cerrar(); ok(false); } }, 'Cancelar');
      cerrar = abrirModal([h('h2', {}, titulo), h('p', {}, texto)], [no, si]);
    });
  }

  /* =====================================================================
   * MARCO GENERAL
   * ===================================================================== */
  function marco(activo, contenido) {
    const nav = h('nav', { class: 'nav', 'aria-label': 'Secciones' },
      h('a', { href: '#/', class: activo === 'formularios' ? 'on' : '' }, 'Formularios'),
      puede('admin') ? h('a', { href: '#/usuarios', class: activo === 'usuarios' ? 'on' : '' }, 'Usuarios') : null,
      puede('admin') ? h('a', { href: '#/bitacora', class: activo === 'bitacora' ? 'on' : '' }, 'Bitácora') : null);
    /* replaceChildren convierte null en el texto «null»: se filtran los vacíos */
    raiz.replaceChildren.apply(raiz, [
      h('header', { class: 'barra' },
        h('a', { class: 'marca', href: '#/' }, h('small', {}, 'corporativo'), h('b', {}, MARCA)),
        nav,
        h('div', { class: 'usuario' },
          h('span', { class: 'avatar', 'aria-hidden': 'true' }, String(ses.nombre || ses.usuario || '?').trim().split(/\s+/).slice(0, 2).map(function (p) { return p.charAt(0); }).join('').toUpperCase()),
          h('span', {}, ses.nombre + ' · ' + (ROLES[ses.rol] || ses.rol)),
          h('button', { class: 'btn btn-chico', onclick: miCuenta }, 'Mi cuenta'),
          h('button', { class: 'btn btn-chico', onclick: salir }, 'Salir'))),
      FG.DEMO ? h('div', { class: 'demo' }, 'Modo demostración: los formularios y respuestas se guardan solo en este navegador. Conecta Apps Script en assets/js/config.js para usarlo en serio.') : null,
      h('main', {}, contenido),
      h('footer', { class: 'pie' }, h('span', {}, 'Tu energía nos mueve · V' + VERSION + ' · Diciembre 2026'), h('span', {}, 'Creado 16-dic-2026 · Rol no especificado'))
    ].filter(Boolean));
  }

  async function salir() {
    await vaciarGuardado();
    try { await FG.api('logout', {}, ses && ses.token); } catch (e) { /* la sesión ya no existe */ }
    ses = null; ed = null; guardarSesion(); location.hash = '#/'; ir();
  }

  /* =====================================================================
   * ACCESO
   * ===================================================================== */
  function pantallaLogin() {
    const err = h('div', { class: 'msg-error oculto', role: 'alert' });
    const usuario = h('input', { class: 'inp', id: 'u', autocomplete: 'username', required: true, autocapitalize: 'none', spellcheck: 'false' });
    const pass = h('input', { class: 'inp', id: 'p', type: 'password', autocomplete: 'current-password', required: true });
    const boton = h('button', { class: 'btn', type: 'submit' }, FG.DEMO ? 'Entrar a la demostración' : 'Entrar');
    const form = h('form', {
      onsubmit: async function (e) {
        e.preventDefault(); err.classList.add('oculto'); boton.disabled = true; boton.textContent = 'Verificando…';
        try {
          const r = await FG.api('login', { usuario: usuario.value, password: pass.value });
          ses = r; guardarSesion(); ir();
        } catch (x) {
          err.textContent = x.message; err.classList.remove('oculto'); boton.disabled = false; boton.textContent = 'Entrar'; pass.value = ''; pass.focus();
        }
      }
    },
      h('div', { class: 'rotulo' }, 'Acceso de administración'),
      h('h2', {}, 'Inicia sesión'),
      h('p', { class: 'ayuda', style: { marginBottom: '20px' } }, 'Solo para el equipo que crea formularios y consulta resultados. Quien responde una encuesta no necesita cuenta.'),
      FG.DEMO ? h('div', { class: 'msg-aviso' }, 'Modo demostración: escribe cualquier usuario y contraseña.') : null,
      err,
      h('div', { class: 'campo' }, h('label', { for: 'u' }, 'Usuario'), usuario),
      h('div', { class: 'campo' }, h('label', { for: 'p' }, 'Contraseña'), pass),
      boton);
    raiz.replaceChildren(h('div', { class: 'acceso' },
      h('div', { class: 'acceso-arte' },
        h('div', { class: 'marca' }, h('small', {}, 'corporativo'), h('b', {}, MARCA)),
        h('div', {}, h('div', { class: 'filete' }), h('h1', {}, 'Formularios, encuestas y evaluaciones con la imagen de tu equipo.'),
          h('p', {}, 'Crea, personaliza, comparte por enlace o QR y descarga los resultados en Excel.')),
        h('div', { class: 'lema' }, 'Tu energía nos mueve')),
      h('div', { class: 'acceso-form' }, form)));
    setTimeout(function () { usuario.focus(); }, 50);
  }

  function formCambio(forzado, alTerminar) {
    const err = h('div', { class: 'msg-error oculto', role: 'alert' });
    const actual = h('input', { class: 'inp', id: 'pa', type: 'password', autocomplete: 'current-password', required: true });
    const nueva = h('input', { class: 'inp', id: 'pn', type: 'password', autocomplete: 'new-password', required: true, minlength: 8 });
    const otra = h('input', { class: 'inp', id: 'pc', type: 'password', autocomplete: 'new-password', required: true });
    const boton = h('button', { class: 'btn', type: 'submit' }, 'Cambiar contraseña');
    return h('form', {
      onsubmit: async function (e) {
        e.preventDefault(); err.classList.add('oculto');
        if (nueva.value !== otra.value) { err.textContent = 'Las contraseñas nuevas no coinciden.'; err.classList.remove('oculto'); return; }
        boton.disabled = true;
        try {
          const r = await llamar('password.cambiar', { actual: actual.value, nueva: nueva.value });
          Object.assign(ses, r); ses.debeCambiar = false; guardarSesion(); aviso('Contraseña actualizada.'); alTerminar();
        } catch (x) { err.textContent = x.message; err.classList.remove('oculto'); boton.disabled = false; }
      }
    },
      forzado ? h('div', { class: 'msg-aviso' }, 'Por seguridad, cambia la contraseña temporal antes de continuar.') : null,
      err,
      h('div', { class: 'campo' }, h('label', { for: 'pa' }, forzado ? 'Contraseña temporal' : 'Contraseña actual'), actual),
      h('div', { class: 'campo' }, h('label', { for: 'pn' }, 'Contraseña nueva'), nueva, h('span', { class: 'ayuda' }, 'Mínimo 8 caracteres, con letras y números.')),
      h('div', { class: 'campo' }, h('label', { for: 'pc' }, 'Confirma la contraseña nueva'), otra),
      boton);
  }
  function pantallaCambiar() {
    raiz.replaceChildren(h('div', { class: 'acceso' },
      h('div', { class: 'acceso-arte' }, h('div', { class: 'marca' }, h('small', {}, 'corporativo'), h('b', {}, MARCA)),
        h('div', {}, h('div', { class: 'filete' }), h('h1', {}, 'Hola, ' + ses.nombre + '.')), h('div', { class: 'lema' }, 'Tu energía nos mueve')),
      h('div', { class: 'acceso-form' }, h('div', { style: { width: '100%', maxWidth: '360px' } },
        h('h2', { style: { marginBottom: '14px' } }, 'Cambia tu contraseña'),
        formCambio(true, ir),
        h('button', { class: 'lnk', style: { marginTop: '16px' }, onclick: salir }, 'Salir')))));
  }
  function miCuenta() {
    let cerrar;
    cerrar = abrirModal([h('h2', {}, 'Mi cuenta'),
      h('p', { class: 'ayuda' }, ses.nombre + ' · usuario «' + ses.usuario + '» · ' + (ROLES[ses.rol] || ses.rol)),
      FG.DEMO ? h('div', { class: 'msg-aviso' }, 'En modo demostración no hay contraseñas.') : formCambio(false, function () { cerrar(); })],
      [h('button', { class: 'btn btn-sec', onclick: function () { cerrar(); } }, 'Cerrar')]);
  }

  /* =====================================================================
   * RUTAS
   * ===================================================================== */
  async function vaciarGuardado() {
    if (!ed) return;
    clearTimeout(ed.timer);
    try { if (ed.guardandoP) await ed.guardandoP; if (ed.sucio) await guardar(); } catch (e) { /* el aviso ya se mostró */ }
  }
  async function ir() {
    if (!ses) { ed = null; pantallaLogin(); return; }
    if (ses.debeCambiar) { pantallaCambiar(); return; }
    const p = location.hash.replace(/^#\/?/, '').split('/');
    if (p[0] === 'f' && p[1]) {
      if (ed && ed.id !== p[1]) { await vaciarGuardado(); ed = null; }
      return pantallaEditor(p[1], p[2]);
    }
    if (ed) { await vaciarGuardado(); ed = null; }
    if (p[0] === 'usuarios' && puede('admin')) return pantallaUsuarios();
    if (p[0] === 'bitacora' && puede('admin')) return pantallaBitacora();
    return pantallaLista();
  }
  window.addEventListener('hashchange', ir);
  window.addEventListener('beforeunload', function (e) { if (ed && (ed.sucio || ed.guardandoP)) { e.preventDefault(); e.returnValue = ''; } });

  /* =====================================================================
   * LISTA DE FORMULARIOS
   * ===================================================================== */
  let filtroTexto = '', filtroEstado = 'activos';
  async function pantallaLista() {
    const lista = h('div', { class: 'tarjetas' }, h('div', { class: 'cargando' }, 'Cargando formularios…'));
    const buscar = h('input', { class: 'inp', type: 'search', placeholder: 'Buscar por título', 'aria-label': 'Buscar', value: filtroTexto, oninput: function (e) { filtroTexto = e.target.value; pintar(); } });
    const estado = h('select', { class: 'inp', style: { maxWidth: '200px' }, 'aria-label': 'Estado', value: filtroEstado, onchange: function (e) { filtroEstado = e.target.value; cargar(); } },
      h('option', { value: 'activos' }, 'Todos los activos'), h('option', { value: 'borrador' }, 'Borradores'), h('option', { value: 'publicado' }, 'Publicados'),
      h('option', { value: 'cerrado' }, 'Cerrados'), h('option', { value: 'archivado' }, 'Archivados'));
    const resumen = h('div', { class: 'resumen oculto' });
    const nombre = String(ses.nombre || '').trim().split(/\s+/)[0];
    marco('formularios', h('div', { class: 'cont' },
      h('div', { class: 'encab' },
        h('div', {}, h('div', { class: 'rotulo' }, 'Panel · Formularios'), h('h1', {}, 'Mis formularios'),
          h('p', {}, (nombre ? 'Hola, ' + nombre + '. ' : '') + 'Crea, comparte y consulta los resultados de tus formularios.')),
        puede('editor') ? h('button', { class: 'btn', onclick: nuevoFormulario }, '+ Nuevo formulario') : null),
      resumen,
      h('div', { class: 'filtros' }, buscar, estado),
      lista));
    let datos = [];
    async function cargar() {
      try { datos = await llamar('formularios.listar', { archivados: filtroEstado === 'archivado' }); pintarResumen(); pintar(); }
      catch (e) { lista.replaceChildren(h('div', { class: 'msg-error' }, e.message)); }
    }
    function pintarResumen() {
      if (filtroEstado === 'archivado') return;
      const activos = datos.filter(function (f) { return f.estado !== 'archivado'; });
      if (!activos.length) { resumen.classList.add('oculto'); return; }
      const cuenta = function (e) { return activos.filter(function (f) { return f.estado === e; }).length; };
      const resp = activos.reduce(function (n, f) { return n + (Number(f.respuestas) || 0); }, 0);
      const dato = function (n, t, cls) { return h('div', { class: cls || '' }, h('b', {}, n.toLocaleString('es-MX')), h('span', {}, t)); };
      resumen.replaceChildren(dato(activos.length, 'Formularios'), dato(cuenta('publicado'), 'Publicados'), dato(cuenta('borrador'), 'Borradores'), dato(resp, 'Respuestas recibidas', 'res-pri'));
      resumen.classList.remove('oculto');
    }
    function pintar() {
      const t = filtroTexto.trim().toLowerCase();
      const ver = datos.filter(function (f) {
        if (filtroEstado === 'activos' ? f.estado === 'archivado' : f.estado !== filtroEstado) return false;
        return !t || f.titulo.toLowerCase().indexOf(t) >= 0;
      });
      const items = ver.map(tarjetaFormulario);
      if (puede('editor') && filtroEstado !== 'archivado') items.unshift(h('button', { class: 'tf tf-nuevo', onclick: nuevoFormulario }, h('span', {}, '+'), 'Nuevo formulario'));
      if (!ver.length && !datos.length && filtroEstado === 'activos') {
        lista.replaceChildren(h('div', { class: 'caja vacio', style: { gridColumn: '1 / -1' } }, h('h2', {}, 'Aún no hay formularios'),
          h('p', {}, 'Crea el primero desde cero o a partir de una plantilla.'), puede('editor') ? h('button', { class: 'btn', onclick: nuevoFormulario }, '+ Nuevo formulario') : null));
        return;
      }
      lista.replaceChildren.apply(lista, items.length ? items : [h('p', { class: 'ayuda' }, 'No hay formularios con ese filtro.')]);
    }
    function tarjetaFormulario(f) {
      const abrir = function (tab) { location.hash = '#/f/' + f.id + '/' + tab; };
      const n = Number(f.respuestas) || 0;
      return h('div', { class: 'tf tf-' + f.estado, tabindex: '0', role: 'link', 'aria-label': 'Abrir ' + f.titulo,
        onclick: function () { abrir(puede('editor') ? 'preguntas' : 'respuestas'); },
        onkeydown: function (e) { if (e.key === 'Enter') abrir(puede('editor') ? 'preguntas' : 'respuestas'); } },
        h('div', { class: 'tf-cuerpo' },
          h('div', { class: 'tf-cab' }, chipEstado(f), h('span', { class: 'tf-resp' }, h('b', {}, n.toLocaleString('es-MX')), n === 1 ? ' respuesta' : ' respuestas')),
          h('h3', {}, f.titulo),
          h('div', { class: 'tf-meta' }, h('span', {}, 'Editado ' + fecha(f.actualizado)))),
        h('div', { class: 'tf-acc' },
          puede('editor') ? ico('editar', 'Editar', function () { abrir('preguntas'); }) : null,
          ico('enlace', 'Compartir', function () { abrir('compartir'); }),
          ico('grafica', 'Respuestas', function () { abrir('respuestas'); }),
          puede('editor') ? ico('copiar', 'Duplicar', async function () {
            try { const r = await llamar('formulario.duplicar', { id: f.id }); aviso('Copia creada.'); location.hash = '#/f/' + r.id + '/preguntas'; } catch (e) { aviso(e.message, true); }
          }) : null,
          puede('editor') ? (f.estado === 'archivado'
            ? ico('restaurar', 'Restaurar', async function () {
              try { await llamar('formulario.estado', { id: f.id, estado: f.version ? 'cerrado' : 'publicado' }); aviso('Formulario restaurado como cerrado.'); cargar(); } catch (e) { aviso(e.message, true); }
            })
            : ico('archivar', 'Archivar', async function () {
              if (!f.version) { aviso('Los borradores sin publicar no se archivan; quedan en tu lista.', true); return; }
              const ok = await confirmar('¿Archivar «' + f.titulo + '»?', 'Dejará de aceptar respuestas y saldrá de la lista. Las respuestas y la hoja de Google se conservan; puedes restaurarlo desde el filtro «Archivados».', 'Archivar');
              if (!ok) return;
              try { await llamar('formulario.estado', { id: f.id, estado: 'archivado' }); aviso('Formulario archivado.'); cargar(); } catch (e) { aviso(e.message, true); }
            })) : null));
    }
    cargar();
  }

  function nuevoFormulario() {
    let cerrar;
    const elegir = async function (p) {
      cerrar();
      try {
        const def = p.crear();
        const r = await llamar('formulario.crear', { titulo: def.titulo, def: def });
        location.hash = '#/f/' + r.id + '/preguntas';
      } catch (e) { aviso(e.message, true); }
    };
    const archivo = h('input', { type: 'file', accept: '.xlsx,.xls,.xlsm,.csv', class: 'oculto',
      onchange: function (e) { const f = e.target.files[0]; e.target.value = ''; if (f) { cerrar(); importarLayout(f); } } });
    cerrar = abrirModal([h('h2', {}, 'Nuevo formulario'), h('p', { class: 'ayuda', style: { marginBottom: '14px' } }, 'Elige cómo empezar. Todo se puede cambiar después.'),
      h('div', { class: 'plantillas' }, FG.PLANTILLAS.map(function (p) {
        return h('button', { class: 'plantilla', type: 'button', onclick: function () { elegir(p); } },
          h('div', { class: 'plantilla-color', style: { background: p.id === 'blanco' ? '#FBFCFE' : p.color + '22', borderBottomColor: p.color } }),
          h('b', {}, p.n), h('small', {}, p.d));
      }).concat([h('button', { class: 'plantilla plantilla-layout', type: 'button', onclick: function () { archivo.click(); } },
        h('div', { class: 'plantilla-color' }, 'XLSX'),
        h('b', {}, 'Cargar layout (Excel)'), h('small', {}, 'Crea el formulario desde un archivo con una fila por pregunta'))])),
      archivo,
      h('p', { class: 'ayuda', style: { marginTop: '14px' } }, '¿No tienes el layout? ',
        h('button', { class: 'lnk', onclick: function () { descargarLayout(FG.PLANTILLAS[1].crear(), 'Layout formularios (ejemplo)'); } }, 'Descarga el layout con un ejemplo'),
        ' y reemplaza las filas con tus preguntas.')],
      [h('button', { class: 'btn btn-sec', onclick: function () { cerrar(); } }, 'Cancelar')], true);
  }

  /* ---------- layout en Excel ---------- */
  const URL_XLSX = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
  function nombreArchivo(t) { return String(t || 'formulario').replace(/[\\/:*?"<>|]/g, '').slice(0, 80); }
  async function descargarLayout(def, nombre) {
    try {
      await cargarScript(URL_XLSX);
      window.XLSX.writeFile(FG.escribirLayout(window.XLSX, def), nombreArchivo(nombre) + '.xlsx');
    } catch (e) { aviso(e.message, true); }
  }
  async function importarLayout(file) {
    let r;
    try {
      if (file.size > 5 * 1048576) throw new Error('El archivo pesa más de 5 MB; un layout normal pesa unos KB.');
      await cargarScript(URL_XLSX);
      r = FG.leerLayout(window.XLSX, await file.arrayBuffer());
    } catch (e) { aviso('No se pudo leer el layout: ' + e.message, true); return; }
    const d = r.def;
    let nPreg = 0; const porTipo = {};
    d.secciones.forEach(function (s) { s.preguntas.forEach(function (q) { if (q.tipo !== 'texto_info') nPreg++; porTipo[q.tipo] = (porTipo[q.tipo] || 0) + 1; }); });
    let cerrar;
    const crear = h('button', { class: 'btn', disabled: r.errores.length > 0, onclick: async function () {
      crear.disabled = true; crear.textContent = 'Creando…';
      try {
        const nuevo = await llamar('formulario.crear', { titulo: d.titulo, def: d });
        cerrar(); aviso('Formulario creado como borrador. Revísalo y publícalo.');
        location.hash = '#/f/' + nuevo.id + '/preguntas';
      } catch (e) { crear.disabled = false; crear.textContent = 'Crear formulario'; aviso(e.message, true); }
    } }, 'Crear formulario');
    cerrar = abrirModal([
      h('div', { class: 'rotulo' }, 'Cargar layout · ' + file.name),
      h('h2', {}, d.titulo),
      h('div', { class: 'kpis', style: { marginTop: '12px' } },
        h('div', { class: 'kpi' }, h('b', {}, String(d.secciones.length)), h('span', {}, d.secciones.length === 1 ? 'Sección' : 'Secciones')),
        h('div', { class: 'kpi' }, h('b', {}, String(nPreg)), h('span', {}, 'Preguntas')),
        h('div', { class: 'kpi' }, h('b', {}, String(r.errores.length)), h('span', {}, 'Errores'))),
      h('p', { class: 'ayuda' }, Object.keys(porTipo).map(function (t) { return porTipo[t] + ' × ' + FG.TIPOS[t].n; }).join(' · ')),
      d.puntuacion && d.puntuacion.activo ? h('p', { class: 'ayuda' }, h('b', {}, 'Puntuación: '),
        (function () { let n = 0; d.secciones.forEach(function (s) { s.preguntas.forEach(function (q) { if (FG.puntua(q)) n++; }); }); return n + (n === 1 ? ' pregunta cuenta' : ' preguntas cuentan'); })(),
        ' · ' + FG.METODOS[d.puntuacion.metodo].n + (d.puntuacion.rangos.length ? ' · ' + d.puntuacion.rangos.length + ' niveles' : '') + (FG.dimensiones(d).length ? ' · dimensiones: ' + FG.dimensiones(d).join(', ') : '')) : null,
      r.errores.length ? h('div', { class: 'msg-error' }, h('b', {}, 'Corrige el archivo y vuelve a cargarlo:'), h('ul', { style: { margin: '6px 0 0', paddingLeft: '18px' } }, r.errores.map(function (e) { return h('li', {}, e); }))) : null,
      r.avisos.length ? h('div', { class: 'msg-aviso' }, h('b', {}, 'Revisa:'), h('ul', { style: { margin: '6px 0 0', paddingLeft: '18px' } }, r.avisos.map(function (e) { return h('li', {}, e); }))) : null,
      !r.errores.length ? h('p', { class: 'ayuda' }, 'Se creará como borrador. Podrás revisarlo, agregar imágenes y saltos, y publicarlo cuando esté listo.') : null
    ], [h('button', { class: 'btn btn-sec', onclick: function () { cerrar(); } }, 'Cancelar'), crear], true);
  }

  /* =====================================================================
   * EDITOR
   * ===================================================================== */
  function normalizar(def) {
    def.tema = FG.temaCompleto(def.tema);
    def.ajustes = Object.assign({ mostrarProgreso: true, otraRespuesta: true, numerarPreguntas: false, mensajeFinal: '', mensajeCerrado: '', apertura: '', cierre: '', limiteRespuestas: 0 }, def.ajustes || {});
    def.secciones = (def.secciones && def.secciones.length) ? def.secciones : [{ id: 's1', titulo: '', descripcion: '', imagen: '', siguiente: 'siguiente', preguntas: [] }];
    def.secciones.forEach(function (s) {
      s.preguntas = s.preguntas || [];
      s.preguntas.forEach(function (q) { q.opciones = q.opciones || []; q.filas = q.filas || []; q.columnas = q.columnas || []; q.config = q.config || {}; });
    });
    return def;
  }

  async function pantallaEditor(id, tab) {
    const tabs = puede('editor') ? ['preguntas', 'diseno', 'ajustes', 'compartir', 'respuestas'] : ['compartir', 'respuestas'];
    if (tabs.indexOf(tab) < 0) tab = tabs[0];
    if (!ed) {
      marco('formularios', h('div', { class: 'cargando' }, 'Abriendo formulario…'));
      try {
        const r = await llamar('formulario.obtener', { id: id });
        ed = { id: id, def: normalizar(r.def), resumen: r.resumen, publicado: r.publicado, hojaUrl: r.hojaUrl, carpetaUrl: r.carpetaUrl, servidor: r.servidor || null, sel: null, sucio: false, timer: null, guardandoP: null, resp: null };
      } catch (e) {
        marco('formularios', h('div', { class: 'cont' }, h('div', { class: 'msg-error' }, e.message), h('a', { href: '#/' }, '← Volver a formularios')));
        return;
      }
    }
    ed.tab = tab;
    ed.tabs = tabs;
    pintarEditor();
  }

  const NOMBRE_TAB = { preguntas: 'Preguntas', diseno: 'Diseño', ajustes: 'Ajustes', compartir: 'Compartir', respuestas: 'Respuestas' };
  function pintarEditor() {
    ed.elGuardado = h('span', { class: 'ed-guardado', role: 'status' }, ed.sucio ? 'Cambios sin guardar' : 'Guardado');
    ed.elEstado = h('span', { class: 'fila', style: { gap: '6px' } }, chipEstado(ed.resumen));
    ed.elTitulo = h('h1', { title: ed.def.titulo }, ed.def.titulo || 'Formulario sin título');
    ed.cuerpo = h('div', {});
    const barra = h('div', { class: 'ed-barra' },
      h('div', { class: 'ed-sup' },
        h('a', { href: '#/', class: 'ico', title: 'Volver a formularios', 'aria-label': 'Volver a formularios', style: { textDecoration: 'none' } }, '←'),
        h('div', { class: 'ed-titulo' }, ed.elTitulo, ed.elEstado),
        puede('editor') ? ed.elGuardado : null,
        puede('editor') ? h('button', { class: 'btn btn-sec', onclick: vistaPrevia }, svg('ojo'), 'Vista previa') : null,
        puede('editor') ? h('button', { class: 'btn', onclick: publicar }, ed.resumen.version ? 'Publicar cambios' : 'Publicar') : null),
      h('div', { class: 'pests', role: 'tablist' }, ed.tabs.map(function (t) {
        return h('button', { class: 'pest' + (ed.tab === t ? ' on' : ''), role: 'tab', 'aria-selected': String(ed.tab === t), onclick: function () { location.hash = '#/f/' + ed.id + '/' + t; } },
          NOMBRE_TAB[t], t === 'respuestas' ? h('span', { class: 'num' }, String(ed.resumen.respuestas || 0)) : null);
      })));
    marco('formularios', [barra, ed.cuerpo]);
    pintarCuerpo();
  }
  function pintarCuerpo(foco) {
    const y = window.scrollY;
    const t = ed.tab;
    const vista = t === 'preguntas' ? tabPreguntas() : t === 'diseno' ? tabDiseno() : t === 'ajustes' ? tabAjustes() : t === 'compartir' ? tabCompartir() : tabRespuestas();
    ed.cuerpo.replaceChildren(vista);
    ed.cuerpo.querySelectorAll('textarea[data-auto]').forEach(autoAlto);
    window.scrollTo(0, y);
    if (foco) { const el = ed.cuerpo.querySelector(foco); if (el) { el.focus({ preventScroll: false }); if (el.select && el.value === '') el.select(); } }
  }
  function actualizarCabecera() {
    if (!ed || !ed.elEstado) return;
    ed.elEstado.replaceChildren.apply(ed.elEstado, chipEstado(ed.resumen).filter(Boolean));
    ed.elTitulo.textContent = ed.def.titulo || 'Formulario sin título';
  }
  function marcarGuardado(texto, error) { if (ed && ed.elGuardado) { ed.elGuardado.textContent = texto; ed.elGuardado.classList.toggle('error', !!error); } }

  function cambio() {
    if (!ed) return;
    ed.sucio = true;
    marcarGuardado('Cambios sin guardar');
    clearTimeout(ed.timer);
    ed.timer = setTimeout(guardar, 1200);
    if (ed.tab === 'diseno' && ed.refrescarVista) ed.refrescarVista();
  }
  function guardar() {
    if (!ed || !ed.sucio) return Promise.resolve();
    clearTimeout(ed.timer);
    if (ed.guardandoP) { ed.timer = setTimeout(guardar, 800); return ed.guardandoP; }
    const actual = ed;
    actual.sucio = false;
    marcarGuardado('Guardando…');
    actual.guardandoP = llamar('formulario.guardar', { id: actual.id, def: actual.def })
      .then(function (r) { actual.resumen = r; if (ed === actual && !actual.sucio) marcarGuardado('Guardado'); actualizarCabecera(); })
      .catch(function (e) { actual.sucio = true; if (ed === actual) marcarGuardado('No se guardó: ' + e.message, true); aviso('No se guardó: ' + e.message, true); throw e; })
      .finally(function () { actual.guardandoP = null; });
    return actual.guardandoP;
  }

  async function publicar() {
    const errores = FG.erroresParaPublicar(ed.def);
    if (errores.length) { aviso(errores[0], true); return; }
    const primera = !ed.resumen.version;
    if (!primera) {
      const ok = await confirmar('¿Publicar los cambios?', 'Quien abra el enlace verá la versión nueva. Las respuestas anteriores se conservan; si cambiaste el código de alguna pregunta, sus respuestas nuevas irán en una columna nueva.', 'Publicar');
      if (!ok) return;
    }
    try {
      await vaciarGuardado();
      marcarGuardado('Publicando…');
      ed.resumen = await llamar('formulario.publicar', { id: ed.id });
      ed.publicado = { version: ed.resumen.version };
      if (!ed.hojaUrl && !FG.DEMO) { try { const r = await llamar('formulario.obtener', { id: ed.id }); ed.hojaUrl = r.hojaUrl; ed.carpetaUrl = r.carpetaUrl; } catch (e) { /* no crítico */ } }
      aviso(primera ? 'Publicado. Ya puedes compartir el enlace.' : 'Cambios publicados (versión ' + ed.resumen.version + ').');
      if (primera) location.hash = '#/f/' + ed.id + '/compartir'; else pintarEditor();
    } catch (e) { marcarGuardado('Guardado'); aviso(e.message, true); }
  }

  function vistaPrevia() {
    const marcoVista = h('div', { style: { minHeight: '70vh' } });
    let cerrar;
    cerrar = abrirModal([h('div', { class: 'fila', style: { justifyContent: 'space-between', marginBottom: '10px' } }, h('h2', { style: { margin: 0 } }, 'Vista previa'), h('span', { class: 'ayuda' }, 'Así se verá. Esta vista no guarda respuestas.')), marcoVista],
      [h('button', { class: 'btn btn-sec', onclick: function () { cerrar(); } }, 'Cerrar')], true);
    marcoVista.parentNode.style.padding = '16px';
    FG.renderizar(marcoVista, clonar(ed.def), { vista: true, marca: MARCA });
  }

  /* ---------- utilidades del constructor ---------- */
  function siguienteCodigo() {
    let max = 0;
    ed.def.secciones.forEach(function (s) { s.preguntas.forEach(function (q) { const m = /^P(\d+)$/.exec(q.codigo || ''); if (m) max = Math.max(max, Number(m[1])); }); });
    return 'P' + (max + 1);
  }
  function codigoUsado(codigo, excepto) {
    return ed.def.secciones.some(function (s) { return s.preguntas.some(function (q) { return q !== excepto && q.codigo === codigo; }); });
  }
  function ubicar(qid) {
    for (let si = 0; si < ed.def.secciones.length; si++) {
      const qi = ed.def.secciones[si].preguntas.findIndex(function (q) { return q.id === qid; });
      if (qi >= 0) return { si: si, qi: qi };
    }
    return null;
  }
  function seleccionar(id, foco) { if (ed.sel === id) return; ed.sel = id; pintarCuerpo(foco); }

  function selectorImagen(valor, aplicar, opc) {
    opc = opc || {};
    const input = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', class: 'oculto',
      onchange: async function (e) {
        const f = e.target.files[0]; e.target.value = '';
        if (!f) return;
        try {
          const url = await FG.comprimirImagen(f, opc.max || 1600, opc.calidad || 0.8, opc.formato || 'image/jpeg');
          if (url.length > 2.5 * 1048576) { aviso('La imagen sigue siendo muy pesada después de comprimirla. Usa una más pequeña.', true); return; }
          aplicar(url); cambio(); pintarCuerpo();
        } catch (x) { aviso(x.message, true); }
      } });
    const boton = h('button', { type: 'button', class: 'btn btn-sec btn-chico', onclick: function (e) { e.stopPropagation(); input.click(); } }, svg('imagen'), valor ? 'Cambiar imagen' : (opc.texto || 'Agregar imagen'));
    return h('div', {},
      h('div', { class: 'img-campo' }, boton, input, opc.nota ? h('span', { class: 'ayuda' }, opc.nota) : null),
      FG.esImagen(valor) ? h('div', { class: 'img-prev' }, h('img', { src: valor, alt: '' }), ico('cerrar', 'Quitar imagen', function () { aplicar(''); cambio(); pintarCuerpo(); })) : null);
  }

  /* Selector de tipo de pregunta: menú propio con ícono, nombre y descripción de cada tipo */
  function selectTipo(valor, alCambiar, attrs) {
    attrs = attrs || {};
    const t = FG.TIPOS[valor];
    const boton = h('button', { type: 'button', class: 'inp tipo-btn' + (t ? '' : ' tipo-btn-agregar'), 'aria-haspopup': 'listbox', 'aria-expanded': 'false',
      'aria-label': attrs['aria-label'] || 'Tipo de pregunta', title: t ? t.d : null,
      onclick: function (e) { e.stopPropagation(); abrirMenuTipos(boton, valor, alCambiar); } },
      t ? h('span', { class: 'tipo-ico' }, t.i) : null,
      h('span', { class: 'tipo-btn-t' }, t ? t.n : (attrs.placeholder || 'Elegir tipo')),
      h('span', { class: 'tipo-flecha', 'aria-hidden': 'true' }, '▾'));
    return boton;
  }

  let menuTipos = null;
  function cerrarMenuTipos(devolverFoco) {
    if (!menuTipos) return;
    const m = menuTipos; menuTipos = null;
    m.limpiar(); m.el.remove(); m.boton.setAttribute('aria-expanded', 'false');
    if (devolverFoco && m.boton.isConnected) m.boton.focus();
  }
  function abrirMenuTipos(boton, valor, alCambiar) {
    if (menuTipos && menuTipos.boton === boton) { cerrarMenuTipos(true); return; }
    cerrarMenuTipos();
    const grupos = {};
    Object.keys(FG.TIPOS).forEach(function (k) { const t = FG.TIPOS[k]; (grupos[t.g] = grupos[t.g] || []).push(k); });
    const items = [];
    const el = h('div', { class: 'menu-tipos', role: 'listbox', 'aria-label': 'Tipos de pregunta' },
      Object.keys(grupos).map(function (g) {
        return h('div', { role: 'group', 'aria-label': g }, h('div', { class: 'mt-g' }, g), grupos[g].map(function (k) {
          const t = FG.TIPOS[k];
          const it = h('button', { type: 'button', class: 'mt-item' + (k === valor ? ' on' : ''), role: 'option', 'aria-selected': k === valor ? 'true' : 'false',
            onclick: function () { cerrarMenuTipos(true); if (k !== valor) alCambiar(k); } },
            h('span', { class: 'tipo-ico' }, t.i), h('span', { class: 'mt-t' }, h('b', {}, t.n), h('small', {}, t.d)));
          items.push(it);
          return it;
        }));
      }));
    document.body.appendChild(el);
    const ubicar = function () {
      /* clientWidth/clientHeight = área visible real (innerWidth crece si algo se desborda en celular) */
      const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
      const r = boton.getBoundingClientRect();
      const ancho = Math.min(400, vw - 16);
      el.style.width = ancho + 'px';
      el.style.left = Math.max(8, Math.min(r.left, vw - ancho - 8)) + 'px';
      const abajo = vh - r.bottom - 12, arriba = r.top - 12;
      if (abajo >= 300 || abajo >= arriba) { el.style.top = (r.bottom + 4) + 'px'; el.style.bottom = ''; el.style.maxHeight = Math.min(480, abajo) + 'px'; }
      else { el.style.bottom = (vh - r.top + 4) + 'px'; el.style.top = ''; el.style.maxHeight = Math.min(480, arriba) + 'px'; }
    };
    ubicar();
    const fuera = function (e) { if (!el.contains(e.target) && !boton.contains(e.target)) cerrarMenuTipos(); };
    const desplazar = function (e) { if (!el.contains(e.target)) cerrarMenuTipos(); };
    const teclas = function (e) {
      const i = items.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); cerrarMenuTipos(true); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(items.length - 1, i + 1)].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); items[Math.max(0, i - 1)].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
      else if (e.key === 'Tab') cerrarMenuTipos();
    };
    const cerrarSinFoco = function () { cerrarMenuTipos(); };
    document.addEventListener('mousedown', fuera, true);
    document.addEventListener('touchstart', fuera, true);
    window.addEventListener('scroll', desplazar, true);
    window.addEventListener('resize', cerrarSinFoco);
    window.addEventListener('hashchange', cerrarSinFoco);
    el.addEventListener('keydown', teclas);
    menuTipos = { el: el, boton: boton, limpiar: function () {
      document.removeEventListener('mousedown', fuera, true);
      document.removeEventListener('touchstart', fuera, true);
      window.removeEventListener('scroll', desplazar, true);
      window.removeEventListener('resize', cerrarSinFoco);
      window.removeEventListener('hashchange', cerrarSinFoco);
    } };
    boton.setAttribute('aria-expanded', 'true');
    const actual = items.find(function (x) { return x.classList.contains('on'); }) || items[0];
    actual.focus({ preventScroll: true });
    if (actual !== items[0]) el.scrollTop = Math.max(0, actual.offsetTop - el.clientHeight / 2 + actual.offsetHeight / 2);
  }

  function destinosSeccion(si, incluirVacio, actual) {
    const ops = [];
    if (incluirVacio) ops.push(h('option', { value: '' }, 'Según la sección'));
    ops.push(h('option', { value: 'siguiente' }, 'Continuar a la siguiente sección'));
    ed.def.secciones.forEach(function (s, j) { if (j > si + 1) ops.push(h('option', { value: s.id }, 'Ir a la sección ' + (j + 1) + (s.titulo ? ' (' + s.titulo + ')' : ''))); });
    ops.push(h('option', { value: 'enviar' }, 'Enviar formulario'));
    // Al mover secciones, un salto puede quedar junto o detrás: se muestra tal cual en lugar de dejar el campo en blanco.
    const j = ed.def.secciones.findIndex(function (s) { return s.id === actual; });
    if (j >= 0 && j <= si + 1) ops.push(h('option', { value: actual }, j === si + 1 ? 'Ir a la sección ' + (j + 1) : '⚠ Sección ' + (j + 1) + ': ya no está adelante, se ignora'));
    return ops;
  }

  /* ---------- pestaña Preguntas ---------- */
  function tabPreguntas() {
    const d = ed.def;
    const L = h('div', { class: 'lienzo' });
    const titulo = h('input', { class: 'inp-linea titulo', value: d.titulo, placeholder: 'Título del formulario', 'aria-label': 'Título del formulario', maxlength: 150,
      oninput: function (e) { d.titulo = e.target.value; actualizarCabecera(); cambio(); } });
    const desc = h('textarea', { class: 'inp-linea', 'data-auto': '', rows: 1, value: d.descripcion, placeholder: 'Descripción (opcional): instrucciones, tiempo estimado, aviso de privacidad…', 'aria-label': 'Descripción',
      oninput: function (e) { d.descripcion = e.target.value; autoAlto(e.target); cambio(); } });
    L.appendChild(h('div', { class: 'ec ec-form' }, h('div', { class: 'ec-c' }, titulo, desc,
      h('p', { class: 'ayuda', style: { marginTop: '10px' } }, 'La imagen de encabezado, el logo, los colores y la letra se cambian en la pestaña ', h('button', { class: 'lnk', onclick: function () { location.hash = '#/f/' + ed.id + '/diseno'; } }, 'Diseño'), '. ',
        h('button', { class: 'lnk', onclick: function () { descargarLayout(ed.def, 'Layout ' + (d.titulo || 'formulario')); } }, 'Descargar como layout (Excel)')))));

    const varias = d.secciones.length > 1;
    d.secciones.forEach(function (s, si) {
      if (varias) L.appendChild(tarjetaSeccion(s, si));
      s.preguntas.forEach(function (q, qi) {
        L.appendChild(q.id === ed.sel ? editorPregunta(s, si, q, qi) : resumenPregunta(q));
        // Tras la última pregunta ya está la barra del final de la sección.
        if (qi < s.preguntas.length - 1) L.appendChild(insertarTras(s, si, q, qi));
      });
      L.appendChild(barraAgregar(s, si));
      if (varias) {
        L.appendChild(h('div', { class: 'tras' }, 'Después de la sección ' + (si + 1) + ':',
          h('select', { class: 'inp', value: s.siguiente || 'siguiente', onchange: function (e) { s.siguiente = e.target.value; cambio(); } }, destinosSeccion(si, false, s.siguiente))));
      }
    });
    return L;
  }

  function tarjetaSeccion(s, si) {
    const d = ed.def;
    const mov = movimientosInicio(si);
    return h('div', { class: 'ec ec-sec', id: 'sec-' + s.id }, h('div', { class: 'ec-sec-et' }, 'Sección ' + (si + 1) + ' de ' + d.secciones.length),
      h('div', { class: 'ec-c' },
        h('input', { class: 'inp-linea titulo', value: s.titulo, placeholder: 'Título de la sección', 'aria-label': 'Título de la sección ' + (si + 1), maxlength: 200, oninput: function (e) { s.titulo = e.target.value; cambio(); } }),
        h('textarea', { class: 'inp-linea', 'data-auto': '', rows: 1, value: s.descripcion, placeholder: 'Descripción (opcional)', 'aria-label': 'Descripción de la sección', oninput: function (e) { s.descripcion = e.target.value; autoAlto(e.target); cambio(); } }),
        h('div', { style: { marginTop: '12px' } }, selectorImagen(s.imagen, function (v) { s.imagen = v; }, { max: 1400, texto: 'Imagen de la sección', nota: 'Se muestra arriba de la sección. Ideal 1400 × 400 px.' })),
        h('div', { class: 'ec-pie' },
          h('button', { type: 'button', class: 'btn btn-sec btn-chico', onclick: function () { modalMoverSeccion(si); } }, 'Mover…'),
          ico('arriba', si === 0 ? 'La primera sección siempre empieza al inicio' : 'Subir el inicio de la sección una pregunta', function () { pasoInicio(si, -1); }, { disabled: !mov.sube, 'data-mov': 'sube' }),
          ico('abajo', si === 0 ? 'La primera sección siempre empieza al inicio' : 'Bajar el inicio de la sección una pregunta', function () { pasoInicio(si, 1); }, { disabled: !mov.baja, 'data-mov': 'baja' }),
          ico('copiar', 'Copiar sección con sus preguntas', function () { copiarSeccion(si); }),
          h('span', { class: 'sep' }),
          ico('borrar', 'Eliminar sección', async function () {
            const n = s.preguntas.length;
            if (n) {
              const ok = await confirmar('¿Eliminar la sección ' + (si + 1) + '?', 'Sus ' + n + (n === 1 ? ' pregunta pasa' : ' preguntas pasan') + ' a la sección anterior; no se borran.', 'Eliminar sección');
              if (!ok) return;
            }
            const destino = d.secciones[si - 1] || d.secciones[si + 1];
            if (si > 0) destino.preguntas = destino.preguntas.concat(s.preguntas); else destino.preguntas = s.preguntas.concat(destino.preguntas);
            d.secciones.splice(si, 1);
            cambio(); pintarCuerpo();
          }))));
  }

  /* ---------- Copiar y mover secciones ----------
   * El formulario se ve como una lista: inicio de sección, sus preguntas, inicio de la siguiente…
   * Mover el inicio cambia dónde empieza la sección; las preguntas conservan su orden y su código. */
  function aplanarSecciones() {
    const seq = [];
    ed.def.secciones.forEach(function (s) { seq.push({ s: s }); s.preguntas.forEach(function (q) { seq.push({ q: q }); }); });
    return seq;
  }
  /** [{ s, preguntas }] a partir de la lista, o null si alguna pregunta quedaría antes de la primera sección. */
  function agruparSecciones(seq) {
    if (!seq.length || !seq[0].s) return null;
    const out = [];
    seq.forEach(function (x) { if (x.s) out.push({ s: x.s, preguntas: [] }); else out[out.length - 1].preguntas.push(x.q); });
    return out;
  }
  function movimientosInicio(si) {
    const seq = aplanarSecciones();
    const pos = seq.findIndex(function (x) { return x.s === ed.def.secciones[si]; });
    return { pos: pos, sube: pos > 0, baja: pos < seq.length - 1 && !(pos === 0 && seq[1].q) };
  }
  function saltosHaciaAtras() {
    const rotos = [];
    ed.def.secciones.forEach(function (s, i) {
      const atras = function (destino) { const j = ed.def.secciones.findIndex(function (x) { return x.id === destino; }); return j >= 0 && j <= i; };
      if (atras(s.siguiente)) rotos.push({ de: s, texto: '«Después de la sección ' + (i + 1) + '»' });
      s.preguntas.forEach(function (q) { if (q.config && q.config.saltos && q.opciones.some(function (o) { return atras(o.irA); })) rotos.push({ de: q, texto: 'la pregunta ' + q.codigo }); });
    });
    return rotos;
  }
  /** Secciones a las que no llega ningún camino (por ejemplo, detrás de una que termina en «Enviar formulario»). */
  function seccionesSinPaso() {
    const secs = ed.def.secciones, vistas = {}, cola = [0];
    while (cola.length) {
      const i = cola.pop();
      if (i >= secs.length || vistas[i]) continue;
      vistas[i] = true;
      const ir = function (destino) {
        if (destino === 'enviar') return;
        const j = secs.findIndex(function (x) { return x.id === destino; });
        cola.push(j > i ? j : i + 1);
      };
      ir(secs[i].siguiente || 'siguiente');
      secs[i].preguntas.forEach(function (q) { if (q.config && q.config.saltos) q.opciones.forEach(function (o) { if (o.irA) ir(o.irA); }); });
    }
    return secs.filter(function (s, i) { return !vistas[i]; });
  }
  function avisarSinPaso(antes) {
    const nuevas = seccionesSinPaso().filter(function (s) { return antes.indexOf(s) < 0; });
    if (!nuevas.length) return;
    aviso('Nadie verá ' + nuevas.map(function (s) { return 'la sección ' + (ed.def.secciones.indexOf(s) + 1) + (s.titulo ? ' («' + s.titulo + '»)' : ''); }).join(', ') + ': la sección anterior envía el formulario o salta a otra. Cámbialo en «Después de la sección…».', true);
  }
  function aplicarGrupos(grupos) {
    const antes = saltosHaciaAtras(), sinPaso = seccionesSinPaso();
    grupos.forEach(function (g) { g.s.preguntas = g.preguntas; });
    ed.def.secciones = grupos.map(function (g) { return g.s; });
    cambio(); pintarCuerpo();
    const rotos = saltosHaciaAtras().filter(function (r) { return !antes.some(function (a) { return a.de === r.de; }); });
    if (rotos.length) aviso('Hay saltos que apuntan a una sección que ya no está adelante y se ignorarán: ' + rotos.map(function (r) { return r.texto; }).join(', ') + '. Elige otro destino.', true);
    avisarSinPaso(sinPaso);
  }
  function pasoInicio(si, delta) {
    const m = movimientosInicio(si);
    if (delta < 0 ? !m.sube : !m.baja) return;
    const s = ed.def.secciones[si];
    const sel = '#sec-' + s.id;
    const y = document.querySelector(sel).getBoundingClientRect().top;
    const seq = aplanarSecciones();
    mover(seq, m.pos, delta);
    aplicarGrupos(agruparSecciones(seq));
    // La tarjeta se queda bajo el cursor para poder pulsar varias veces seguidas.
    const el = document.querySelector(sel);
    window.scrollBy(0, el.getBoundingClientRect().top - y);
    const b = el.querySelector('[data-mov=' + (delta < 0 ? 'sube' : 'baja') + ']');
    if (b && !b.disabled) b.focus({ preventScroll: true });
  }
  function irASeccion(s) { const el = document.getElementById('sec-' + s.id); if (el) el.scrollIntoView({ block: 'start' }); }

  function copiarSeccion(si) {
    const d = ed.def;
    if (d.secciones.length >= 100) { aviso('El máximo es de 100 secciones por formulario.', true); return; }
    const s = d.secciones[si], sinPasoAntes = seccionesSinPaso();
    const n = clonar(s);
    const preguntas = n.preguntas;
    n.id = FG.uid('s');
    if (n.titulo) n.titulo = (n.titulo.slice(0, 192) + ' (copia)');
    n.preguntas = [];
    d.secciones.splice(si + 1, 0, n);
    // Cada pregunta copiada lleva id y columna propios: sus respuestas no se mezclan con las originales.
    const asignadas = (d.indicadores || {}).preguntas || {};
    preguntas.forEach(function (q) { const antes = asignadas[q.id]; q.id = FG.uid('q'); if (antes) asignadas[q.id] = clonar(antes); q.codigo = siguienteCodigo(); n.preguntas.push(q); });
    ed.sel = null;
    cambio(); pintarCuerpo(); irASeccion(n);
    aviso('Sección copiada con ' + preguntas.length + (preguntas.length === 1 ? ' pregunta.' : ' preguntas.'));
    avisarSinPaso(sinPasoAntes);
  }

  function modalMoverSeccion(si) {
    const d = ed.def, s = d.secciones[si];
    const nombre = function (x, i) { return 'Sección ' + (i + 1) + (x.titulo ? ' · ' + x.titulo : ''); };
    const corto = function (t) { t = String(t || '').trim() || 'Sin título'; return t.length > 70 ? t.slice(0, 69) + '…' : t; };
    const hayPreguntas = d.secciones.some(function (x) { return x.preguntas.length; });
    let modo = si > 0 && hayPreguntas ? 'inicio' : 'completa';
    const lado = h('select', { class: 'inp', 'aria-label': 'Posición' }, h('option', { value: 'antes' }, 'Antes de'), h('option', { value: 'despues' }, 'Después de'));
    const selPregunta = h('select', { class: 'inp', 'aria-label': 'Pregunta' }, d.secciones.map(function (x, i) {
      return x.preguntas.length ? h('optgroup', { label: nombre(x, i) }, x.preguntas.map(function (q) {
        return h('option', { value: q.id }, (q.tipo === 'texto_info' ? '' : q.codigo + ' · ') + corto(q.titulo || (q.tipo === 'texto_info' ? 'Bloque de texto' : '')));
      })) : null;
    }));
    const selSeccion = h('select', { class: 'inp', 'aria-label': 'Sección' }, d.secciones.map(function (x, i) { return x === s ? null : h('option', { value: x.id }, nombre(x, i)); }));
    const actual = s.preguntas[0] || (si > 0 ? d.secciones[si - 1].preguntas.slice(-1)[0] : null);
    if (actual) selPregunta.value = actual.id;
    if (actual && !s.preguntas.length) lado.value = 'despues';

    const calcular = function () {
      const masUno = lado.value === 'despues' ? 1 : 0;
      if (modo === 'inicio') {
        const seq = aplanarSecciones().filter(function (x) { return x.s !== s; });
        const i = seq.findIndex(function (x) { return x.q && x.q.id === selPregunta.value; });
        if (i < 0) return null;
        seq.splice(i + masUno, 0, { s: s });
        return agruparSecciones(seq);
      }
      const orden = d.secciones.filter(function (x) { return x !== s; });
      const i = orden.findIndex(function (x) { return x.id === selSeccion.value; });
      if (i < 0) return null;
      orden.splice(i + masUno, 0, s);
      return orden.map(function (x) { return { s: x, preguntas: x.preguntas }; });
    };
    const resultado = h('div', { class: 'mov-res', 'aria-live': 'polite' });
    const destino = h('div', { class: 'mov-dest' });
    const boton = h('button', { class: 'btn', onclick: function () {
      const g = calcular(); if (!g) return;
      cerrar(); aplicarGrupos(g); irASeccion(s);
    } }, 'Mover');
    const pintar = function () {
      destino.replaceChildren(lado, modo === 'inicio' ? selPregunta : selSeccion);
      const g = calcular();
      const igual = !g || g.every(function (x, i) { return d.secciones[i] === x.s && x.preguntas.length === x.s.preguntas.length; });
      boton.disabled = igual;
      resultado.replaceChildren(h('span', { class: 'etq' }, igual ? 'Así está ahora' : 'Quedará así'),
        h('ol', {}, (g || []).map(function (x) {
          return h('li', { class: x.s === s ? 'mov-esta' : '' }, (x.s.titulo || 'Sección sin título') + ' ', h('small', { class: x.preguntas.length ? '' : 'mov-vacia' }, x.preguntas.length ? x.preguntas.length + (x.preguntas.length === 1 ? ' pregunta' : ' preguntas') : 'sin preguntas'));
        })));
    };
    const opcion = function (valor, titulo, texto, inactiva) {
      return h('label', { class: 'mov-op' + (inactiva ? ' mov-no' : '') },
        h('input', { type: 'radio', name: 'mov-modo', checked: modo === valor, disabled: inactiva, onchange: function () { modo = valor; pintar(); } }),
        h('span', {}, h('b', {}, titulo), h('small', {}, texto)));
    };
    [lado, selPregunta, selSeccion].forEach(function (x) { x.addEventListener('change', pintar); });
    const cerrar = abrirModal([h('h2', {}, 'Mover la sección ' + (si + 1)), s.titulo ? h('p', { class: 'ayuda' }, s.titulo) : null,
      opcion('inicio', 'Cambiar dónde empieza', si === 0 ? 'No disponible: la primera sección siempre empieza al inicio.' : 'Va antes o después de una pregunta. Las preguntas no cambian de orden; las que queden debajo pasan a esta sección.', !(si > 0 && hayPreguntas)),
      opcion('completa', 'Mover la sección completa', 'Se mueve con todas sus preguntas, antes o después de otra sección.', false),
      destino, resultado],
    [h('button', { class: 'btn btn-sec', onclick: function () { cerrar(); } }, 'Cancelar'), boton]);
    pintar();
  }

  function mover(lista, i, delta) {
    const j = i + delta;
    if (j < 0 || j >= lista.length) return;
    const t = lista[i]; lista[i] = lista[j]; lista[j] = t;
  }

  /** Botones «pregunta / contenido / sección» que insertan en la posición idx de la sección. */
  function botonesAgregar(s, si, idx, donde) {
    const agregar = function (tipo) {
      if (!tipo) return;
      const q = FG.nuevaPregunta(tipo, siguienteCodigo());
      s.preguntas.splice(idx, 0, q);
      ed.sel = q.id;
      cambio(); pintarCuerpo('#t-' + q.id);
    };
    const alFinal = idx >= s.preguntas.length;
    return [
      selectTipo('', agregar, { placeholder: '+ Agregar pregunta…', 'aria-label': 'Agregar pregunta ' + donde }),
      h('button', { class: 'btn btn-sec btn-chico', onclick: function () { agregar('texto_info'); } }, '+ Texto, imagen o video'),
      h('button', { class: 'btn btn-sec btn-chico', title: alFinal ? 'Agrega una sección vacía' : 'Empieza una sección nueva aquí: las preguntas de abajo pasan a ella', onclick: function () { agregarSeccion(s, si, idx); } }, '+ Sección')];
  }

  function agregarSeccion(s, si, idx) {
    const d = ed.def;
    if (d.secciones.length >= 100) { aviso('El máximo es de 100 secciones por formulario.', true); return; }
    const sinPaso = seccionesSinPaso();
    const nueva = { id: FG.uid('s'), titulo: '', descripcion: '', imagen: '', siguiente: 'siguiente', preguntas: s.preguntas.splice(idx) };
    const n = nueva.preguntas.length;
    // Al dividir, la parte de abajo conserva el destino que tenía la sección completa.
    if (n) { nueva.siguiente = s.siguiente || 'siguiente'; s.siguiente = 'siguiente'; }
    d.secciones.splice(si + 1, 0, nueva);
    ed.sel = null;
    cambio(); pintarCuerpo(); irASeccion(nueva);
    const campo = document.querySelector('#sec-' + nueva.id + ' .titulo');
    if (campo) campo.focus({ preventScroll: true });
    aviso('Sección ' + (si + 2) + ' agregada' + (n ? ' con ' + (n === 1 ? 'la pregunta' : 'las ' + n + ' preguntas') + ' que ' + (n === 1 ? 'estaba' : 'estaban') + ' debajo.' : '.'));
    avisarSinPaso(sinPaso);
  }

  /** Entre dos preguntas: abierta bajo la pregunta que se edita; en las demás, una línea que se despliega. */
  function insertarTras(s, si, q, qi) {
    const donde = 'después de ' + (q.tipo === 'texto_info' ? 'este bloque' : 'la pregunta ' + q.codigo);
    if (q.id === ed.sel) return h('div', { class: 'agregar agregar-aqui' }, botonesAgregar(s, si, qi + 1, donde));
    const fila = h('div', { class: 'insertar' });
    const cerrada = function () {
      const b = h('button', { type: 'button', class: 'insertar-btn', 'aria-label': 'Agregar ' + donde, onclick: abierta }, '+ Agregar aquí');
      fila.className = 'insertar'; fila.replaceChildren(b);
      return b;
    };
    const abierta = function () {
      document.querySelectorAll('.insertar-x').forEach(function (x) { x.click(); });
      fila.className = 'agregar agregar-aqui';
      fila.replaceChildren.apply(fila, botonesAgregar(s, si, qi + 1, donde).concat(
        h('button', { type: 'button', class: 'ico insertar-x', title: 'Cerrar', 'aria-label': 'Cerrar', onclick: function () { cerrada().focus(); } }, '✕')));
      fila.querySelector('button').focus();
    };
    cerrada();
    return fila;
  }

  function barraAgregar(s, si) {
    const d = ed.def;
    return h('div', { class: 'agregar' },
      botonesAgregar(s, si, s.preguntas.length, 'al final de la sección ' + (si + 1)),
      d.secciones.length === 1 && s.preguntas.length ? h('button', { class: 'btn btn-sec btn-chico', title: 'Duplica todas las preguntas en una sección nueva', onclick: function () { copiarSeccion(si); } }, 'Copiar sección') : null);
  }

  function resumenPregunta(q) {
    const t = FG.TIPOS[q.tipo] || {};
    const muestra = ['opcion_unica', 'casillas', 'lista'].indexOf(q.tipo) >= 0
      ? h('div', { class: 'ec-muestra' + (q.tipo === 'casillas' ? ' casillas' : '') }, q.opciones.slice(0, 4).map(function (o) { return h('span', {}, o.texto); }), q.opciones.length > 4 ? h('small', {}, '+ ' + (q.opciones.length - 4) + ' más') : null)
      : null;
    return h('div', { class: 'ec ec-q', tabindex: '0', role: 'button', 'aria-label': 'Editar pregunta: ' + (q.titulo || 'sin título'),
      onclick: function () { seleccionar(q.id, '#t-' + q.id); }, onkeydown: function (e) { if (e.key === 'Enter') seleccionar(q.id, '#t-' + q.id); } },
      h('div', { class: 'ec-c' }, h('div', { class: 'ec-resumen' },
        h('div', { class: 'ec-tipo-ico', title: t.n }, t.i),
        h('div', { class: 'ec-resumen-t' }, h('b', {}, (q.titulo || (q.tipo === 'texto_info' ? 'Bloque de texto' : 'Pregunta sin título')), q.obligatoria ? h('span', { style: { color: '#C62828' } }, ' *') : null),
          h('small', {}, t.n + (q.tipo !== 'texto_info' ? ' · ' + q.codigo : '') + (FG.esImagen(q.imagen) ? ' · con imagen' : ''),
            FG.correctas(q) ? h('span', { class: 'pt-marca pt-correcta', title: 'Respuesta correcta' }, '✓ ' + (FG.listaValuada(q) || []).filter(function (o) { return FG.correctas(q).indexOf(o.id) >= 0; }).map(function (o) { return o.texto; }).join(', '))
            : puntuacionActiva() && FG.puntua(q) ? h('span', { class: 'pt-marca', title: 'Cuenta para el puntaje' }, 'Puntaje' + (Number(q.puntaje.peso) !== 1 ? ' ×' + q.puntaje.peso : '') + (q.puntaje.dimension ? ' · ' + q.puntaje.dimension : '')) : null),
          muestra))));
  }

  /* ---------- Puntuación: utilidades del editor ---------- */
  function puntuacionActiva() { return !!(ed && ed.def.puntuacion && ed.def.puntuacion.activo); }
  function compararVersion(a, b) {
    const x = String(a || '0').split('.').map(Number), y = String(b || '0').split('.').map(Number);
    for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); }
    return 0;
  }
  /** El servidor instalado es anterior a 1.1.0: descarta los valores al guardar. */
  function servidorSinPuntuacion() { return !FG.DEMO && compararVersion(ed && ed.servidor, '1.1.0') < 0; }
  function avisoServidorPuntuacion() {
    return h('div', { class: 'msg-aviso' }, h('b', {}, 'Falta actualizar el servidor. '),
      'El Apps Script instalado es ' + (ed.servidor ? 'la versión ' + ed.servidor : 'anterior a la 1.1.0') + ' y descarta los valores, pesos y rangos al guardar. ',
      'Pega el Codigo.gs nuevo en Apps Script y publica una nueva versión de la misma implementación (README › «Actualizar el servidor sin cambiar la URL»).');
  }
  /** Marca o quita la respuesta correcta: 1 para la(s) correcta(s), 0 para las demás. */
  async function marcarCorrecta(q, id) {
    const lst = FG.listaValuada(q) || [];
    const actuales = FG.correctas(q);
    const p = q.puntaje = q.puntaje || { incluir: false, valores: {}, peso: 1, dimension: '', invertir: false };
    p.valores = p.valores || {};
    const libres = !actuales && p.incluir && Object.keys(p.valores).some(function (k) { return p.valores[k] !== 0 && p.valores[k] !== 1; });
    if (libres) {
      const ok = await confirmar('¿Usar respuesta correcta?', 'Esta pregunta tiene valores propios. Se reemplazarán: 1 para la respuesta correcta y 0 para las demás.', 'Reemplazar');
      if (!ok) return;
    }
    let nuevas;
    if (q.tipo === 'casillas') {
      nuevas = (actuales || []).slice();
      const k = nuevas.indexOf(id);
      if (k >= 0) nuevas.splice(k, 1); else nuevas.push(id);
    } else nuevas = actuales && actuales.length === 1 && actuales[0] === id ? [] : [id];
    if (!nuevas.length) { p.incluir = false; p.valores = {}; }
    else {
      p.incluir = true; p.invertir = false; p.valores = {};
      lst.forEach(function (o) { p.valores[o.id] = nuevas.indexOf(o.id) >= 0 ? 1 : 0; });
      const P = ed.def.puntuacion = ed.def.puntuacion || { activo: false, metodo: 'promedio', rangos: [] };
      if (!P.activo) {
        const otras = ed.def.secciones.some(function (s) { return s.preguntas.some(function (x) { return x !== q && FG.puntua(x) && !FG.correctas(x); }); });
        P.activo = true;
        if (!otras) P.metodo = 'porcentaje';
        aviso('Se activó la puntuación' + (P.metodo === 'porcentaje' ? ' como porcentaje de aciertos' : '') + '. Los niveles (por ejemplo, Aprobado desde 80 %) se definen en Ajustes › Puntuación.');
      }
    }
    if (servidorSinPuntuacion()) aviso('Falta actualizar el servidor: la respuesta correcta no se guardará hasta que publiques el Codigo.gs nuevo.', true);
    cambio(); pintarCuerpo();
  }
  function botonCorrecta(q, id, texto) {
    const on = (FG.correctas(q) || []).indexOf(id) >= 0;
    return h('button', { class: 'op-ok' + (on ? ' on' : ''), type: 'button', 'aria-pressed': String(on),
      title: on ? 'Respuesta correcta (clic para quitar)' : 'Marcar como respuesta correcta', 'aria-label': (on ? 'Quitar como correcta: ' : 'Marcar como correcta: ') + (texto || 'opción'),
      onclick: function () { marcarCorrecta(q, id); } }, '✓');
  }

  const RE_NO_APLICA = /^\s*(no aplica|n\/?a|no s[eé]|ns\/?nc|prefiero no (responder|contestar))\s*$/i;

  function bloquePuntaje(q) {
    const p = q.puntaje = q.puntaje || { incluir: false, valores: {}, peso: 1, dimension: '', invertir: false };
    p.valores = p.valores || {};
    const partes = [h('div', { class: 'pt-cab' }, h('span', { class: 'etq' }, 'Puntaje'),
      h('label', { class: 'sw' }, h('input', { type: 'checkbox', checked: !!p.incluir, onchange: function (e) { p.incluir = e.target.checked; cambio(); pintarCuerpo(); } }), 'Cuenta para el puntaje'))];
    if (p.incluir) {
      const lista = FG.listaValuada(q);
      const ok = FG.correctas(q);
      if (ok) partes.push(h('p', { class: 'msg-ok', style: { margin: '10px 0 0' } }, '✓ Respuesta correcta: ',
        h('b', {}, lista.filter(function (o) { return ok.indexOf(o.id) >= 0; }).map(function (o) { return o.texto; }).join(', ')),
        q.tipo === 'casillas' ? '. Es acierto (1) solo si marca exactamente esas opciones; si no, 0.' : '. Vale 1 si acierta y 0 si no.',
        q.tipo === 'si_no' ? ' Para cambiarla usa los botones Sí / No de arriba.' : ' Para cambiarla usa el ✓ de las opciones.'));
      if (lista && !ok) {
        const numerar = function (alReves) {
          const validas = lista.filter(function (o) { return !RE_NO_APLICA.test(o.texto || ''); });
          lista.forEach(function (o) { delete p.valores[o.id]; });
          validas.forEach(function (o, i) { p.valores[o.id] = alReves ? validas.length - i : i + 1; });
          cambio(); pintarCuerpo();
        };
        partes.push(h('div', { class: 'pt-vals' }, lista.map(function (o, i) {
          const v = p.valores[o.id];
          return h('label', { class: 'pt-val' },
            h('span', { title: o.texto }, o.texto || (q.tipo === 'cuadricula_unica' ? 'Columna ' : 'Opción ') + (i + 1)),
            h('input', { class: 'inp', type: 'number', step: 'any', value: v === undefined || v === null ? '' : v, placeholder: '—', title: 'Vacío = no cuenta', 'aria-label': 'Valor de ' + (o.texto || 'opción ' + (i + 1)),
              oninput: function (e) { const x = e.target.value; if (x === '' || !isFinite(Number(x))) delete p.valores[o.id]; else p.valores[o.id] = Number(x); cambio(); } }));
        })));
        partes.push(h('div', { class: 'fila pt-acc' },
          h('button', { class: 'lnk', onclick: function () { numerar(false); } }, 'Numerar 1, 2, 3…'),
          h('button', { class: 'lnk', onclick: function () { numerar(true); } }, 'Numerar al revés'),
          h('span', { class: 'ayuda' }, q.tipo === 'casillas' ? 'Se suman los valores de las opciones marcadas. ' : q.tipo === 'cuadricula_unica' ? 'Un valor por columna; la pregunta vale el promedio de sus filas contestadas. ' : '',
            'Deja vacía la opción que no debe contar (por ejemplo «No aplica»): no suma ni baja el promedio.')));
      } else if (!lista) {
        const rg = FG.rangoPuntaje(q, p);
        partes.push(h('p', { class: 'ayuda' }, 'Vale el número elegido, de ' + rg[0] + ' a ' + rg[1] + '.'));
      }
      const idDim = FG.uid('c'), idLista = FG.uid('dl');
      partes.push(h('div', { class: 'config' },
        campoTxt('Peso', p.peso, function (v) { p.peso = v === '' || !isFinite(Number(v)) ? 1 : Math.max(0, Number(v)); }, '1', 'number'),
        h('div', { class: 'campo', style: { flex: '1 1 200px' } }, h('label', { for: idDim }, 'Dimensión (opcional)'),
          h('input', { class: 'inp', id: idDim, list: idLista, value: p.dimension || '', maxlength: 60, placeholder: 'Ej. Trato, Puntualidad', oninput: function (e) { p.dimension = e.target.value; cambio(); } }),
          h('datalist', { id: idLista }, FG.dimensiones(ed.def).map(function (d) { return h('option', { value: d }); }))),
        h('label', { class: 'sw', title: 'Para preguntas redactadas en negativo: el valor más alto se vuelve el más bajo.' },
          h('input', { type: 'checkbox', checked: !!p.invertir, onchange: function (e) { p.invertir = e.target.checked; cambio(); } }), 'Invertir')));
    }
    return h('div', { class: 'pt-bloque' }, partes);
  }

  function cajaPuntuacion() {
    const d = ed.def;
    const P = d.puntuacion = d.puntuacion || { activo: false, metodo: 'promedio', rangos: [] };
    P.rangos = P.rangos || [];
    const partes = [h('h2', {}, 'Puntuación'),
      h('p', { class: 'ayuda', style: { marginBottom: '12px' } }, 'Asigna valores a las respuestas para obtener un puntaje por persona, por dimensión y un índice general con semáforo. Los valores y rangos solo los ve el panel: no se envían a quien responde. Se aplican en Respuestas en cuanto se guardan, también a las respuestas ya recibidas, sin necesidad de publicar.')];
    if (servidorSinPuntuacion()) partes.push(avisoServidorPuntuacion());
    partes.push(h('div', { style: { marginBottom: '14px' } }, h('label', { class: 'sw' },
      h('input', { type: 'checkbox', checked: !!P.activo, onchange: function (e) { P.activo = e.target.checked; cambio(); pintarCuerpo(); } }), 'Calcular puntaje')));
    if (!P.activo) return h('div', { class: 'caja' }, partes);

    const n = d.secciones.reduce(function (a, s) { return a + s.preguntas.filter(function (q) { return FG.puntua(q); }).length; }, 0);
    const puntuables = d.secciones.reduce(function (a, s) { return a + s.preguntas.filter(function (q) { return FG.PUNTUABLES.indexOf(q.tipo) >= 0; }).length; }, 0);
    const idM = FG.uid('c');
    partes.push(h('div', { class: 'campo' }, h('label', { for: idM }, 'Cómo se combina'),
      h('select', { class: 'inp', id: idM, value: P.metodo || 'promedio', onchange: function (e) { P.metodo = e.target.value; cambio(); pintarCuerpo(); } },
        Object.keys(FG.METODOS).map(function (k) { return h('option', { value: k }, FG.METODOS[k].n); })),
      h('span', { class: 'ayuda' }, FG.METODOS[P.metodo || 'promedio'].d)));

    const filas = h('div', { class: 'rangos' }, P.rangos.map(function (r, i) {
      return h('div', { class: 'rango' },
        h('span', { class: 'nivel-punto nivel-' + (r.color || 'gris') }),
        h('label', { class: 'rango-desde' }, 'Desde', h('input', { class: 'inp', type: 'number', step: 'any', value: r.desde === undefined ? '' : r.desde, 'aria-label': 'Desde (nivel ' + (i + 1) + ')',
          oninput: function (e) { r.desde = e.target.value === '' ? '' : Number(e.target.value); cambio(); } })),
        h('input', { class: 'inp', value: r.etiqueta || '', maxlength: 40, placeholder: 'Nombre del nivel', 'aria-label': 'Nombre del nivel ' + (i + 1), oninput: function (e) { r.etiqueta = e.target.value; cambio(); } }),
        h('select', { class: 'inp', value: r.color || 'gris', 'aria-label': 'Color del nivel ' + (i + 1), onchange: function (e) { r.color = e.target.value; cambio(); pintarCuerpo(); } },
          Object.keys(FG.COLORES_NIVEL).map(function (k) { return h('option', { value: k }, FG.COLORES_NIVEL[k]); })),
        ico('cerrar', 'Quitar nivel', function () { P.rangos.splice(i, 1); cambio(); pintarCuerpo(); }));
    }));
    const plantilla = function (rangos) {
      const aplicar = function () { P.rangos = rangos; cambio(); pintarCuerpo(); };
      if (!P.rangos.length) { aplicar(); return; }
      confirmar('¿Reemplazar los niveles?', 'Se sustituyen los ' + P.rangos.length + ' niveles actuales.', 'Reemplazar').then(function (ok) { if (ok) aplicar(); });
    };
    partes.push(h('div', { class: 'campo' }, h('span', { class: 'etq' }, 'Niveles de interpretación'),
      h('span', { class: 'ayuda' }, 'Cada nivel aplica desde su valor hacia arriba, hasta el siguiente. El nivel más bajo también cubre lo que quede por debajo.'),
      P.rangos.length ? filas : null,
      h('div', { class: 'fila pt-acc' },
        h('button', { class: 'lnk', onclick: function () { P.rangos.push({ desde: '', etiqueta: '', color: 'gris' }); cambio(); pintarCuerpo(); } }, '+ Agregar nivel'),
        h('button', { class: 'lnk', onclick: function () { plantilla([{ desde: 4.2, etiqueta: 'Verde', color: 'ok' }, { desde: 3.5, etiqueta: 'Amarillo', color: 'warn' }, { desde: 0, etiqueta: 'Rojo', color: 'bad' }]); } }, 'Semáforo escala 1–5'),
        h('button', { class: 'lnk', onclick: function () { plantilla([{ desde: 85, etiqueta: 'Verde', color: 'ok' }, { desde: 70, etiqueta: 'Amarillo', color: 'warn' }, { desde: 0, etiqueta: 'Rojo', color: 'bad' }]); } }, 'Semáforo en %'),
        h('button', { class: 'lnk', onclick: function () { plantilla([{ desde: 80, etiqueta: 'Aprobado', color: 'ok' }, { desde: 0, etiqueta: 'No aprobado', color: 'bad' }]); } }, 'Aprobado desde 80 %'))));
    partes.push(h('p', { class: n ? 'ayuda' : 'msg-aviso', style: { marginBottom: 0 } },
      n ? n + (n === 1 ? ' pregunta cuenta' : ' preguntas cuentan') + ' para el puntaje. ' : 'Todavía ninguna pregunta cuenta para el puntaje. ',
      puntuables ? 'En la pestaña ' : 'Agrega preguntas de opción, lista, sí/no, escala, calificación o cuadrícula de opción única. ',
      puntuables ? h('button', { class: 'lnk', onclick: function () { location.hash = '#/f/' + ed.id + '/preguntas'; } }, 'Preguntas') : null,
      puntuables ? ' abre cada una y activa «Cuenta para el puntaje» para darle valores, peso y dimensión.' : null));
    return h('div', { class: 'caja' }, partes);
  }

  /* ---------- Indicadores por área: configuración ---------- */
  function servidorSinIndicadores() { return !FG.DEMO && compararVersion(ed && ed.servidor, '1.2.0') < 0; }
  function avisoServidorIndicadores() {
    return h('div', { class: 'msg-aviso' }, h('b', {}, 'Falta actualizar el servidor. '),
      'El Apps Script instalado es ' + (ed.servidor ? 'la versión ' + ed.servidor : 'anterior a la 1.1.0') + ' y descarta esta configuración al guardar. ',
      'Pega el Codigo.gs nuevo (1.2.0) en Apps Script y publica una nueva versión de la misma implementación.');
  }
  function indicadoresDe(d) {
    const I = d.indicadores = d.indicadores || { activo: false, modo: 'seccion', pregunta: '', otra: '', minimo: 5, areas: {}, preguntas: {} };
    I.preguntas = I.preguntas || {}; I.areas = I.areas || {};
    return I;
  }
  /** Tipos de indicador que admite una pregunta. */
  function indicadoresPara(q) { return Object.keys(FG.INDICADORES).filter(function (k) { return FG.INDICADORES[k].tipos.indexOf(q.tipo) >= 0 && !(k === 'confianza' && ['escala_lineal', 'calificacion'].indexOf(q.tipo) >= 0 && Number(q.config && q.config.max) !== 10); }); }

  function cajaIndicadores() {
    const d = ed.def, I = indicadoresDe(d);
    const redibujar = function () { cambio(); pintarCuerpo(); };
    const detectar = function (todo) {
      const s = FG.sugerirIndicadores(d); let n = 0;
      if (todo) { I.modo = s.modo; I.pregunta = s.pregunta; I.preguntas = {}; }
      Object.keys(s.preguntas).forEach(function (id) { if (!I.preguntas[id]) { I.preguntas[id] = s.preguntas[id]; n++; } });
      return n;
    };
    const partes = [h('h2', {}, 'Indicadores por área'),
      h('p', { class: 'ayuda', style: { marginBottom: '12px' } }, 'Arma un tablero que compara áreas: índice de servicio, confianza, horas en riesgo, brecha de percepción y matriz de causa raíz. Es independiente de la puntuación, no se envía a quien responde y no necesita publicarse.')];
    if (servidorSinIndicadores()) partes.push(avisoServidorIndicadores());
    partes.push(h('div', { style: { marginBottom: '14px' } }, h('label', { class: 'sw' },
      h('input', { type: 'checkbox', checked: !!I.activo, onchange: function (e) {
        I.activo = e.target.checked;
        if (I.activo && !Object.keys(I.preguntas).length) { const n = detectar(true); aviso(n ? 'Se asignaron ' + n + ' preguntas de forma automática. Revísalas antes de usar el tablero.' : 'No se reconoció ninguna pregunta. Asígnalas a mano.', !n); }
        redibujar();
      } }), 'Mostrar el tablero en Respuestas')));
    if (!I.activo) return h('div', { class: 'caja' }, partes);

    // De dónde sale el área
    const todas = []; d.secciones.forEach(function (s) { s.preguntas.forEach(function (q) { todas.push(q); }); });
    const deArea = todas.filter(function (q) { return ['opcion_unica', 'lista', 'texto_corto'].indexOf(q.tipo) >= 0; });
    const idM = FG.uid('c'), idP = FG.uid('c'), idN = FG.uid('c'), idO = FG.uid('c');
    const selOtra = h('select', { class: 'inp', id: idO, onchange: function (e) { I.otra = e.target.value; ed.otra = null; cambio(); } }, h('option', { value: '' }, 'Ninguna'));
    const llenarOtra = function () {
      (ed.listaForms || []).filter(function (f) { return f.id !== ed.id; }).forEach(function (f) { selOtra.appendChild(h('option', { value: f.id }, f.titulo)); });
      if (I.otra && !(ed.listaForms || []).some(function (f) { return f.id === I.otra; })) selOtra.appendChild(h('option', { value: I.otra }, 'Formulario no disponible (' + I.otra + ')'));
      selOtra.value = I.otra || '';
    };
    if (ed.listaForms) llenarOtra();
    else llamar('formularios.listar', {}).then(function (l) { ed.listaForms = l; llenarOtra(); }).catch(function (e) { aviso(e.message, true); });
    partes.push(h('div', { class: 'fila', style: { alignItems: 'flex-start' } },
      h('div', { class: 'campo' }, h('label', { for: idM }, 'Cómo se sabe el área'),
        h('select', { class: 'inp', id: idM, value: I.modo, onchange: function (e) { I.modo = e.target.value; redibujar(); } },
          h('option', { value: 'seccion' }, 'Cada sección evalúa un área'), h('option', { value: 'pregunta' }, 'La persona elige el área en una pregunta'))),
      I.modo === 'pregunta' ? h('div', { class: 'campo' }, h('label', { for: idP }, 'Pregunta con el área'),
        h('select', { class: 'inp', id: idP, value: I.pregunta || '', onchange: function (e) { I.pregunta = e.target.value; redibujar(); } },
          h('option', { value: '' }, 'Elige la pregunta'), deArea.map(function (q) { return h('option', { value: q.id }, q.codigo + ' · ' + (q.titulo || 'Sin título').slice(0, 70)); }))) : null,
      h('div', { class: 'campo', style: { flex: '0 1 170px' } }, h('label', { for: idN }, 'Mínimo de respuestas'),
        h('input', { class: 'inp', id: idN, type: 'number', min: 1, max: 100, value: I.minimo || 5, onchange: function (e) { I.minimo = Math.max(1, Math.min(100, Math.floor(Number(e.target.value)) || 5)); e.target.value = I.minimo; cambio(); } }))),
      h('p', { class: 'ayuda', style: { margin: '0 0 12px' } }, 'Un área con menos respuestas que el mínimo aparece en el tablero sin sus resultados.'),
      h('div', { class: 'campo' }, h('label', { for: idO }, 'Cruzar con otra encuesta (opcional)'), selOtra,
        h('span', { class: 'ayuda' }, 'Une ambas por el nombre del área, que debe ser el mismo. La otra encuesta también necesita su tablero activado. Con esto salen la brecha y la matriz.')));
    if (I.modo === 'pregunta' && !todas.some(function (q) { return q.id === I.pregunta; })) partes.push(h('div', { class: 'msg-aviso' }, 'Elige la pregunta donde la persona indica el área; sin ella no se puede agrupar.'));

    // Asignación, por sección
    ed.indAbiertas = ed.indAbiertas || {};
    let asignadas = 0;
    const grupos = d.secciones.map(function (s, si) {
      const qs = s.preguntas.filter(function (q) { return indicadoresPara(q).length; });
      if (!qs.length) return null;
      const activas = qs.filter(function (q) { const c = I.preguntas[q.id]; return c && c.tipo !== 'ninguno' && FG.INDICADORES[c.tipo]; });
      asignadas += activas.length;
      const conArea = I.modo === 'seccion' && activas.some(function (q) { return ['conoce', 'apoyo'].indexOf(I.preguntas[q.id].tipo) < 0; });
      return h('details', { class: 'ind-sec', open: !!ed.indAbiertas[s.id], ontoggle: function (e) { ed.indAbiertas[s.id] = e.target.open; } },
        h('summary', {}, h('b', {}, (si + 1) + '. ' + FG.nombreSeccion(d, si)), h('small', {}, activas.length + ' de ' + qs.length + ' asignadas')),
        conArea ? h('label', { class: 'ind-area' }, 'Área que evalúa', h('input', { class: 'inp', value: I.areas[s.id] || '', maxlength: 80, placeholder: FG.nombreSeccion(d, si), 'aria-label': 'Área que evalúa la sección ' + (si + 1),
          oninput: function (e) { const v = e.target.value.trim(); if (v) I.areas[s.id] = v; else delete I.areas[s.id]; cambio(); } })) : null,
        qs.map(function (q) { return filaIndicador(q, I, redibujar); }));
    });
    partes.push(h('div', { class: 'fila', style: { justifyContent: 'space-between', margin: '6px 0 8px' } }, h('span', { class: 'etq' }, 'Qué mide cada pregunta · ' + asignadas + ' asignadas'),
      h('span', { class: 'fila', style: { gap: '16px' } },
        h('button', { class: 'lnk', onclick: function () { const n = detectar(false); aviso(n ? 'Se asignaron ' + n + ' preguntas más. Revísalas.' : 'No hay preguntas nuevas que reconocer.'); redibujar(); } }, 'Detectar las que faltan'),
        h('button', { class: 'lnk', onclick: async function () {
          if (!await confirmar('¿Detectar todo de nuevo?', 'Se reemplaza la asignación actual de todas las preguntas.', 'Detectar de nuevo')) return;
          const n = detectar(true); aviso(n + ' preguntas asignadas. Revísalas.'); redibujar();
        } }, 'Detectar todo de nuevo'))), grupos);
    partes.push(h('p', { class: 'ayuda', style: { margin: '12px 0 0' } }, 'La detección se guía por el tipo, el texto y el código de cada pregunta y puede equivocarse. '),
      h('p', { class: 'ayuda', style: { marginBottom: 0 } }, h('button', { class: 'lnk', onclick: function () { ed.vistaResp = 'indicadores'; location.hash = '#/f/' + ed.id + '/respuestas'; } }, 'Ver el tablero')));
    return h('div', { class: 'caja' }, partes);
  }

  function filaIndicador(q, I, redibujar) {
    const c = I.preguntas[q.id], T = c && FG.INDICADORES[c.tipo];
    const grupos = {}; indicadoresPara(q).forEach(function (k) { const g = FG.INDICADORES[k].g; (grupos[g] = grupos[g] || []).push(k); });
    const sel = h('select', { class: 'inp', value: T ? c.tipo : 'ninguno', 'aria-label': 'Indicador de ' + (q.titulo || q.codigo), onchange: function (e) {
      I.preguntas[q.id] = { tipo: e.target.value }; redibujar();
    } }, h('option', { value: 'ninguno' }, '— Ninguno —'), Object.keys(grupos).map(function (g) { return h('optgroup', { label: g }, grupos[g].map(function (k) { return h('option', { value: k }, FG.INDICADORES[k].n); })); }));
    let extra = null;
    if (T && T.forma === 'opcion') {
      const lista = q.tipo === 'si_no' ? [{ id: 'si', texto: 'Sí' }, { id: 'no', texto: 'No' }] : q.opciones;
      extra = h('label', { class: 'ind-extra' }, 'Opción que cuenta', h('select', { class: 'inp', value: (c.opciones || [])[0] || '', onchange: function (e) { c.opciones = e.target.value ? [e.target.value] : []; redibujar(); } },
        h('option', { value: '' }, 'Elige una opción'), lista.map(function (o) { return h('option', { value: o.id }, o.texto); })));
      if (!(c.opciones || []).some(function (id) { return lista.some(function (o) { return o.id === id; }); })) extra.classList.add('ind-falta');
    } else if (T && T.forma === 'escala') {
      const ops = ['escala_lineal', 'calificacion'].indexOf(q.tipo) >= 0 ? null : FG.opcionesEscala(q);
      const mejor = ops ? (ops.length ? (c.inv ? ops[0] : ops[ops.length - 1]).texto : '') : (c.inv ? 'el número más bajo' : 'el número más alto');
      extra = h('div', { class: 'ind-extra' },
        h('span', {}, 'Mejor respuesta: ', h('b', {}, mejor || '—')),
        h('button', { class: 'lnk', onclick: function () { if (c.inv) delete c.inv; else c.inv = true; redibujar(); } }, 'Invertir'),
        q.tipo === 'cuadricula_unica' ? h('details', { class: 'ind-inv' }, h('summary', {}, 'Reactivos invertidos' + ((c.filasInv || []).length ? ' (' + c.filasInv.length + ')' : '')),
          h('span', { class: 'ayuda' }, 'Marca los redactados en negativo.'),
          q.filas.map(function (f) { return h('label', {}, h('input', { type: 'checkbox', checked: (c.filasInv || []).indexOf(f.id) >= 0, onchange: function (e) {
            c.filasInv = (c.filasInv || []).filter(function (x) { return x !== f.id; }); if (e.target.checked) c.filasInv.push(f.id); cambio(); } }), f.texto); })) : null);
    }
    return h('div', { class: 'ind-fila' + (T ? ' on' : '') }, h('div', { class: 'ind-q' }, h('small', {}, q.codigo), h('span', {}, q.titulo || 'Sin título')), sel, extra);
  }

  function editorPregunta(s, si, q, qi) {
    const d = ed.def;
    const c = q.config;
    const esInfo = q.tipo === 'texto_info';
    const tituloTa = h('textarea', { class: 'inp', id: 't-' + q.id, 'data-auto': '', rows: 1, value: q.titulo, placeholder: esInfo ? 'Título (opcional)' : 'Pregunta', 'aria-label': 'Texto de la pregunta',
      oninput: function (e) { q.titulo = e.target.value; autoAlto(e.target); cambio(); } });
    const cambiarTipo = function (tipo) {
      if (!tipo || tipo === q.tipo) return;
      const n = FG.nuevaPregunta(tipo, q.codigo);
      n.id = q.id; n.titulo = q.titulo; n.ayuda = q.ayuda; n.obligatoria = tipo === 'texto_info' ? false : q.obligatoria; n.imagen = q.imagen;
      const conOpc = ['opcion_unica', 'casillas', 'lista'];
      if (conOpc.indexOf(tipo) >= 0 && conOpc.indexOf(q.tipo) >= 0) n.opciones = q.opciones;
      if (tipo.indexOf('cuadricula') === 0 && q.tipo.indexOf('cuadricula') === 0) { n.filas = q.filas; n.columnas = q.columnas; }
      if (q.puntaje && FG.PUNTUABLES.indexOf(tipo) >= 0) n.puntaje = q.puntaje;
      s.preguntas[qi] = n; cambio(); pintarCuerpo();
    };
    const cuerpo = [];
    cuerpo.push(h('div', { class: 'ec-cab' }, tituloTa, selectTipo(q.tipo, cambiarTipo, { 'aria-label': 'Tipo de pregunta' })));
    cuerpo.push(h('textarea', { class: 'inp-linea', 'data-auto': '', rows: 1, value: q.ayuda, placeholder: esInfo ? 'Texto' : 'Texto de ayuda (opcional)', 'aria-label': 'Texto de ayuda', style: { marginTop: '6px' },
      oninput: function (e) { q.ayuda = e.target.value; autoAlto(e.target); cambio(); } }));
    cuerpo.push(h('div', { style: { marginTop: '10px' } }, selectorImagen(q.imagen, function (v) { q.imagen = v; }, { max: 1200, texto: 'Imagen' })));

    // Cuerpo según el tipo
    switch (q.tipo) {
      case 'opcion_unica': case 'casillas': case 'lista':
        cuerpo.push(editorLista(q, 'opciones', q.tipo === 'casillas' ? '☐' : q.tipo === 'lista' ? '#' : '○', si));
        break;
      case 'cuadricula_unica': case 'cuadricula_casillas':
        cuerpo.push(h('div', { class: 'cols2' },
          h('div', {}, h('div', { class: 'etq' }, 'Filas (lo que se evalúa)'), editorLista(q, 'filas', '—', si)),
          h('div', {}, h('div', { class: 'etq' }, 'Columnas (opciones de respuesta)'), editorLista(q, 'columnas', q.tipo === 'cuadricula_unica' ? '○' : '☐', si))));
        break;
      case 'escala_lineal':
        cuerpo.push(h('div', { class: 'config' },
          campoSel('Desde', c.min === 0 ? 0 : (c.min || 1), [0, 1], function (v) { c.min = Number(v); }),
          campoSel('Hasta', c.max || 5, [2, 3, 4, 5, 6, 7, 8, 9, 10], function (v) { c.max = Number(v); }),
          campoTxt('Etiqueta inicial', c.etiquetaMin, function (v) { c.etiquetaMin = v; }, 'Ej. Nada probable'),
          campoTxt('Etiqueta final', c.etiquetaMax, function (v) { c.etiquetaMax = v; }, 'Ej. Muy probable')));
        break;
      case 'calificacion':
        cuerpo.push(h('div', { class: 'config' },
          campoSel('Niveles', c.max || 5, [3, 4, 5, 6, 7, 8, 9, 10], function (v) { c.max = Number(v); }),
          campoSel('Ícono', c.icono || 'estrella', [['estrella', 'Estrellas'], ['corazon', 'Corazones'], ['pulgar', 'Pulgares'], ['cara', 'Caritas']], function (v) { c.icono = v; })));
        break;
      case 'numero':
        cuerpo.push(h('div', { class: 'config' },
          campoTxt('Mínimo', c.min, function (v) { c.min = v === '' ? '' : Number(v); }, 'Sin límite', 'number'),
          campoTxt('Máximo', c.max, function (v) { c.max = v === '' ? '' : Number(v); }, 'Sin límite', 'number')));
        break;
      case 'archivo':
        cuerpo.push(h('div', { class: 'config' },
          h('div', { class: 'campo', style: { flexBasis: '100%' } }, h('span', { class: 'etq' }, 'Tipos permitidos (si no marcas ninguno, se acepta cualquier documento)'),
            h('div', { class: 'fila' }, Object.keys(FG.GRUPOS_ARCHIVO).map(function (k) {
              return h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: (c.tipos || []).indexOf(k) >= 0, onchange: function (e) {
                c.tipos = (c.tipos || []).filter(function (x) { return x !== k; }); if (e.target.checked) c.tipos.push(k); cambio();
              } }), FG.GRUPOS_ARCHIVO[k]);
            }))),
          campoSel('Máximo de archivos', c.maxArchivos || 1, [1, 2, 3, 4, 5, 10], function (v) { c.maxArchivos = Number(v); }),
          campoSel('Tamaño máximo', c.maxMB || 10, [[1, '1 MB'], [5, '5 MB'], [10, '10 MB']], function (v) { c.maxMB = Number(v); })));
        cuerpo.push(h('p', { class: 'ayuda', style: { marginTop: '8px' } }, 'Los archivos se guardan en Google Drive, en la carpeta del formulario, y en la hoja queda el enlace. Quien responde no necesita cuenta de Google.'));
        break;
      case 'foto':
        cuerpo.push(h('div', { class: 'config' },
          campoSel('Máximo de fotos', c.maxArchivos || 3, [1, 2, 3, 4, 5], function (v) { c.maxArchivos = Number(v); }),
          h('label', { class: 'sw' }, h('input', { type: 'checkbox', checked: !!c.soloCamara, onchange: function (e) { c.soloCamara = e.target.checked; cambio(); } }), 'Solo cámara (sin galería)')));
        cuerpo.push(h('p', { class: 'ayuda', style: { marginTop: '8px' } }, 'Las fotos se reducen a 1600 px antes de enviarse para que suban rápido con datos móviles. «Solo cámara» depende del navegador: algunos permiten elegir de la galería de todos modos.'));
        break;
      case 'si_no': {
        const ok = FG.correctas(q) || [];
        cuerpo.push(h('div', { class: 'fila sn-ok' }, h('span', { class: 'etq' }, 'Respuesta correcta'),
          [['si', 'Sí'], ['no', 'No']].map(function (x) {
            const on = ok.indexOf(x[0]) >= 0;
            return h('button', { class: 'btn btn-sec btn-chico' + (on ? ' sn-on' : ''), type: 'button', 'aria-pressed': String(on), onclick: function () { marcarCorrecta(q, x[0]); } }, (on ? '✓ ' : '') + x[1]);
          }),
          h('span', { class: 'ayuda' }, 'Opcional, para exámenes. Clic de nuevo para quitarla.')));
        break;
      }
      case 'texto_info':
        cuerpo.push(h('div', { class: 'config' }, campoTxt('Video de YouTube (opcional)', c.video, function (v) { c.video = v.trim(); }, 'https://www.youtube.com/watch?v=…')));
        break;
    }

    // Interruptores de comportamiento
    const extras = [];
    if (q.tipo === 'opcion_unica' || q.tipo === 'casillas') {
      extras.push(h('label', { class: 'sw' }, h('input', { type: 'checkbox', checked: !!c.aleatorio, onchange: function (e) { c.aleatorio = e.target.checked; cambio(); } }), 'Orden aleatorio'));
    }
    if (q.tipo === 'opcion_unica' || q.tipo === 'lista') {
      extras.push(h('label', { class: 'sw', title: d.secciones.length < 2 ? 'Agrega otra sección para usar saltos' : '' },
        h('input', { type: 'checkbox', checked: !!c.saltos, disabled: d.secciones.length < 2 && !c.saltos, onchange: function (e) { c.saltos = e.target.checked; cambio(); pintarCuerpo(); } }), 'Ir a una sección según la respuesta'));
    }
    if (q.tipo === 'casillas') {
      extras.push(h('span', { class: 'fila', style: { gap: '6px', fontSize: '13px' } }, 'Elegir entre',
        h('input', { class: 'inp', type: 'number', min: 0, style: { width: '64px', padding: '4px 6px' }, value: c.min || '', placeholder: '0', 'aria-label': 'Mínimo', oninput: function (e) { c.min = e.target.value === '' ? '' : Number(e.target.value); cambio(); } }), 'y',
        h('input', { class: 'inp', type: 'number', min: 1, style: { width: '64px', padding: '4px 6px' }, value: c.max || '', placeholder: 'todas', 'aria-label': 'Máximo', oninput: function (e) { c.max = e.target.value === '' ? '' : Number(e.target.value); cambio(); } })));
    }
    if (q.tipo.indexOf('cuadricula') === 0) {
      extras.push(h('label', { class: 'sw' }, h('input', { type: 'checkbox', checked: c.todasFilas !== false, onchange: function (e) { c.todasFilas = e.target.checked; cambio(); } }), 'Si es obligatoria, exigir todas las filas'));
    }
    if (extras.length) cuerpo.push(h('div', { class: 'fila', style: { marginTop: '14px', gap: '20px' } }, extras));
    if (puntuacionActiva() && FG.PUNTUABLES.indexOf(q.tipo) >= 0) cuerpo.push(bloquePuntaje(q));

    // Pie
    const codigo = h('input', { class: 'inp', value: q.codigo, 'aria-label': 'Código de columna', maxlength: 30, title: 'Nombre de la columna en la hoja de respuestas',
      oninput: function (e) { e.target.value = e.target.value.replace(/[^A-Za-z0-9_]/g, ''); },
      onchange: function (e) {
        const v = e.target.value;
        if (!v || codigoUsado(v, q)) { aviso(!v ? 'El código no puede quedar vacío.' : 'Ya hay otra pregunta con el código ' + v + '.', true); e.target.value = q.codigo; return; }
        if (ed.resumen.version && v !== q.codigo) aviso('Al publicar, las respuestas nuevas de esta pregunta irán en la columna ' + v + '.');
        q.codigo = v; cambio();
      } });
    cuerpo.push(h('div', { class: 'ec-pie' },
      !esInfo ? h('label', { class: 'codigo' }, h('span', { class: 'etq' }, 'Columna'), codigo) : h('span', { class: 'codigo' }),
      ico('arriba', 'Subir', function () { moverPregunta(si, qi, -1); }, { disabled: si === 0 && qi === 0 }),
      ico('abajo', 'Bajar', function () { moverPregunta(si, qi, 1); }, { disabled: si === d.secciones.length - 1 && qi === s.preguntas.length - 1 }),
      ico('copiar', 'Duplicar', function () {
        const n = clonar(q); n.id = FG.uid('q'); n.codigo = siguienteCodigo();
        s.preguntas.splice(qi + 1, 0, n); ed.sel = n.id; cambio(); pintarCuerpo('#t-' + n.id);
      }),
      ico('borrar', 'Eliminar', async function () {
        if (ed.resumen.version && !esInfo) {
          const ok = await confirmar('¿Eliminar la pregunta?', 'Las respuestas que ya se recibieron se conservan en la hoja; solo dejará de preguntarse cuando publiques los cambios.', 'Eliminar', true);
          if (!ok) return;
        }
        s.preguntas.splice(qi, 1); ed.sel = null; cambio(); pintarCuerpo();
      }),
      !esInfo ? h('span', { class: 'sep' }) : null,
      !esInfo ? h('label', { class: 'sw' }, 'Obligatoria', h('input', { type: 'checkbox', checked: q.obligatoria, onchange: function (e) { q.obligatoria = e.target.checked; cambio(); } })) : null));

    return h('div', { class: 'ec ec-q sel', id: 'q-' + q.id }, h('div', { class: 'ec-c' }, cuerpo));
  }

  function moverPregunta(si, qi, delta) {
    const secs = ed.def.secciones;
    const s = secs[si];
    const j = qi + delta;
    if (j >= 0 && j < s.preguntas.length) mover(s.preguntas, qi, delta);
    else if (delta < 0 && si > 0) secs[si - 1].preguntas.push(s.preguntas.splice(qi, 1)[0]);
    else if (delta > 0 && si < secs.length - 1) secs[si + 1].preguntas.unshift(s.preguntas.splice(qi, 1)[0]);
    cambio(); pintarCuerpo();
  }

  function editorLista(q, clave, marcaTxt, si) {
    const lista = q[clave];
    const pref = clave === 'opciones' ? 'o' : clave === 'filas' ? 'f' : 'c';
    const enCorrecta = clave === 'opciones' && !!FG.correctas(q);
    // En modo respuesta correcta, una opción nueva vale 0 (incorrecta) para no romper la clave.
    const nuevoId = function () {
      let i = lista.length + 1; while (lista.some(function (x) { return x.id === pref + i; })) i++;
      if (enCorrecta) q.puntaje.valores[pref + i] = 0;
      return pref + i;
    };
    const nombre = clave === 'opciones' ? 'Opción' : clave === 'filas' ? 'Fila' : 'Columna';
    const cont = h('div', { class: 'ops' });
    lista.forEach(function (o, i) {
      cont.appendChild(h('div', { class: 'op' },
        h('span', { class: 'marca-op' }, marcaTxt === '#' ? (i + 1) + '.' : marcaTxt),
        h('input', { class: 'inp-linea', id: 'op-' + q.id + '-' + clave + '-' + i, value: o.texto, 'aria-label': nombre + ' ' + (i + 1), maxlength: 500,
          oninput: function (e) { o.texto = e.target.value; cambio(); },
          onkeydown: function (e) {
            if (e.key === 'Enter') { e.preventDefault(); lista.splice(i + 1, 0, { id: nuevoId(), texto: '' }); cambio(); pintarCuerpo('#op-' + q.id + '-' + clave + '-' + (i + 1)); }
          } }),
        clave === 'opciones' && q.config.saltos ? h('select', { class: 'inp', value: o.irA || '', 'aria-label': 'Destino de ' + o.texto, onchange: function (e) { o.irA = e.target.value; cambio(); } }, destinosSeccion(si, true, o.irA)) : null,
        clave === 'opciones' ? botonCorrecta(q, o.id, o.texto) : null,
        ico('arriba', 'Subir', function () { mover(lista, i, -1); cambio(); pintarCuerpo(); }, { disabled: i === 0 }),
        ico('cerrar', 'Quitar', function () { lista.splice(i, 1); if (q.puntaje && q.puntaje.valores) delete q.puntaje.valores[o.id]; cambio(); pintarCuerpo(); }, { disabled: lista.length <= 1 })));
    });
    const agregar = h('div', { class: 'op-agregar' },
      h('button', { class: 'lnk', onclick: function () { lista.push({ id: nuevoId(), texto: nombre + ' ' + (lista.length + 1) }); cambio(); pintarCuerpo('#op-' + q.id + '-' + clave + '-' + (lista.length - 1)); } }, '+ Agregar ' + nombre.toLowerCase()),
      (clave === 'opciones' && q.tipo !== 'lista') ? h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !!q.config.otro, onchange: function (e) { q.config.otro = e.target.checked; cambio(); } }), 'Incluir «Otro» con texto libre') : null,
      h('button', { class: 'lnk', onclick: function () { pegarVarias(q, clave, nombre); } }, 'Pegar varias'));
    return h('div', {}, cont, agregar);
  }

  function pegarVarias(q, clave, nombre) {
    let cerrar;
    const ta = h('textarea', { class: 'inp', rows: 10, placeholder: 'Una por renglón. Puedes copiar una columna de Excel.' });
    const reemplazar = h('input', { type: 'checkbox', checked: true });
    cerrar = abrirModal([h('h2', {}, 'Pegar ' + nombre.toLowerCase() + 's'), ta, h('label', { class: 'chk', style: { marginTop: '10px' } }, reemplazar, 'Reemplazar las actuales')],
      [h('button', { class: 'btn btn-sec', onclick: function () { cerrar(); } }, 'Cancelar'),
        h('button', { class: 'btn', onclick: function () {
          const textos = ta.value.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 500);
          if (!textos.length) { cerrar(); return; }
          const pref = clave === 'opciones' ? 'o' : clave === 'filas' ? 'f' : 'c';
          const base = reemplazar.checked ? [] : q[clave];
          const usados = {}; base.forEach(function (x) { usados[x.id] = true; });
          let n = 1;
          const nuevas = textos.map(function (t) { while (usados[pref + n]) n++; usados[pref + n] = true; return { id: pref + n, texto: t }; });
          const habiaCorrecta = clave === 'opciones' && FG.correctas(q);
          q[clave] = base.concat(nuevas);
          if (habiaCorrecta && reemplazar.checked) { q.puntaje.incluir = false; q.puntaje.valores = {}; aviso('Se reemplazaron las opciones: marca de nuevo la respuesta correcta con ✓.'); }
          else if (habiaCorrecta) nuevas.forEach(function (o) { q.puntaje.valores[o.id] = 0; });
          cerrar(); cambio(); pintarCuerpo();
        } }, 'Agregar')]);
  }

  function campoSel(etq, valor, opciones, fn) {
    const id = FG.uid('c');
    return h('div', { class: 'campo' }, h('label', { for: id }, etq),
      h('select', { class: 'inp', id: id, value: String(valor), onchange: function (e) { fn(e.target.value); cambio(); if (ed.tab === 'preguntas') pintarCuerpo(); } },
        opciones.map(function (o) { const v = Array.isArray(o) ? o[0] : o; return h('option', { value: String(v) }, Array.isArray(o) ? o[1] : String(o)); })));
  }
  function campoTxt(etq, valor, fn, ph, tipo) {
    const id = FG.uid('c');
    return h('div', { class: 'campo' }, h('label', { for: id }, etq),
      h('input', { class: 'inp', id: id, type: tipo || 'text', value: valor == null ? '' : valor, placeholder: ph || '', oninput: function (e) { fn(e.target.value); cambio(); } }));
  }

  /* ---------- pestaña Diseño ---------- */
  function tabDiseno() {
    const T = ed.def.tema;
    FG.cargarFuentes(FG.FUENTES);
    const marcoVista = h('div', { class: 'diseno-prev-marco' + (ed.movil ? ' movil' : '') });
    let tVista = null;
    ed.refrescarVista = function () {
      clearTimeout(tVista);
      tVista = setTimeout(function () { FG.renderizar(marcoVista, clonar(ed.def), { vista: true, marca: MARCA }); }, 120);
    };
    const set = function (k, v, repintar) { T[k] = v; if (['primario', 'fondo', 'fondo2', 'tarjeta', 'texto', 'fuenteTitulos', 'fuenteTexto', 'esquinas', 'tipoFondo'].indexOf(k) >= 0) T.preset = ''; cambio(); if (repintar) pintarCuerpo(); };
    const seg = function (k, ops) {
      return h('div', { class: 'seg', role: 'group' }, ops.map(function (o) {
        return h('button', { type: 'button', class: T[k] === o[0] ? 'on' : '', 'aria-pressed': String(T[k] === o[0]), onclick: function () { set(k, o[0], true); } }, o[1]);
      }));
    };
    const color = function (k, etq) {
      const hex = h('input', { class: 'inp', value: T[k], maxlength: 7, 'aria-label': etq + ' (hexadecimal)',
        onchange: function (e) { const v = e.target.value.trim(); if (/^#[0-9a-fA-F]{6}$/.test(v)) { set(k, v.toUpperCase(), true); } else { e.target.value = T[k]; aviso('Escribe el color como #RRGGBB.', true); } } });
      const pick = h('input', { type: 'color', value: T[k], 'aria-label': etq, oninput: function (e) { T[k] = e.target.value.toUpperCase(); T.preset = ''; hex.value = T[k]; cambio(); }, onchange: function () { pintarCuerpo(); } });
      return h('div', { class: 'campo' }, h('label', {}, etq), h('div', { class: 'color' }, pick, hex));
    };
    const fuente = function (k, etq) {
      return h('div', { class: 'campo' }, h('label', {}, etq),
        h('select', { class: 'inp', value: T[k], onchange: function (e) { set(k, e.target.value, true); } }, FG.FUENTES.map(function (f) { return h('option', { value: f }, f); })),
        h('div', { class: 'fuente-muestra', style: { fontFamily: '"' + T[k] + '", sans-serif', fontWeight: k === 'fuenteTitulos' ? 700 : 400 } }, k === 'fuenteTitulos' ? 'Encuesta de servicio' : 'Tu opinión nos ayuda a mejorar.'));
    };
    const alertas = [];
    if (FG.contraste(T.texto, T.tarjeta) < 4.5) alertas.push('El color de texto se lee mal sobre el color de tarjeta (contraste ' + FG.contraste(T.texto, T.tarjeta).toFixed(1) + ':1; se recomienda 4.5:1 o más).');
    if (FG.contraste(T.primario, T.tarjeta) < 3) alertas.push('El color principal se confunde con la tarjeta; en las preguntas se usará el color de texto para resaltar.');

    const ctrl = h('div', { class: 'diseno-ctrl' },
      h('div', { class: 'grupo' }, h('h3', {}, 'Temas'),
        h('div', { class: 'temas' }, FG.TEMAS.map(function (t) {
          return h('button', { type: 'button', class: 'tema' + (T.preset === t.id ? ' on' : ''), title: t.n,
            onclick: function () {
              ['primario', 'fondo', 'fondo2', 'tarjeta', 'texto', 'tipoFondo', 'fuenteTitulos', 'fuenteTexto', 'esquinas'].forEach(function (k) { T[k] = t[k]; });
              T.preset = t.id; cambio(); pintarCuerpo();
            } },
            h('div', { class: 'tema-m', style: { background: t.tipoFondo === 'degradado' ? 'linear-gradient(160deg,' + t.fondo + ',' + t.fondo2 + ')' : t.fondo } },
              h('i', { style: { background: t.tarjeta, borderTopColor: t.primario } })),
            h('small', { style: { fontFamily: '"' + t.fuenteTitulos + '", sans-serif' } }, t.n));
        }))),
      h('div', { class: 'grupo' }, h('h3', {}, 'Encabezado'),
        h('div', { class: 'campo' }, h('label', {}, 'Imagen de encabezado'), selectorImagen(T.imagenEncabezado, function (v) { T.imagenEncabezado = v; }, { max: 1600, texto: 'Subir imagen', nota: 'Ideal 1600 × 400 px' })),
        FG.esImagen(T.imagenEncabezado) ? h('div', { class: 'campo' }, h('label', {}, 'Altura'), seg('altoEncabezado', [['bajo', 'Baja'], ['medio', 'Media'], ['alto', 'Alta']])) : null,
        h('div', { class: 'campo' }, h('label', {}, 'Logo'), selectorImagen(T.logo, function (v) { T.logo = v; }, { max: 500, formato: 'image/png', texto: 'Subir logo', nota: 'PNG con fondo transparente' })),
        FG.esImagen(T.logo) ? h('div', { class: 'campo' }, h('label', {}, 'Posición del logo'), seg('posLogo', [['izquierda', 'Izquierda'], ['centro', 'Centro']])) : null),
      h('div', { class: 'grupo' }, h('h3', {}, 'Colores'),
        h('div', { class: 'colores' }, color('primario', 'Principal'), color('tarjeta', 'Tarjetas'), color('texto', 'Texto'), color('fondo', T.tipoFondo === 'degradado' ? 'Fondo (inicio)' : 'Fondo'),
          T.tipoFondo === 'degradado' ? color('fondo2', 'Fondo (final)') : null),
        alertas.map(function (a) { return h('div', { class: 'alerta-contraste' }, a); }),
        h('p', { class: 'ayuda', style: { marginTop: '8px' } }, 'El texto de los botones se ajusta solo (blanco u oscuro) para que siempre se lea.')),
      h('div', { class: 'grupo' }, h('h3', {}, 'Fondo de la página'),
        h('div', { class: 'campo' }, seg('tipoFondo', [['solido', 'Color sólido'], ['degradado', 'Degradado'], ['imagen', 'Imagen']])),
        T.tipoFondo === 'imagen' ? h('div', {},
          selectorImagen(T.imagenFondo, function (v) { T.imagenFondo = v; }, { max: 1920, calidad: 0.75, texto: 'Subir imagen de fondo' }),
          h('div', { class: 'campo', style: { marginTop: '12px' } }, h('label', {}, 'Oscurecer imagen: ' + T.oscurecer + '%'),
            h('input', { type: 'range', min: 0, max: 80, step: 5, value: T.oscurecer, oninput: function (e) { T.oscurecer = Number(e.target.value); e.target.previousSibling.textContent = 'Oscurecer imagen: ' + T.oscurecer + '%'; cambio(); } }))) : null),
      h('div', { class: 'grupo' }, h('h3', {}, 'Tipografía'),
        fuente('fuenteTitulos', 'Letra de títulos'), fuente('fuenteTexto', 'Letra del texto'),
        h('div', { class: 'campo' }, h('label', {}, 'Tamaño'), seg('tamano', [['chico', 'Chico'], ['normal', 'Normal'], ['grande', 'Grande']]))),
      h('div', { class: 'grupo' }, h('h3', {}, 'Forma'),
        h('div', { class: 'campo' }, h('label', {}, 'Esquinas'), seg('esquinas', [['rectas', 'Rectas'], ['suaves', 'Suaves'], ['redondas', 'Redondas']])),
        h('div', { class: 'campo' }, h('label', {}, 'Ancho'), seg('ancho', [['angosto', 'Angosto'], ['normal', 'Normal'], ['ancho', 'Amplio']])),
        h('div', { class: 'campo' }, h('label', {}, 'Alineación del encabezado'), seg('alineacion', [['izquierda', 'Izquierda'], ['centro', 'Centrada']])),
        h('div', { class: 'campo' }, h('label', {}, 'Estilo de opciones'), seg('estiloOpciones', [['lista', 'Lista'], ['botones', 'Botones']]))),
      h('div', { class: 'grupo' }, h('h3', {}, 'Textos de los botones'),
        h('div', { class: 'colores' },
          campoTxt('Siguiente', T.txtSiguiente, function (v) { T.txtSiguiente = v.slice(0, 30); }, 'Siguiente'),
          campoTxt('Anterior', T.txtAnterior, function (v) { T.txtAnterior = v.slice(0, 30); }, 'Anterior'),
          campoTxt('Enviar', T.txtEnviar, function (v) { T.txtEnviar = v.slice(0, 30); }, 'Enviar'))),
      h('div', { class: 'grupo' }, h('h3', {}, 'Pantalla de agradecimiento'),
        selectorImagen(T.imagenFinal, function (v) { T.imagenFinal = v; }, { max: 1200, texto: 'Imagen de agradecimiento' }),
        h('p', { class: 'ayuda', style: { marginTop: '8px' } }, 'El mensaje se escribe en la pestaña Ajustes. Las imágenes de cada sección o pregunta se agregan en Preguntas.')));

    const prev = h('div', { class: 'diseno-prev' },
      h('div', { class: 'diseno-prev-barra' },
        h('div', { class: 'seg' },
          h('button', { type: 'button', class: ed.movil ? '' : 'on', onclick: function () { ed.movil = false; marcoVista.classList.remove('movil'); this.classList.add('on'); this.nextSibling.classList.remove('on'); } }, 'Computadora'),
          h('button', { type: 'button', class: ed.movil ? 'on' : '', onclick: function () { ed.movil = true; marcoVista.classList.add('movil'); this.classList.add('on'); this.previousSibling.classList.remove('on'); } }, 'Celular'))),
      marcoVista);
    FG.renderizar(marcoVista, clonar(ed.def), { vista: true, marca: MARCA });
    return h('div', { class: 'diseno' }, ctrl, prev);
  }

  /* ---------- pestaña Ajustes ---------- */
  function tabAjustes() {
    const a = ed.def.ajustes;
    const sw = function (k, etq, ayuda) {
      return h('div', { style: { marginBottom: '14px' } }, h('label', { class: 'sw' }, h('input', { type: 'checkbox', checked: !!a[k], onchange: function (e) { a[k] = e.target.checked; cambio(); } }), etq),
        ayuda ? h('div', { class: 'ayuda', style: { paddingLeft: '42px' } }, ayuda) : null);
    };
    const fechaHora = function (k, etq) {
      const id = FG.uid('c');
      return h('div', { class: 'campo' }, h('label', { for: id }, etq),
        h('input', { class: 'inp', id: id, type: 'datetime-local', value: a[k] || '', onchange: function (e) { a[k] = e.target.value; cambio(); } }));
    };
    return h('div', { class: 'lienzo' },
      h('div', { class: 'caja' }, h('h2', {}, 'Presentación'),
        sw('mostrarProgreso', 'Mostrar barra de avance', 'Solo aparece si el formulario tiene más de una sección.'),
        sw('numerarPreguntas', 'Numerar las preguntas'),
        sw('otraRespuesta', 'Mostrar «Enviar otra respuesta» al terminar', 'Desactívalo en encuestas de una sola respuesta por persona. No impide responder de nuevo si se vuelve a abrir el enlace.')),
      h('div', { class: 'caja' }, h('h2', {}, 'Al terminar'),
        h('div', { class: 'campo' }, h('label', { for: 'mf' }, 'Mensaje de agradecimiento'),
          h('textarea', { class: 'inp', id: 'mf', rows: 3, value: a.mensajeFinal, placeholder: '¡Gracias! Tu respuesta se registró.', oninput: function (e) { a.mensajeFinal = e.target.value; cambio(); } }))),
      h('div', { class: 'caja' }, h('h2', {}, 'Disponibilidad'),
        h('p', { class: 'ayuda', style: { marginBottom: '12px' } }, 'Opcional. Fuera de estas fechas el enlace muestra un aviso en lugar del formulario. Hora del centro de México.'),
        h('div', { class: 'fila' }, fechaHora('apertura', 'Abre el'), fechaHora('cierre', 'Cierra el')),
        h('div', { class: 'fila' },
          h('div', { class: 'campo' }, h('label', { for: 'lr' }, 'Límite de respuestas'),
            h('input', { class: 'inp', id: 'lr', type: 'number', min: 0, value: a.limiteRespuestas || '', placeholder: 'Sin límite', oninput: function (e) { a.limiteRespuestas = Math.max(0, Math.floor(Number(e.target.value) || 0)); cambio(); } }))),
        h('div', { class: 'campo' }, h('label', { for: 'mc' }, 'Mensaje cuando está cerrado'),
          h('input', { class: 'inp', id: 'mc', value: a.mensajeCerrado, placeholder: 'Este formulario ya no acepta respuestas.', maxlength: 500, oninput: function (e) { a.mensajeCerrado = e.target.value; cambio(); } }))),
      cajaPuntuacion(),
      cajaIndicadores(),
      h('p', { class: 'ayuda' }, 'Los ajustes, igual que las preguntas y el diseño, se aplican al enlace cuando pulsas «Publicar cambios». La puntuación y los indicadores son la excepción: no necesitan publicarse.'));
  }

  /* ---------- pestaña Compartir ---------- */
  function tabCompartir() {
    const r = ed.resumen;
    if (!r.version) {
      return h('div', { class: 'lienzo' }, h('div', { class: 'caja vacio' }, h('h2', {}, 'Todavía no está publicado'),
        h('p', {}, 'Publica el formulario para obtener su enlace y su código QR.'),
        puede('editor') ? h('button', { class: 'btn', onclick: publicar }, 'Publicar ahora') : null));
    }
    const url = FG.urlFormulario(ed.id);
    const urlInp = h('input', { class: 'inp', value: url, readonly: true, 'aria-label': 'Enlace del formulario', onclick: function (e) { e.target.select(); } });
    const copiar = function (texto, msg) {
      (navigator.clipboard ? navigator.clipboard.writeText(texto) : Promise.reject()).then(function () { aviso(msg || 'Copiado.'); })
        .catch(function () { urlInp.select(); aviso('Selecciona el texto y cópialo con Ctrl+C.', true); });
    };
    const canvas = h('canvas', { width: 1, height: 1, 'aria-label': 'Código QR del formulario', role: 'img' });
    const tamQR = h('select', { class: 'inp', style: { width: 'auto' }, 'aria-label': 'Tamaño de descarga' },
      h('option', { value: '600' }, '600 px (pantalla)'), h('option', { value: '1200' }, '1200 px (impresión)'), h('option', { value: '2400' }, '2400 px (lona o cartel)'));
    const pintarQR = function (px, destino) {
      const qr = window.qrcode(0, 'M'); qr.addData(url); qr.make();
      const n = qr.getModuleCount(), margen = 4, celda = Math.max(1, Math.floor(px / (n + margen * 2)));
      const lado = celda * (n + margen * 2);
      destino.width = lado; destino.height = lado;
      const ctx = destino.getContext('2d');
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, lado, lado); ctx.fillStyle = '#000000';
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) ctx.fillRect((x + margen) * celda, (y + margen) * celda, celda, celda);
    };
    cargarScript('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js').then(function () { pintarQR(440, canvas); }).catch(function (e) { canvas.replaceWith(h('div', { class: 'msg-error' }, e.message)); });
    const descargar = function () {
      if (!window.qrcode) return;
      const c = document.createElement('canvas'); pintarQR(Number(tamQR.value), c);
      const a = h('a', { href: c.toDataURL('image/png'), download: 'QR ' + (ed.def.titulo || 'formulario').replace(/[\\/:*?"<>|]/g, '').slice(0, 60) + '.png' });
      document.body.appendChild(a); a.click(); a.remove();
    };
    const embed = '<iframe src="' + url + '&embed=1" width="100%" height="900" style="border:0" title="' + (ed.def.titulo || 'Formulario').replace(/"/g, '&quot;') + '"></iframe>';
    const texto = (ed.def.titulo || 'Formulario') + ': ' + url;

    const estadoOp = function (valor, titulo, desc) {
      return h('label', { class: 'estado-op' + (r.estado === valor ? ' on' : '') },
        h('input', { type: 'radio', name: 'estado', checked: r.estado === valor, disabled: !puede('editor'), onchange: async function () {
          if (valor === 'archivado') {
            const ok = await confirmar('¿Archivar el formulario?', 'El enlace dejará de funcionar y saldrá de tu lista. Las respuestas se conservan.', 'Archivar');
            if (!ok) { pintarCuerpo(); return; }
          }
          try { ed.resumen = await llamar('formulario.estado', { id: ed.id, estado: valor }); aviso('Estado: ' + ESTADOS[valor] + '.'); pintarEditor(); }
          catch (e) { aviso(e.message, true); pintarCuerpo(); }
        } }),
        h('span', {}, h('b', {}, titulo), h('small', {}, desc)));
    };

    return h('div', { class: 'compartir' },
      h('div', {},
        r.pendiente ? h('div', { class: 'msg-aviso' }, 'Hay cambios guardados que aún no se ven en el enlace. ', puede('editor') ? h('button', { class: 'lnk', onclick: publicar }, 'Publicar cambios') : null) : null,
        h('div', { class: 'caja' }, h('h2', {}, 'Enlace'),
          h('div', { class: 'enlace' }, urlInp, h('button', { class: 'btn', onclick: function () { copiar(url, 'Enlace copiado.'); } }, 'Copiar')),
          h('div', { class: 'fila', style: { marginTop: '12px' } },
            h('a', { class: 'btn btn-sec btn-chico', href: url, target: '_blank', rel: 'noopener' }, 'Abrir formulario'),
            h('a', { class: 'btn btn-sec btn-chico', href: 'https://wa.me/?text=' + encodeURIComponent(texto), target: '_blank', rel: 'noopener' }, 'Enviar por WhatsApp'),
            h('a', { class: 'btn btn-sec btn-chico', href: 'mailto:?subject=' + encodeURIComponent(ed.def.titulo || 'Formulario') + '&body=' + encodeURIComponent('Te comparto este formulario:\n\n' + url) }, 'Enviar por correo')),
          FG.DEMO ? h('p', { class: 'msg-aviso', style: { marginTop: '12px', marginBottom: 0 } }, 'En modo demostración el enlace solo funciona en este navegador.') : null),
        h('div', { class: 'caja' }, h('h2', {}, 'Estado'),
          h('div', { class: 'estados' },
            estadoOp('publicado', 'Publicado', 'Acepta respuestas (dentro de las fechas de Ajustes, si las hay).'),
            estadoOp('cerrado', 'Cerrado', 'El enlace muestra el mensaje de cerrado. Puedes reabrirlo cuando quieras.'),
            estadoOp('archivado', 'Archivado', 'Sale de la lista y el enlace deja de funcionar.'))),
        h('div', { class: 'caja' }, h('h2', {}, 'Insertar en una página'),
          h('p', { class: 'ayuda', style: { marginBottom: '8px' } }, 'Copia este código en una intranet o sitio que acepte HTML.'),
          h('textarea', { class: 'inp', rows: 3, readonly: true, value: embed, style: { fontFamily: 'Consolas, monospace', fontSize: '12px' }, onclick: function (e) { e.target.select(); } }),
          h('button', { class: 'lnk', style: { marginTop: '6px' }, onclick: function () { copiar(embed, 'Código copiado.'); } }, 'Copiar código'))),
      h('div', {}, h('div', { class: 'caja qr' }, h('h2', {}, 'Código QR'), canvas,
        h('div', { class: 'fila', style: { justifyContent: 'center', marginTop: '12px' } }, tamQR, h('button', { class: 'btn', onclick: descargar }, 'Descargar PNG')),
        h('p', { class: 'ayuda', style: { marginTop: '10px' } }, 'Imprímelo en carteles, gafetes o mesas de atención. Si cambias el enlace (por ejemplo, renombrando el repositorio), los QR impresos dejarán de funcionar.'))));
  }

  /* ---------- pestaña Respuestas ---------- */
  function tabRespuestas() {
    const cont = h('div', { class: 'resp' }, h('div', { class: 'cargando' }, 'Cargando respuestas…'));
    const cargar = async function (forzar) {
      if (!ed.resp || forzar) {
        try { ed.resp = await llamar('respuestas.obtener', { id: ed.id }); }
        catch (e) { cont.replaceChildren(h('div', { class: 'msg-error' }, e.message)); return; }
        ed.resumen.respuestas = ed.resp.filas.length; ed.otra = null;
      }
      pintarResultados(cont, cargar);
    };
    cargar(false);
    return cont;
  }

  function pintarResultados(cont, recargar) {
    const R = ed.resp;
    const def = normalizar(clonar(R.def));
    const filas = R.filas.map(function (r) { const o = {}; R.columnas.forEach(function (c, i) { o[c] = r[i]; }); return o; }).reverse();
    const total = filas.length;
    const ultima = total ? filas[0]['Marca temporal'] : null;
    const conInd = FG.tieneIndicadores(ed.def);
    const vista = ed.vistaResp === 'indicadores' && !conInd ? 'resumen' : ed.vistaResp || 'resumen';
    const cuerpo = h('div', {});
    // Puntuación: la clave sale del borrador (ed.def); los textos guardados, de la versión publicada (def).
    const pt = FG.tienePuntuacion(ed.def) ? { mapa: new Map(), porId: {} } : null;
    if (pt) {
      filas.forEach(function (f) { pt.mapa.set(f, FG.puntuar(ed.def, f, def)); });
      ed.def.secciones.forEach(function (s) { s.preguntas.forEach(function (q) { pt.porId[q.id] = q; }); });
    }

    cont.replaceChildren(
      h('div', { class: 'encab', style: { marginBottom: '14px' } },
        h('div', {}, h('div', { class: 'rotulo' }, 'Resultados'), h('h1', { style: { fontSize: '22px' } }, def.titulo)),
        h('div', { class: 'fila' },
          h('button', { class: 'btn btn-sec', onclick: function () { recargar(true); } }, 'Actualizar'),
          R.hojaUrl ? h('a', { class: 'btn btn-sec', href: R.hojaUrl, target: '_blank', rel: 'noopener' }, 'Abrir hoja de Google') : null,
          h('button', { class: 'btn', disabled: !total, onclick: function () { exportarExcel(def, R, filas, pt); } }, 'Descargar Excel'))),
      h('div', { class: 'kpis' },
        h('div', { class: 'kpi' }, h('b', {}, total.toLocaleString('es-MX')), h('span', {}, 'Respuestas')),
        h('div', { class: 'kpi' }, h('b', { style: { fontSize: '18px', paddingTop: '6px' } }, ultima ? fecha(ultima, true) : '—'), h('span', {}, 'Última respuesta')),
        h('div', { class: 'kpi' }, h('b', {}, ed.resumen.version ? 'v' + ed.resumen.version : '—'), h('span', {}, 'Versión publicada')),
        h('div', { class: 'kpi' }, h('b', {}, String(FG.columnasDe(def).length)), h('span', {}, 'Columnas de datos'))),
      total ? h('div', { class: 'pests', style: { padding: 0, marginBottom: '14px', borderBottom: '1px solid #CACACA' } },
        h('button', { class: 'pest' + (vista === 'resumen' ? ' on' : ''), onclick: function () { ed.vistaResp = 'resumen'; pintarResultados(cont, recargar); } }, 'Resumen'),
        conInd ? h('button', { class: 'pest' + (vista === 'indicadores' ? ' on' : ''), onclick: function () { ed.vistaResp = 'indicadores'; pintarResultados(cont, recargar); } }, 'Indicadores por área') : null,
        h('button', { class: 'pest' + (vista === 'tabla' ? ' on' : ''), onclick: function () { ed.vistaResp = 'tabla'; pintarResultados(cont, recargar); } }, 'Respuesta por respuesta')) : null,
      cuerpo);

    if (!total) {
      cuerpo.appendChild(h('div', { class: 'caja vacio' }, h('h2', {}, 'Aún no hay respuestas'), h('p', {}, ed.resumen.version ? 'Comparte el enlace o el QR desde la pestaña Compartir.' : 'Publica el formulario y comparte el enlace.')));
      return;
    }
    if (vista === 'indicadores') { pintarTablero(cuerpo, def, filas); return; }
    if (vista === 'tabla') { cuerpo.appendChild(tablaRespuestas(def, R, filas, pt)); return; }
    if (pt) cuerpo.appendChild(resumenPuntaje(filas, pt));
    def.secciones.forEach(function (s) { s.preguntas.forEach(function (q) { if (q.tipo !== 'texto_info') cuerpo.appendChild(resumenResultado(q, filas, pt)); }); });
  }

  /* ---------- Indicadores por área: tablero ---------- */
  const aFilas = function (R) { return R.filas.map(function (r) { const o = {}; R.columnas.forEach(function (c, i) { o[c] = r[i]; }); return o; }); };
  /** Carga la otra encuesta (una vez por visita). Devuelve null si no hay, o { error } si no se puede usar. */
  async function cargarOtraEncuesta(forzar) {
    const id = (ed.def.indicadores || {}).otra;
    if (!id) return null;
    if (ed.otra && ed.otra.id === id && !forzar) return ed.otra;
    try {
      const r = await Promise.all([FG.api('formulario.obtener', { id: id }, ses && ses.token), FG.api('respuestas.obtener', { id: id }, ses && ses.token)]);
      const def = normalizar(r[0].def);
      ed.otra = { id: id, titulo: def.titulo };
      if (!FG.tieneIndicadores(def)) ed.otra.error = '«' + def.titulo + '» todavía no tiene activado su tablero de indicadores. Actívalo en sus Ajustes para poder cruzarla.';
      else ed.otra.res = FG.indicadores(def, aFilas(r[1]), normalizar(clonar(r[1].def)));
    } catch (e) { if (e.codigo === 'SESION') throw e; return { id: id, error: 'No se pudo abrir la otra encuesta: ' + e.message }; }
    return ed.otra;
  }
  const fInd = {
    dec: function (v) { return v == null ? '—' : v.toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); },
    pct: function (v) { return v == null ? '—' : Math.round(v).toLocaleString('es-MX') + ' %'; },
    signo: function (v, d) { if (v != null && Math.abs(v) < 0.5 / Math.pow(10, d || 0)) v = 0; return v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString('es-MX', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); },
    num: function (v) { return v == null ? '—' : v.toLocaleString('es-MX', { maximumFractionDigits: 1 }); }
  };
  function columnasIndicadores(T) {
    const t = T.tipos;
    return [
      t.indice && { k: 'indicePct', n: 'Índice de servicio', f: fInd.pct, barra: true },
      t.confianza && { k: 'confianza', n: 'Confianza', f: function (v) { return fInd.signo(v); } },
      t.primera && { k: 'primera', n: 'A la primera', f: fInd.pct },
      t.horas && { k: 'horas', n: 'Horas en riesgo', f: fInd.num, desc: true, clave: true },
      t.percepcion && { k: 'percepcion', n: 'Cómo se califica (1\u2060–\u20605)', f: fInd.dec },
      t.percepcion && t.indice && { k: 'indice', n: 'Cómo la califican (1\u2060–\u20605)', f: fInd.dec },
      t.percepcion && t.indice && { k: 'brecha', n: 'Brecha', f: function (v) { return fInd.signo(v, 1); }, desc: true },
      t.sistema && { k: 'sistema', n: 'Sistema (1\u2060–\u20605)', f: fInd.dec },
      t.compromiso && { k: 'compromiso', n: 'Compromiso (1\u2060–\u20605)', f: fInd.dec },
      t.disposicion && { k: 'disposicion', n: 'Disposición', f: fInd.pct }
    ].filter(Boolean);
  }
  function tableroDe(def, filas, otra) {
    return FG.tableroIndicadores(FG.indicadores(ed.def, filas, def), otra && otra.res ? otra.res : null, ed.def.indicadores.minimo || 5);
  }

  function pintarTablero(cuerpo, def, filas) {
    cuerpo.replaceChildren(h('div', { class: 'cargando' }, 'Calculando indicadores…'));
    cargarOtraEncuesta().then(function (otra) { if (cuerpo.isConnected) cuerpo.replaceChildren(tablero(def, filas, otra)); })
      .catch(function (e) { cuerpo.replaceChildren(h('div', { class: 'msg-error' }, e.message)); });
  }

  function tablero(def, filas, otra) {
    const T = tableroDe(def, filas, otra), cols = columnasIndicadores(T);
    const nomA = ed.def.titulo, nomB = otra && otra.titulo;
    const caja = h('div', {});
    const irAjustes = puede('editor') ? h('button', { class: 'lnk', onclick: function () { location.hash = '#/f/' + ed.id + '/ajustes'; } }, 'Ajustes › Indicadores por área') : 'Ajustes › Indicadores por área';
    if (servidorSinIndicadores()) caja.appendChild(avisoServidorIndicadores());
    if (otra && otra.error) caja.appendChild(h('div', { class: 'msg-aviso' }, otra.error));
    if (!cols.length && !T.tipos.conoce && !T.tipos.apoyo) { caja.appendChild(h('div', { class: 'caja vacio' }, h('h2', {}, 'Falta asignar preguntas'), h('p', {}, 'Indica qué mide cada pregunta en ', irAjustes, '.'))); return caja; }

    // Resumen general
    const fuentes = [T.a].concat(T.b ? [T.b] : []);
    const kpi = function (v, t, nota) { return h('div', { class: 'kpi' }, h('b', {}, v), h('span', {}, t), nota ? h('small', { class: 'ayuda' }, nota) : null); };
    const kpis = [];
    const ext = fuentes.find(function (f) { return f.tipos.indice || f.tipos.confianza || f.tipos.primera || f.tipos.horas; });
    if (ext) {
      if (ext.tipos.horas) kpis.push(kpi(fInd.num(ext.total.horas), 'Horas de venta en riesgo', 'Suma de lo reportado'));
      if (ext.tipos.indice) kpis.push(kpi(fInd.pct(ext.total.indicePct), 'Índice de servicio', ext.total.n + ' evaluaciones'));
      if (ext.tipos.confianza) kpis.push(kpi(fInd.signo(ext.total.confianza), 'Confianza', 'De −100 a 100'));
      if (ext.tipos.primera) kpis.push(kpi(fInd.pct(ext.total.primera), 'Resuelto a la primera'));
    }
    fuentes.forEach(function (f, i) {
      const quien = T.cruzado ? (i ? nomB : nomA) : '';
      ['conoce', 'apoyo'].forEach(function (k) { if (f.tipos[k]) kpis.push(kpi(fInd.pct(f.general[k].v), k === 'conoce' ? 'Sabe qué es' : 'Elige «apoyo»', (quien ? quien + ' · ' : '') + f.general[k].n + ' respuestas')); });
    });
    if (kpis.length) caja.appendChild(h('div', { class: 'kpis' }, kpis));

    // Tabla por área
    if (cols.length) {
      const orden = ed.ordInd && cols.some(function (c) { return c.k === ed.ordInd.k; }) ? ed.ordInd : { k: cols[0].k, desc: !!cols[0].desc };
      const valor = function (a) { return orden.k === 'nombre' ? null : a[orden.k]; };
      const lista = T.areas.slice().sort(function (x, y) {
        const a = valor(x), b = valor(y);
        if (a == null || b == null) return a == null && b == null ? x.nombre.localeCompare(y.nombre, 'es') : a == null ? 1 : -1;
        return orden.desc ? b - a : a - b;
      });
      const cont = h('div', { class: 'rq' }, h('h3', {}, 'Por área'),
        h('div', { class: 'n' }, 'Haz clic en un encabezado para ordenar. ' + (T.minimo > 1 ? 'Solo se muestran resultados con ' + T.minimo + ' respuestas o más.' : '')));
      if (!lista.length) cont.appendChild(h('p', { class: 'ayuda' }, ed.def.indicadores.modo === 'pregunta' && !ed.def.indicadores.pregunta ? ['Falta elegir la pregunta con el área en ', irAjustes, '.'] : 'Todavía no hay respuestas en las preguntas asignadas.'));
      else cont.appendChild(h('div', { class: 'tabla-w' }, h('table', { class: 'tabla ind-tabla' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Área'), h('th', { class: 'ind-num' }, 'Respuestas'), cols.map(function (c) {
          const act = orden.k === c.k;
          return h('th', { class: 'ind-num', 'aria-sort': act ? (orden.desc ? 'descending' : 'ascending') : null }, h('button', { onclick: function () { ed.ordInd = { k: c.k, desc: act ? !orden.desc : !!c.desc }; caja.replaceWith(tablero(def, filas, otra)); } }, c.n + (act ? (orden.desc ? ' ↓' : ' ↑') : '')));
        }))),
        h('tbody', {}, lista.map(function (a) {
          const nada = cols.every(function (c) { return a[c.k] == null; });
          return h('tr', {}, h('td', {}, h('b', {}, a.nombre), a.puntoCiego ? h('span', { class: 'chip niv-bad ind-chip', title: 'Se califica más de 1 punto arriba de como la califican' }, 'Punto ciego') : null),
            h('td', { class: 'ind-num' }, T.cruzado ? a.nA + ' / ' + a.nB : String(a.nA)),
            nada && a.faltan.length ? h('td', { colspan: cols.length, class: 'ind-oculto' }, 'Menos de ' + T.minimo + ' respuestas: no se muestra.')
              : cols.map(function (c) { const v = a[c.k];
                return h('td', { class: 'ind-num' + (c.clave ? ' ind-clave' : '') }, c.barra && v != null ? h('span', { class: 'ind-barra', 'aria-hidden': 'true' }, h('span', { style: { width: Math.max(0, Math.min(100, v)) + '%' } })) : null, c.f(v)); }));
        })))));
      if (T.cruzado) cont.appendChild(h('p', { class: 'ayuda', style: { marginTop: '10px' } }, 'Respuestas: «' + nomA + '» / «' + nomB + '».'));
      const solas = T.cruzado ? T.areas.filter(function (a) { return a.soloEnUna; }) : [];
      if (solas.length) cont.appendChild(h('div', { class: 'msg-aviso', style: { margin: '12px 0 0' } }, h('b', {}, 'Sin pareja en la otra encuesta: '), solas.map(function (a) { return a.nombre; }).join(', ') + '. Puede ser que aún no tengan respuestas o que el nombre esté escrito distinto.'));
      caja.appendChild(cont);
    }

    // Matriz de causa raíz
    if (T.tipos.sistema && T.tipos.compromiso) {
      const en = function (k) { return T.areas.filter(function (a) { return a.cuadrante === k; }); };
      const celda = function (k) {
        const C = FG.CUADRANTES[k], l = en(k);
        return h('div', { class: 'mat-c mat-' + C.c }, h('b', {}, C.n), h('small', {}, C.d), l.length ? h('ul', {}, l.map(function (a) { return h('li', {}, a.nombre + ' ', h('small', {}, 'S ' + fInd.dec(a.sistema) + ' · C ' + fInd.dec(a.compromiso))); })) : h('span', { class: 'ayuda' }, 'Ningún área'));
      };
      caja.appendChild(h('div', { class: 'rq' }, h('h3', {}, 'Matriz de causa raíz'), h('div', { class: 'n' }, 'Cada área según su promedio de Sistema (S) y Compromiso (C), con corte en ' + fInd.dec(FG.CORTE_MATRIZ) + '.'),
        h('div', { class: 'mat' }, h('span', {}), h('span', { class: 'mat-et' }, 'Compromiso alto'), h('span', { class: 'mat-et' }, 'Compromiso bajo'),
          h('span', { class: 'mat-et mat-l' }, 'Sistema alto'), celda('ajuste'), celda('actitud'), h('span', { class: 'mat-et mat-l' }, 'Sistema bajo'), celda('proceso'), celda('doble')),
        h('p', { class: 'ayuda', style: { margin: '12px 0 0' } }, 'Es un punto de partida, no un diagnóstico: confírmalo con la brecha, los reactivos más bajos y los comentarios. Mide grupos, no personas.')));
    }

    // Lo más bajo de cada área
    const conDetalle = T.areas.filter(function (a) { return ['indice', 'sistema'].some(function (t) { return (a.reactivos[t] || []).length > 1; }); });
    if (conDetalle.length) {
      const peor = function (a, t) { return (a.reactivos[t] || []).slice(0, 2).map(function (r) { return h('div', { class: 'ind-peor' }, h('b', {}, fInd.dec(r.v)), ' ', r.t); }); };
      const ts = ['indice', 'sistema'].filter(function (t) { return conDetalle.some(function (a) { return (a.reactivos[t] || []).length; }); });
      caja.appendChild(h('div', { class: 'rq' }, h('h3', {}, 'Lo más bajo de cada área'), h('div', { class: 'n' }, 'Los dos reactivos con menor promedio, de 1 a 5.'),
        h('div', { class: 'tabla-w' }, h('table', { class: 'tabla' }, h('thead', {}, h('tr', {}, h('th', {}, 'Área'), ts.map(function (t) { return h('th', {}, t === 'indice' ? 'En el servicio que da' : 'En sus condiciones (sistema)'); }))),
          h('tbody', {}, conDetalle.map(function (a) { return h('tr', {}, h('td', {}, h('b', {}, a.nombre)), ts.map(function (t) { return h('td', {}, peor(a, t)); })); }))))));
    }
    caja.appendChild(h('details', { class: 'rq' }, h('summary', { class: 'lnk' }, 'Cómo se calcula'), h('ul', { class: 'ind-como' },
      cols.length ? Object.keys(FG.INDICADORES).filter(function (k) { return T.tipos[k]; }).map(function (k) { return h('li', {}, h('b', {}, FG.INDICADORES[k].n + ': '), FG.INDICADORES[k].d); }) : null,
      h('li', {}, h('b', {}, 'Brecha: '), 'cómo se califica el área menos cómo la califican. Más de 1 punto es un punto ciego.'),
      h('li', {}, h('b', {}, 'Mínimo de respuestas: '), 'solo oculta áreas en este tablero. El Resumen, la tabla y la hoja de Google siguen mostrando todas las respuestas.'))));
    return caja;
  }

  function hojaIndicadores(XLSX, T, otra) {
    const r2 = function (v) { return v == null ? '' : Math.round(v * 100) / 100; };
    const cols = columnasIndicadores(T);
    const unidad = { indicePct: ' (%)', primera: ' (%)', disposicion: ' (%)' };
    const a = [['Indicadores por área', ''], ['Encuesta', ed.def.titulo], ['Cruzada con', T.cruzado ? otra.titulo : 'Ninguna'], ['Mínimo de respuestas por área', T.minimo], ['Calculado el', new Date().toLocaleString('es-MX')], []];
    a.push(['Área', 'Respuestas'].concat(T.cruzado ? ['Respuestas (otra encuesta)'] : [], cols.map(function (c) { return c.n.replace(/\u2060/g, '') + (unidad[c.k] || ''); }), ['Punto ciego', 'Matriz de causa raíz', 'Nota']));
    T.areas.forEach(function (x) {
      a.push([x.nombre, x.nA].concat(T.cruzado ? [x.nB] : [], cols.map(function (c) { return r2(x[c.k]); }), [x.brecha == null ? '' : x.puntoCiego ? 'Sí' : 'No', x.cuadrante ? FG.CUADRANTES[x.cuadrante].n : '', x.faltan.length ? 'Datos omitidos por tener menos de ' + T.minimo + ' respuestas' : '']));
    });
    const hoja = XLSX.utils.aoa_to_sheet(a);
    hoja['!cols'] = [{ wch: 32 }, { wch: 14 }].concat(cols.map(function () { return { wch: 18 }; }), [{ wch: 14 }, { wch: 14 }, { wch: 22 }, { wch: 40 }]);
    return hoja;
  }

  function promedio(lista) {
    const v = lista.filter(function (x) { return x != null && isFinite(x); });
    return { v: v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null, n: v.length };
  }
  function chipNivel(nivel) {
    return nivel ? h('span', { class: 'chip niv-' + (nivel.color || 'gris') }, nivel.etiqueta || 'Desde ' + nivel.desde) : null;
  }
  function rangosOrdenados(P) {
    return (P.rangos || []).filter(function (r) { return r.desde !== '' && r.desde != null && isFinite(Number(r.desde)); })
      .sort(function (a, b) { return Number(b.desde) - Number(a.desde); });
  }

  function resumenPuntaje(filas, pt) {
    const P = ed.def.puntuacion;
    const metodo = FG.METODOS[P.metodo] ? P.metodo : 'promedio';
    const tot = promedio(filas.map(function (f) { return pt.mapa.get(f).total; }));
    const nivel = FG.nivelDe(P, tot.v);
    const caja = h('div', { class: 'rq pt-res' + (nivel ? ' pt-' + (nivel.color || 'gris') : '') },
      h('h3', {}, 'Puntuación'),
      h('div', { class: 'n' }, FG.METODOS[metodo].n + ' · ' + tot.n + ' de ' + filas.length + (filas.length === 1 ? ' respuesta' : ' respuestas') + ' con puntaje'),
      h('div', { class: 'pt-indice' },
        h('b', {}, FG.formatoPuntaje(tot.v, metodo)),
        h('div', {}, h('span', { class: 'etq' }, 'Índice general'), chipNivel(nivel),
          h('small', {}, metodo === 'suma' ? 'Promedio de los puntajes de cada persona.' : 'Promedio de los puntajes de cada persona; «No aplica» y preguntas sin contestar no cuentan.'))));
    const rangos = rangosOrdenados(P);
    if (rangos.length && tot.n) {
      caja.appendChild(h('div', { class: 'etq', style: { margin: '18px 0 8px' } }, 'Personas por nivel'));
      caja.appendChild(barras(rangos.map(function (r) {
        return { t: (r.etiqueta || 'Nivel') + ' · desde ' + FG.formatoPuntaje(Number(r.desde), metodo), n: filas.filter(function (f) { return pt.mapa.get(f).nivel === r; }).length, c: r.color || 'gris' };
      }), tot.n));
    }
    const dims = FG.dimensiones(ed.def);
    if (dims.length) {
      caja.appendChild(h('div', { class: 'etq', style: { margin: '18px 0 8px' } }, 'Por dimensión'));
      caja.appendChild(h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'pt-dims' },
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Dimensión'), h('th', { scope: 'col' }, 'Puntaje'), metodo !== 'suma' && rangos.length ? h('th', { scope: 'col' }, 'Nivel') : null, h('th', { scope: 'col' }, 'Respuestas'))),
        h('tbody', {}, dims.map(function (d) {
          const x = promedio(filas.map(function (f) { return pt.mapa.get(f).dimensiones[d]; }));
          return h('tr', {}, h('th', { scope: 'row' }, d), h('td', {}, FG.formatoPuntaje(x.v, metodo)),
            metodo !== 'suma' && rangos.length ? h('td', {}, chipNivel(FG.nivelDe(P, x.v))) : null, h('td', {}, String(x.n)));
        })))));
      if (metodo === 'suma') caja.appendChild(h('p', { class: 'ayuda', style: { marginTop: '8px' } }, 'Con «Suma ponderada» los niveles se aplican solo al total: cada dimensión suma menos puntos que el formulario completo.'));
    }
    return caja;
  }

  function barras(items, base, nota) {
    const max = Math.max.apply(null, items.map(function (x) { return x.n; }).concat([1]));
    return h('div', {},
      h('div', { class: 'barras' }, items.map(function (x) {
        const pct = base ? Math.round(x.n / base * 1000) / 10 : 0;
        return h('div', { class: 'barra-f', title: x.t + ': ' + x.n + ' (' + pct + '%)' },
          h('span', { class: 'barra-et' }, x.t),
          h('span', { class: 'barra-pista' }, x.n ? h('span', { class: 'barra-valor' + (x.c ? ' bv-' + x.c : ''), style: { width: (x.n / max * 100) + '%' } }) : null),
          h('span', { class: 'barra-num' }, String(x.n), ' ', h('small', {}, '(' + pct + '%)')));
      })),
      nota ? h('p', { class: 'ayuda', style: { marginTop: '10px' } }, nota) : null);
  }

  function resumenResultado(q, filas, pt) {
    const caja = h('div', { class: 'rq' }, h('h3', {}, q.titulo || q.codigo));
    const vals = filas.map(function (f) { return f[q.codigo]; }).filter(function (v) { return v !== '' && v != null; });
    const n = q.tipo.indexOf('cuadricula') === 0
      ? filas.filter(function (f) { return q.filas.some(function (fl) { return f[q.codigo + '.' + fl.id] !== '' && f[q.codigo + '.' + fl.id] != null; }); }).length
      : vals.length;
    // Puntaje de la pregunta (clave del borrador, por id)
    const qClave = pt && pt.porId[q.id] && FG.puntua(pt.porId[q.id]) ? pt.porId[q.id] : null;
    const ptQ = qClave ? promedio(filas.map(function (f) { return pt.mapa.get(f).preguntas[q.id]; })) : null;
    caja.appendChild(h('div', { class: 'n' }, n + (n === 1 ? ' respuesta' : ' respuestas') + ' · ' + (FG.TIPOS[q.tipo] || {}).n + ' · ' + q.codigo,
      ptQ && FG.correctas(qClave) ? h('span', { class: 'pt-marca pt-correcta' }, 'Aciertos ' + FG.formatoPuntaje(ptQ.v * 100, 'porcentaje') + ' (' + ptQ.n + ' respuestas)')
      : ptQ ? h('span', { class: 'pt-marca' }, 'Puntaje promedio ' + FG.formatoPuntaje(ptQ.v) + (qClave.puntaje.invertir ? ' (invertida)' : '') + (Number(qClave.puntaje.peso) !== 1 ? ' · peso ' + qClave.puntaje.peso : '') + (qClave.puntaje.dimension ? ' · ' + qClave.puntaje.dimension : '')) : null));
    if (!n) { caja.appendChild(h('p', { class: 'ayuda' }, 'Sin respuestas todavía.')); return caja; }

    const contar = function (textos, separar) {
      const m = {}; const otros = [];
      vals.forEach(function (v) {
        (separar ? String(v).split('; ') : [String(v)]).forEach(function (t) {
          if (!t) return;
          if (t.indexOf('Otro: ') === 0) { otros.push(t.slice(6)); t = 'Otro'; }
          m[t] = (m[t] || 0) + 1;
        });
      });
      const orden = textos.slice();
      Object.keys(m).forEach(function (t) { if (orden.indexOf(t) < 0) orden.push(t); });
      return { items: orden.map(function (t) { return { t: t, n: m[t] || 0 }; }), otros: otros };
    };

    switch (q.tipo) {
      case 'opcion_unica': case 'lista': case 'casillas': case 'si_no': {
        const textos = q.tipo === 'si_no' ? ['Sí', 'No'] : q.opciones.map(function (o) { return o.texto; });
        if (q.config.otro) textos.push('Otro');
        const r = contar(textos, q.tipo === 'casillas');
        // Resalta la respuesta correcta con su texto publicado (lo que quedó guardado en la hoja).
        const ok = qClave && FG.correctas(qClave);
        if (ok) {
          const publicadas = q.tipo === 'si_no' ? [{ id: 'si', texto: 'Sí' }, { id: 'no', texto: 'No' }] : q.opciones;
          const textosOk = ok.map(function (id) { const o = publicadas.find(function (x) { return x.id === id; }); return o ? o.texto : null; }).filter(Boolean);
          r.items.forEach(function (x) { if (textosOk.indexOf(x.t) >= 0) { x.c = 'ok'; x.t = '✓ ' + x.t; } });
        }
        caja.appendChild(barras(r.items, n, q.tipo === 'casillas' ? 'Porcentaje sobre ' + n + ' personas; cada quien pudo elegir varias opciones.' : null));
        if (r.otros.length) caja.appendChild(h('details', { style: { marginTop: '10px' } }, h('summary', { class: 'lnk' }, 'Ver respuestas «Otro» (' + r.otros.length + ')'),
          h('div', { class: 'textos', style: { marginTop: '8px' } }, r.otros.slice(0, 100).map(function (t) { return h('div', {}, t || '(vacío)'); }))));
        break;
      }
      case 'escala_lineal': case 'calificacion': case 'numero': {
        const nums = vals.map(Number).filter(function (x) { return isFinite(x); }).sort(function (a, b) { return a - b; });
        const suma = nums.reduce(function (a, b) { return a + b; }, 0);
        const med = nums.length ? (nums.length % 2 ? nums[(nums.length - 1) / 2] : (nums[nums.length / 2 - 1] + nums[nums.length / 2]) / 2) : 0;
        const f1 = function (x) { return (Math.round(x * 10) / 10).toLocaleString('es-MX'); };
        const escalaMax = q.tipo === 'calificacion' ? (q.config.max || 5) : q.tipo === 'escala_lineal' ? (q.config.max || 5) : null;
        caja.appendChild(h('div', { class: 'stats' },
          h('div', {}, h('b', {}, f1(suma / nums.length) + (escalaMax ? ' / ' + escalaMax : '')), h('span', {}, 'Promedio')),
          h('div', {}, h('b', {}, f1(med)), h('span', {}, 'Mediana')),
          h('div', {}, h('b', {}, f1(nums[0])), h('span', {}, 'Mínimo')),
          h('div', {}, h('b', {}, f1(nums[nums.length - 1])), h('span', {}, 'Máximo'))));
        if (q.tipo !== 'numero') {
          const desde = q.tipo === 'calificacion' ? 1 : (q.config.min === 0 ? 0 : (q.config.min || 1));
          const items = [];
          for (let v = desde; v <= escalaMax; v++) {
            let et = String(v);
            if (q.tipo === 'escala_lineal' && v === desde && q.config.etiquetaMin) et += ' · ' + q.config.etiquetaMin;
            if (q.tipo === 'escala_lineal' && v === escalaMax && q.config.etiquetaMax) et += ' · ' + q.config.etiquetaMax;
            items.push({ t: et, n: nums.filter(function (x) { return x === v; }).length });
          }
          caja.appendChild(barras(items, nums.length));
        }
        break;
      }
      case 'cuadricula_unica': case 'cuadricula_casillas': {
        const cols = q.columnas.map(function (c) { return c.texto; });
        let maxC = 1;
        const datos = q.filas.map(function (fl) {
          const m = {};
          filas.forEach(function (f) { String(f[q.codigo + '.' + fl.id] || '').split('; ').forEach(function (t) { if (t) m[t] = (m[t] || 0) + 1; }); });
          cols.forEach(function (c) { maxC = Math.max(maxC, m[c] || 0); });
          return { fila: fl.texto, m: m, tot: filas.filter(function (f) { return f[q.codigo + '.' + fl.id]; }).length };
        });
        caja.appendChild(h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'calor' },
          h('thead', {}, h('tr', {}, h('th', {}), cols.map(function (c) { return h('th', { scope: 'col' }, c); }), ptQ ? h('th', { scope: 'col', class: 'pt-col' }, 'Puntaje') : null)),
          h('tbody', {}, datos.map(function (d, i) {
            const fl = q.filas[i];
            const ptFila = ptQ ? promedio(filas.map(function (f) { return FG.puntajePregunta(qClave, qClave.puntaje, f, q, fl.id); })) : null;
            return h('tr', {}, h('th', { scope: 'row' }, d.fila), cols.map(function (c) {
              const v = d.m[c] || 0; const k = v / maxC;
              const pct = d.tot ? Math.round(v / d.tot * 100) : 0;
              return h('td', { title: d.fila + ' · ' + c + ': ' + v + ' (' + pct + '%)', style: { background: 'color-mix(in srgb, #015EA3 ' + Math.round(8 + k * 82) + '%, #FFFFFF)', color: k > 0.5 ? '#FFFFFF' : '#1E1B31' } }, v + ' · ' + pct + '%');
            }), ptFila ? h('td', { class: 'pt-col', title: 'Puntaje promedio de la fila (' + ptFila.n + ' respuestas con valor)' }, FG.formatoPuntaje(ptFila.v)) : null);
          })))));
        caja.appendChild(h('p', { class: 'ayuda', style: { marginTop: '8px' } }, 'Cada celda: número de respuestas · porcentaje de la fila. Más oscuro = más respuestas.'));
        break;
      }
      case 'archivo': case 'foto': {
        const enlaces = [];
        vals.forEach(function (v) { String(v).split('\n').forEach(function (u) { if (u) enlaces.push(u); }); });
        caja.appendChild(h('p', {}, enlaces.length + (enlaces.length === 1 ? ' archivo recibido.' : ' archivos recibidos.')));
        caja.appendChild(h('div', { class: 'textos' }, enlaces.slice(0, 50).map(function (u) {
          return h('div', {}, /^https:\/\//.test(u) ? h('a', { href: u, target: '_blank', rel: 'noopener' }, u) : u);
        })));
        if (ed.carpetaUrl) caja.appendChild(h('p', { style: { marginTop: '8px' } }, h('a', { href: ed.carpetaUrl, target: '_blank', rel: 'noopener' }, 'Abrir la carpeta de archivos en Drive')));
        break;
      }
      default: {
        caja.appendChild(h('div', { class: 'textos' }, vals.slice(0, 50).map(function (v) { return h('div', {}, String(v)); })));
        if (vals.length > 50) caja.appendChild(h('p', { class: 'ayuda', style: { marginTop: '6px' } }, 'Se muestran las 50 más recientes. Todas están en «Respuesta por respuesta» y en el Excel.'));
      }
    }
    return caja;
  }

  function etiquetasColumnas(def, columnas) {
    const mapa = {};
    FG.columnasDe(def).forEach(function (c) { mapa[c.clave] = c.etiqueta; });
    return columnas.map(function (c) { return mapa[c] || c; });
  }

  /** Columnas calculadas de puntuación: total, nivel y una por dimensión. */
  function columnasPuntaje(pt) {
    if (!pt) return [];
    const redondear = function (v) { return v == null || !isFinite(v) ? '' : Math.round(v * 10000) / 10000; };
    const cols = [
      { et: 'Puntaje', val: function (f) { return redondear(pt.mapa.get(f).total); } },
      { et: 'Nivel', nivel: true, val: function (f) { const n = pt.mapa.get(f).nivel; return n ? (n.etiqueta || 'Desde ' + n.desde) : ''; } }
    ];
    FG.dimensiones(ed.def).forEach(function (d) { cols.push({ et: 'Puntaje · ' + d, val: function (f) { return redondear(pt.mapa.get(f).dimensiones[d]); } }); });
    return cols;
  }

  function tablaRespuestas(def, R, filas, pt) {
    const etiquetas = etiquetasColumnas(def, R.columnas);
    const indices = R.columnas.map(function (c, i) { return i; }).filter(function (i) { return R.columnas[i] !== 'ID respuesta'; });
    const extra = columnasPuntaje(pt);
    const metodo = pt ? ed.def.puntuacion.metodo : null;
    const cuerpo = h('tbody', {});
    const contador = h('span', { class: 'ayuda' });
    const pintar = function (t) {
      t = (t || '').toLowerCase();
      const ver = filas.filter(function (f) {
        return !t || R.columnas.some(function (c) { return String(f[c] == null ? '' : f[c]).toLowerCase().indexOf(t) >= 0; })
          || extra.some(function (x) { return x.nivel && String(x.val(f)).toLowerCase().indexOf(t) >= 0; });
      });
      cuerpo.replaceChildren.apply(cuerpo, ver.slice(0, 500).map(function (f) {
        const celdas = indices.map(function (i) {
          const c = R.columnas[i]; let v = f[c];
          if (c === 'Marca temporal') v = fecha(v, true);
          const s = v == null ? '' : String(v);
          return h('td', {}, /^https:\/\/(drive|docs)\.google\.com\//.test(s) ? s.split('\n').map(function (u, k) { return h('div', {}, h('a', { href: u, target: '_blank', rel: 'noopener' }, 'Archivo ' + (k + 1))); }) : s);
        });
        const calc = extra.map(function (x) {
          if (x.nivel) return h('td', { class: 'pt-col' }, chipNivel(pt.mapa.get(f).nivel));
          const v = x.val(f);
          return h('td', { class: 'pt-col' }, v === '' ? '—' : FG.formatoPuntaje(v, metodo));
        });
        return h('tr', {}, celdas.slice(0, 1).concat(calc, celdas.slice(1)));
      }));
      contador.textContent = ver.length > 500 ? 'Se muestran 500 de ' + ver.length + '. Descarga el Excel para verlas todas.' : ver.length + ' de ' + filas.length;
    };
    pintar('');
    const encab = indices.map(function (i) { return h('th', { scope: 'col', title: etiquetas[i] }, etiquetas[i]); });
    const encabExtra = extra.map(function (x) { return h('th', { scope: 'col', class: 'pt-col', title: x.et }, x.et); });
    return h('div', {},
      h('div', { class: 'filtros' }, h('input', { class: 'inp', type: 'search', placeholder: 'Buscar en las respuestas', 'aria-label': 'Buscar en las respuestas', oninput: function (e) { pintar(e.target.value); } }), contador),
      h('div', { class: 'tabla-w' }, h('table', { class: 'tabla' },
        h('thead', {}, h('tr', {}, encab.slice(0, 1).concat(encabExtra, encab.slice(1)))),
        cuerpo)));
  }

  /** Hoja «Puntuación» del Excel: resumen, dimensiones, niveles y la clave usada. */
  function hojaPuntuacion(XLSX, filas, pt) {
    const P = ed.def.puntuacion;
    const metodo = FG.METODOS[P.metodo] ? P.metodo : 'promedio';
    const r4 = function (v) { return v == null || !isFinite(v) ? '' : Math.round(v * 10000) / 10000; };
    const etq = function (n) { return n ? (n.etiqueta || 'Desde ' + n.desde) : ''; };
    const tot = promedio(filas.map(function (f) { return pt.mapa.get(f).total; }));
    const a = [['Puntuación', ''], ['Método', FG.METODOS[metodo].n], ['Índice general', r4(tot.v)], ['Nivel', etq(FG.nivelDe(P, tot.v))],
      ['Respuestas con puntaje', tot.n], ['Calculado el', new Date().toLocaleString('es-MX')], []];
    const dims = FG.dimensiones(ed.def);
    if (dims.length) {
      a.push(['Dimensión', 'Puntaje promedio', 'Nivel', 'Respuestas']);
      dims.forEach(function (d) {
        const x = promedio(filas.map(function (f) { return pt.mapa.get(f).dimensiones[d]; }));
        a.push([d, r4(x.v), metodo === 'suma' ? '' : etq(FG.nivelDe(P, x.v)), x.n]);
      });
      a.push([]);
    }
    const rangos = rangosOrdenados(P);
    if (rangos.length) {
      a.push(['Nivel', 'Desde', 'Color']);
      rangos.forEach(function (r) { a.push([r.etiqueta || '', Number(r.desde), FG.COLORES_NIVEL[r.color] || '']); });
      a.push([]);
    }
    a.push(['Columna', 'Pregunta', 'Dimensión', 'Peso', 'Invertir', 'Valores', 'Puntaje promedio']);
    ed.def.secciones.forEach(function (s) {
      s.preguntas.forEach(function (q) {
        const p = FG.puntua(q); if (!p) return;
        const lista = FG.listaValuada(q);
        const rg = FG.rangoPuntaje(q, p);
        const valores = lista ? lista.map(function (o) { const v = p.valores[o.id]; return o.texto + ' = ' + (v === undefined || v === '' ? 'no cuenta' : v); }).join(' | ')
          : 'Número elegido' + (rg ? ' (' + rg[0] + ' a ' + rg[1] + ')' : '');
        const x = promedio(filas.map(function (f) { return pt.mapa.get(f).preguntas[q.id]; }));
        a.push([q.codigo, q.titulo, p.dimension || '', Number(p.peso) || 0, p.invertir ? 'Sí' : 'No', valores, r4(x.v)]);
      });
    });
    const hoja = XLSX.utils.aoa_to_sheet(a);
    hoja['!cols'] = [{ wch: 24 }, { wch: 50 }, { wch: 18 }, { wch: 12 }, { wch: 10 }, { wch: 60 }, { wch: 16 }];
    return hoja;
  }

  async function exportarExcel(def, R, filas, pt) {
    try {
      await cargarScript(URL_XLSX);
      const XLSX = window.XLSX;
      const extra = columnasPuntaje(pt);
      // Las columnas de puntaje van después de «Versión» (o al inicio si no existe).
      const pos = Math.max(R.columnas.indexOf('Versión'), R.columnas.indexOf('ID respuesta'), R.columnas.indexOf('Marca temporal')) + 1;
      const insertar = function (lista, nuevos) { return lista.slice(0, pos).concat(nuevos, lista.slice(pos)); };
      const etiquetas = insertar(etiquetasColumnas(def, R.columnas), extra.map(function (x) { return x.et; }));
      const datos = [etiquetas].concat(filas.slice().reverse().map(function (f) {
        return insertar(R.columnas.map(function (c) {
          const v = f[c];
          if (c === 'Marca temporal' && v) { const d = new Date(v); return isNaN(d) ? v : d; }
          return v == null ? '' : v;
        }), extra.map(function (x) { return x.val(f); }));
      }));
      const hoja = XLSX.utils.aoa_to_sheet(datos, { cellDates: true });
      hoja['!cols'] = etiquetas.map(function (e, i) { return { wch: i === 0 ? 18 : Math.min(40, Math.max(12, String(e).length)) }; });
      hoja['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: datos.length - 1, c: etiquetas.length - 1 } }) };
      const dic = [['Columna', 'Pregunta', 'Tipo', 'Opciones']];
      def.secciones.forEach(function (s) {
        s.preguntas.forEach(function (q) {
          if (q.tipo === 'texto_info') return;
          if (q.tipo.indexOf('cuadricula') === 0) q.filas.forEach(function (fl) { dic.push([q.codigo + '.' + fl.id, q.titulo + ' › ' + fl.texto, FG.TIPOS[q.tipo].n, q.columnas.map(function (c) { return c.texto; }).join(' | ')]); });
          else dic.push([q.codigo, q.titulo, FG.TIPOS[q.tipo].n, q.opciones.map(function (o) { return o.texto; }).join(' | ')]);
        });
      });
      const hojaDic = XLSX.utils.aoa_to_sheet(dic);
      hojaDic['!cols'] = [{ wch: 14 }, { wch: 60 }, { wch: 24 }, { wch: 60 }];
      const libro = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(libro, hoja, 'Respuestas');
      XLSX.utils.book_append_sheet(libro, hojaDic, 'Diccionario');
      if (pt) XLSX.utils.book_append_sheet(libro, hojaPuntuacion(XLSX, filas, pt), 'Puntuación');
      if (FG.tieneIndicadores(ed.def)) { const otra = await cargarOtraEncuesta(); XLSX.utils.book_append_sheet(libro, hojaIndicadores(XLSX, tableroDe(def, filas, otra), otra), 'Indicadores'); }
      const nombre = (def.titulo || 'Respuestas').replace(/[\\/:*?"<>|]/g, '').slice(0, 60) + ' ' + new Date().toISOString().slice(0, 10) + '.xlsx';
      XLSX.writeFile(libro, nombre);
    } catch (e) { aviso(e.message, true); }
  }

  /* =====================================================================
   * USUARIOS Y BITÁCORA
   * ===================================================================== */
  async function pantallaUsuarios() {
    const cuerpo = h('tbody', {});
    marco('usuarios', h('div', { class: 'cont' },
      h('div', { class: 'encab' }, h('div', {}, h('div', { class: 'rotulo' }, 'Panel · Usuarios'), h('h1', {}, 'Usuarios')),
        h('button', { class: 'btn', onclick: function () { editarUsuario(null, cargar); } }, '+ Nuevo usuario')),
      h('div', { class: 'caja', style: { marginBottom: '14px' } }, h('p', { class: 'ayuda' },
        h('b', {}, 'Administrador: '), 'todo, incluidos usuarios y bitácora. ', h('b', {}, 'Editor: '), 'crea, edita, publica y ve resultados. ', h('b', {}, 'Consulta: '), 'solo ve resultados y enlaces.')),
      h('div', { class: 'tabla-w' }, h('table', { class: 'tabla tabla-adm' },
        h('thead', {}, h('tr', {}, ['Usuario', 'Nombre', 'Rol', 'Estado', 'Último acceso', ''].map(function (t) { return h('th', {}, t); }))), cuerpo))));
    async function cargar() {
      try {
        const lista = await llamar('usuarios.listar');
        cuerpo.replaceChildren.apply(cuerpo, lista.map(function (u) {
          return h('tr', {}, h('td', {}, u.usuario), h('td', {}, u.nombre), h('td', {}, ROLES[u.rol] || u.rol),
            h('td', {}, h('span', { class: 'chip ' + (u.activo ? 'chip-publicado' : 'chip-archivado') }, u.activo ? 'Activo' : 'Inactivo')),
            h('td', {}, fecha(u.ultimoAcceso, true)),
            h('td', {}, h('div', { class: 'fila', style: { gap: '6px', flexWrap: 'nowrap' } },
              h('button', { class: 'btn btn-sec btn-chico', onclick: function () { editarUsuario(u, cargar); } }, 'Editar'),
              h('button', { class: 'btn btn-sec btn-chico', onclick: async function () {
                const ok = await confirmar('¿Restablecer la contraseña de ' + u.usuario + '?', 'Se generará una contraseña temporal y deberá cambiarla al entrar.', 'Restablecer');
                if (!ok) return;
                try { const r = await llamar('usuarios.restablecer', { usuario: u.usuario }); mostrarTemporal(r); } catch (e) { aviso(e.message, true); }
              } }, 'Restablecer contraseña'))));
        }));
      } catch (e) { cuerpo.replaceChildren(h('tr', {}, h('td', { colspan: 6 }, e.message))); }
    }
    cargar();
  }
  function mostrarTemporal(r) {
    let cerrar;
    cerrar = abrirModal([h('h2', {}, 'Contraseña temporal'),
      h('p', {}, 'Entrégala de forma privada a «' + r.usuario + '». Se muestra solo esta vez y se pedirá cambiarla al entrar.'),
      h('div', { class: 'msg-ok', style: { fontFamily: 'Consolas, monospace', fontSize: '20px', textAlign: 'center', letterSpacing: '.08em' } }, r.temporal)],
      [h('button', { class: 'btn', onclick: function () { cerrar(); } }, 'Listo')]);
  }
  function editarUsuario(u, alTerminar) {
    let cerrar;
    const usuario = h('input', { class: 'inp', id: 'nu', value: u ? u.usuario : '', disabled: !!u, placeholder: 'ej. jperez', autocapitalize: 'none' });
    const nombre = h('input', { class: 'inp', id: 'nn', value: u ? u.nombre : '', placeholder: 'Nombre completo' });
    const rol = h('select', { class: 'inp', id: 'nr', value: u ? u.rol : 'editor' }, Object.keys(ROLES).map(function (k) { return h('option', { value: k }, ROLES[k]); }));
    const activo = h('input', { type: 'checkbox', checked: u ? u.activo : true });
    const err = h('div', { class: 'msg-error oculto' });
    cerrar = abrirModal([h('h2', {}, u ? 'Editar usuario' : 'Nuevo usuario'), err,
      h('div', { class: 'campo' }, h('label', { for: 'nu' }, 'Usuario'), usuario),
      h('div', { class: 'campo' }, h('label', { for: 'nn' }, 'Nombre'), nombre),
      h('div', { class: 'campo' }, h('label', { for: 'nr' }, 'Rol'), rol),
      u ? h('label', { class: 'sw' }, activo, 'Activo') : h('p', { class: 'ayuda' }, 'Se generará una contraseña temporal.')],
      [h('button', { class: 'btn btn-sec', onclick: function () { cerrar(); } }, 'Cancelar'),
        h('button', { class: 'btn', onclick: async function () {
          try {
            const r = await llamar('usuarios.guardar', { usuario: usuario.value, nombre: nombre.value, rol: rol.value, activo: activo.checked });
            cerrar(); alTerminar(); if (r.temporal) mostrarTemporal(r); else aviso('Usuario actualizado.');
          } catch (e) { err.textContent = e.message; err.classList.remove('oculto'); }
        } }, 'Guardar')]);
  }

  async function pantallaBitacora() {
    const cuerpo = h('tbody', {}, h('tr', {}, h('td', { colspan: 5 }, 'Cargando…')));
    marco('bitacora', h('div', { class: 'cont' },
      h('div', { class: 'encab' }, h('div', {}, h('div', { class: 'rotulo' }, 'Panel · Bitácora'), h('h1', {}, 'Bitácora de actividad')), h('span', { class: 'ayuda' }, 'Últimos 300 movimientos')),
      h('div', { class: 'tabla-w' }, h('table', { class: 'tabla tabla-adm' },
        h('thead', {}, h('tr', {}, ['Fecha', 'Usuario', 'Acción', 'Objeto', 'Detalle'].map(function (t) { return h('th', {}, t); }))), cuerpo))));
    try {
      const lista = await llamar('bitacora.listar');
      cuerpo.replaceChildren.apply(cuerpo, lista.length ? lista.map(function (r) {
        return h('tr', {}, h('td', {}, fecha(r.fecha, true)), h('td', {}, r.usuario), h('td', {}, r.accion), h('td', {}, r.objeto), h('td', {}, r.detalle));
      }) : [h('tr', {}, h('td', { colspan: 5 }, 'Sin movimientos.'))]);
    } catch (e) { cuerpo.replaceChildren(h('tr', {}, h('td', { colspan: 5 }, e.message))); }
  }

  /* ===================================================================== */
  cargarSesion();
  if (ses && !FG.DEMO) {
    FG.api('yo', {}, ses.token).then(function (r) { Object.assign(ses, r); guardarSesion(); ir(); })
      .catch(function () { ses = null; guardarSesion(); ir(); });
  } else ir();
})();
