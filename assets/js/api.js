/* Formularios GES · comunicación con el servidor (Apps Script) y modo demostración. */
(function () {
  'use strict';
  const FG = window.FG = window.FG || {};
  const CFG = window.FG_CONFIG || {};
  FG.DEMO = !CFG.API_URL;

  class ErrorApi extends Error { constructor(m, codigo) { super(m); this.codigo = codigo || null; } }
  FG.ErrorApi = ErrorApi;

  /** Llama una acción del servidor. Usa text/plain para evitar la verificación CORS previa. */
  FG.api = async function (accion, datos, token) {
    if (FG.DEMO) return demo(accion, datos || {}, token);
    let r;
    try {
      r = await fetch(CFG.API_URL, {
        method: 'POST', redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ accion: accion, datos: datos || {}, token: token || null })
      });
    } catch (e) {
      throw new ErrorApi('No hay conexión con el servidor.', 'RED');
    }
    let j;
    try { j = await r.json(); } catch (e) { throw new ErrorApi('El servidor respondió algo inesperado (' + r.status + ').', 'RED'); }
    if (!j.ok) throw new ErrorApi(j.error || 'Error desconocido', j.codigo);
    return j.datos;
  };

  /* =====================================================================
   * MODO DEMOSTRACIÓN — imita al servidor con localStorage.
   * Sirve para probar el diseño sin instalar Apps Script.
   * ===================================================================== */
  const K = 'fg_demo_';
  const leer = function (k, d) { try { const v = localStorage.getItem(K + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const escribir = function (k, v) {
    try { localStorage.setItem(K + k, JSON.stringify(v)); }
    catch (e) { throw new ErrorApi('El navegador se quedó sin espacio para el modo demostración. Usa imágenes más ligeras o borra formularios de prueba.'); }
  };
  const ahora = function () { return new Date().toISOString(); };
  const nuevoId = function () { let s = 'f'; for (let i = 0; i < 11; i++) s += '0123456789abcdef'[Math.floor(Math.random() * 16)]; return s; };

  function indice() { return leer('indice', []); }
  function guardarIndice(x) { escribir('indice', x); }
  function fila(id) { const f = indice().find(function (x) { return x.id === id; }); if (!f) throw new ErrorApi('Formulario no encontrado.', 'NO_EXISTE'); return f; }
  function actualizarFila(id, cambios) { const ix = indice(); const f = ix.find(function (x) { return x.id === id; }); Object.assign(f, cambios); guardarIndice(ix); return f; }

  function disponible(f, pub) {
    const a = pub.ajustes || {}; const t = new Date();
    if (f.estado === 'cerrado') return { abierto: false, motivo: a.mensajeCerrado || 'Este formulario ya no acepta respuestas.' };
    if (a.apertura && t < new Date(a.apertura)) return { abierto: false, motivo: 'Este formulario abre el ' + new Date(a.apertura).toLocaleString('es-MX') + '.' };
    if (a.cierre && t > new Date(a.cierre)) return { abierto: false, motivo: a.mensajeCerrado || 'Este formulario ya cerró.' };
    if (Number(a.limiteRespuestas) > 0 && f.respuestas >= Number(a.limiteRespuestas)) return { abierto: false, motivo: a.mensajeCerrado || 'Este formulario alcanzó el límite de respuestas.' };
    return { abierto: true, motivo: '' };
  }

  function textoOpcion(q, id, resp) {
    if (id === '__otro') return 'Otro: ' + (resp[q.id + ':otro'] || '');
    const o = (q.opciones || []).find(function (x) { return x.id === id; }); return o ? o.texto : '';
  }

  async function demo(accion, d) {
    await new Promise(function (r) { setTimeout(r, 120); });
    const sesionDemo = { usuario: 'demo', nombre: 'Usuario de demostración', rol: 'admin', debeCambiar: false };
    switch (accion) {
      case 'login': return Object.assign({ token: 'demo' }, sesionDemo);
      case 'yo': return sesionDemo;
      case 'logout': return true;
      case 'password.cambiar': return sesionDemo;
      case 'formularios.listar':
        return indice().filter(function (f) { return d.archivados || f.estado !== 'archivado'; })
          .sort(function (a, b) { return b.actualizado < a.actualizado ? -1 : 1; });
      case 'formulario.crear': {
        const id = nuevoId();
        const def = d.def ? JSON.parse(JSON.stringify(d.def)) : FG.definicionVacia(d.titulo);
        def.id = id; def.titulo = d.titulo || def.titulo || 'Formulario sin título';
        escribir('def_' + id, { borrador: def, publicado: null });
        const ix = indice();
        ix.push({ id: id, titulo: def.titulo, estado: 'borrador', version: 0, pendiente: false, respuestas: 0, creado: ahora(), actualizado: ahora(), publicado: null, autor: 'demo' });
        guardarIndice(ix);
        return { id: id };
      }
      case 'formulario.obtener': {
        const f = fila(d.id); const doc = leer('def_' + d.id);
        return { resumen: f, def: doc.borrador, servidor: '1.2.0', publicado: doc.publicado ? { version: doc.publicado.version } : null, hojaUrl: null, carpetaUrl: null };
      }
      case 'formulario.guardar': {
        const f = fila(d.id); const doc = leer('def_' + d.id);
        doc.borrador = d.def; doc.borrador.id = d.id;
        escribir('def_' + d.id, doc);
        return actualizarFila(d.id, { titulo: d.def.titulo, actualizado: ahora(), pendiente: f.estado !== 'borrador' ? true : f.pendiente });
      }
      case 'formulario.publicar': {
        const f = fila(d.id); const doc = leer('def_' + d.id);
        const errores = FG.erroresParaPublicar(doc.borrador);
        if (errores.length) throw new ErrorApi('No se puede publicar: ' + errores.join(' '));
        const pub = JSON.parse(JSON.stringify(doc.borrador)); pub.version = (f.version || 0) + 1; pub.publicadoEn = ahora();
        doc.publicado = pub; escribir('def_' + d.id, doc);
        return actualizarFila(d.id, { version: pub.version, pendiente: false, publicado: ahora(), actualizado: ahora(), estado: f.estado === 'borrador' || f.estado === 'archivado' ? 'publicado' : f.estado });
      }
      case 'formulario.estado': {
        const f = fila(d.id);
        if (d.estado === 'publicado' && !f.version) throw new ErrorApi('Publica el formulario primero.');
        return actualizarFila(d.id, { estado: d.estado, actualizado: ahora() });
      }
      case 'formulario.duplicar': {
        const doc = leer('def_' + d.id);
        return demo('formulario.crear', { titulo: doc.borrador.titulo + ' (copia)', def: doc.borrador });
      }
      case 'formulario.publico': {
        const f = indice().find(function (x) { return x.id === d.id; });
        const doc = f && leer('def_' + d.id);
        if (!f || !doc) throw new ErrorApi('Formulario no encontrado.', 'NO_EXISTE');
        if (!doc.publicado || f.estado === 'borrador' || f.estado === 'archivado') throw new ErrorApi('Este formulario no está disponible.', 'NO_DISPONIBLE');
        const disp = disponible(f, doc.publicado);
        return { def: FG.sinClave(doc.publicado), abierto: disp.abierto, motivo: disp.motivo };
      }
      case 'respuesta.enviar': {
        const f = fila(d.formId); const doc = leer('def_' + d.formId); const pub = doc.publicado;
        const disp = disponible(f, pub); if (!disp.abierto) throw new ErrorApi(disp.motivo, 'CERRADO');
        const lista = leer('resp_' + d.formId, { columnas: ['Marca temporal', 'ID respuesta', 'Versión'], filas: [] });
        if (lista.filas.some(function (r) { return r[1] === d.respuestaId; })) return { duplicada: true };
        const celdas = {};
        FG.recorrido(pub, d.respuestas).forEach(function (si) {
          pub.secciones[si].preguntas.forEach(function (q) {
            const v = d.respuestas[q.id];
            if (q.tipo === 'texto_info') return;
            if (q.tipo.indexOf('cuadricula') === 0) {
              q.filas.forEach(function (fl) {
                const x = v && v[fl.id];
                const col = function (id) { const c = q.columnas.find(function (y) { return y.id === id; }); return c ? c.texto : ''; };
                celdas[q.codigo + '.' + fl.id] = x == null ? '' : Array.isArray(x) ? x.map(col).join('; ') : col(x);
              });
              return;
            }
            let val = '';
            if (q.tipo === 'archivo' || q.tipo === 'foto') val = (d.archivos[q.id] || []).map(function (a) { return '(demo) ' + a.nombre; }).join('\n');
            else if (q.tipo === 'opcion_unica' || q.tipo === 'lista') val = v ? textoOpcion(q, v, d.respuestas) : '';
            else if (q.tipo === 'casillas') val = Array.isArray(v) ? v.map(function (x) { return textoOpcion(q, x, d.respuestas); }).join('; ') : '';
            else if (q.tipo === 'si_no') val = v === 'si' ? 'Sí' : v === 'no' ? 'No' : '';
            else if (['numero', 'escala_lineal', 'calificacion'].indexOf(q.tipo) >= 0) val = v === undefined || v === '' ? '' : Number(v);
            else val = v == null ? '' : String(v);
            celdas[q.codigo] = val;
          });
        });
        Object.keys(celdas).forEach(function (k) { if (lista.columnas.indexOf(k) < 0) lista.columnas.push(k); });
        lista.filas.push(lista.columnas.map(function (c) {
          if (c === 'Marca temporal') return ahora(); if (c === 'ID respuesta') return d.respuestaId; if (c === 'Versión') return pub.version;
          return celdas.hasOwnProperty(c) ? celdas[c] : '';
        }));
        lista.filas.forEach(function (r) { while (r.length < lista.columnas.length) r.push(''); });
        escribir('resp_' + d.formId, lista);
        actualizarFila(d.formId, { respuestas: (f.respuestas || 0) + 1 });
        return { ok: true };
      }
      case 'respuestas.obtener': {
        const doc = leer('def_' + d.id); const lista = leer('resp_' + d.id, { columnas: [], filas: [] });
        return { columnas: lista.columnas, filas: lista.filas, def: doc.publicado || doc.borrador, hojaUrl: null };
      }
      case 'usuarios.listar': return [{ usuario: 'demo', nombre: 'Usuario de demostración', rol: 'admin', activo: true, ultimoAcceso: ahora() }];
      case 'usuarios.guardar': case 'usuarios.restablecer':
        throw new ErrorApi('Los usuarios se administran cuando el sistema está conectado a Apps Script.');
      case 'bitacora.listar': return [];
    }
    throw new ErrorApi('Acción no disponible en modo demostración: ' + accion);
  }

  /* ---------- utilidades compartidas con el panel ---------- */
  FG.definicionVacia = function (titulo) {
    return {
      titulo: titulo || 'Formulario sin título', descripcion: '',
      tema: Object.assign({}, FG.TEMA_BASE),
      ajustes: { mostrarProgreso: true, otraRespuesta: true, numerarPreguntas: false, mensajeFinal: '¡Gracias! Tu respuesta se registró.', mensajeCerrado: '', apertura: '', cierre: '', limiteRespuestas: 0 },
      secciones: [{ id: 's1', titulo: '', descripcion: '', imagen: '', siguiente: 'siguiente', preguntas: [Object.assign(FG.nuevaPregunta('opcion_unica', 'P1'), { titulo: 'Pregunta sin título' })] }]
    };
  };

  FG.erroresParaPublicar = function (def) {
    const e = []; let n = 0;
    def.secciones.forEach(function (s, si) {
      s.preguntas.forEach(function (q) {
        if (q.tipo === 'texto_info') return; n++;
        if (!String(q.titulo || '').trim()) e.push('Hay una pregunta sin título en la sección ' + (si + 1) + '.');
        if (['opcion_unica', 'casillas', 'lista'].indexOf(q.tipo) >= 0 && !(q.opciones || []).length) e.push('«' + q.titulo + '» no tiene opciones.');
        if (q.tipo.indexOf('cuadricula') === 0 && (!(q.filas || []).length || !(q.columnas || []).length)) e.push('«' + q.titulo + '» necesita filas y columnas.');
      });
    });
    if (!n) e.push('Agrega al menos una pregunta.');
    return e.slice(0, 5);
  };

  FG.urlFormulario = function (id) {
    const base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
    return base + 'f.html?id=' + encodeURIComponent(id);
  };
})();
