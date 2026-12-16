/* Formularios GES · layout en Excel para cargar y descargar formularios.
 * Requiere SheetJS (XLSX), que el panel carga solo cuando se usa.
 *
 * Hojas del layout:
 *   Formulario  → una fila por ajuste (Campo | Valor)
 *   Preguntas   → una fila por pregunta; Tipo = «Sección» inicia una sección nueva
 */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis;
  const FG = G.FG = G.FG || {};

  const norm = function (s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
  const SI = ['si', 'x', '1', 'true', 'verdadero', 'yes', 'obligatoria', 'activo'];
  const esSi = function (v) { return v === true || SI.indexOf(norm(v)) >= 0; };
  const txt = function (v, max) { return String(v == null ? '' : v).trim().slice(0, max || 1000); };

  /* ---------- tipos aceptados ---------- */
  const ALIAS = {
    seccion: 'seccion', nuevaseccion: 'seccion',
    textocorto: 'texto_corto', respuestacorta: 'texto_corto', texto: 'texto_corto', abierta: 'texto_corto',
    parrafo: 'parrafo', textolargo: 'parrafo', comentario: 'parrafo', abiertalarga: 'parrafo',
    numero: 'numero', numerico: 'numero',
    correo: 'correo', email: 'correo', correoelectronico: 'correo',
    telefono: 'telefono', celular: 'telefono',
    fecha: 'fecha', hora: 'hora',
    opcionunica: 'opcion_unica', opcionmultiple: 'opcion_unica', unarespuesta: 'opcion_unica', radio: 'opcion_unica',
    casillas: 'casillas', variasrespuestas: 'casillas', seleccionmultiple: 'casillas', checkbox: 'casillas',
    lista: 'lista', listadesplegable: 'lista', desplegable: 'lista',
    sino: 'si_no',
    escala: 'escala_lineal', escalalineal: 'escala_lineal', nps: 'escala_lineal',
    calificacion: 'calificacion', estrellas: 'calificacion',
    cuadricula: 'cuadricula_unica', matriz: 'cuadricula_unica', cuadriculaunica: 'cuadricula_unica',
    cuadriculacasillas: 'cuadricula_casillas', matrizcasillas: 'cuadricula_casillas',
    archivo: 'archivo', subirarchivo: 'archivo', cargadearchivo: 'archivo',
    foto: 'foto', fotografia: 'foto', imagen: 'foto',
    informativo: 'texto_info', textoinformativo: 'texto_info', instrucciones: 'texto_info', textoimagenovideo: 'texto_info'
  };
  function tipoDe(v) {
    const n = norm(v);
    if (!n) return '';
    if (ALIAS[n]) return ALIAS[n];
    for (const k in FG.TIPOS) { if (norm(k) === n || norm(FG.TIPOS[k].n) === n) return k; }
    return '';
  }
  const ICONOS = { estrella: 'estrella', estrellas: 'estrella', corazon: 'corazon', corazones: 'corazon', pulgar: 'pulgar', pulgares: 'pulgar', cara: 'cara', caritas: 'cara' };
  const GRUPOS = { imagen: 'imagen', imagenes: 'imagen', pdf: 'pdf', word: 'word', excel: 'excel', csv: 'excel', powerpoint: 'presentacion', presentacion: 'presentacion', video: 'video', audio: 'audio' };

  /* ---------- columnas del layout ---------- */
  const COLS = ['Tipo', 'Código', 'Pregunta', 'Ayuda', 'Obligatoria', 'Opciones', 'Filas', 'Columnas', 'Mínimo', 'Máximo', 'Etiqueta inicial', 'Etiqueta final', 'Incluir Otro', 'Orden aleatorio', 'Detalle',
    'Valores', 'Peso', 'Dimensión', 'Invertir'];
  const CAMPOS = [
    ['Título', 'titulo'], ['Descripción', 'descripcion'], ['Mensaje final', 'mensajeFinal'], ['Mensaje cuando está cerrado', 'mensajeCerrado'],
    ['Tema', 'tema'], ['Estilo de opciones', 'estiloOpciones'], ['Color principal', 'primario'], ['Letra de títulos', 'fuenteTitulos'], ['Letra del texto', 'fuenteTexto'],
    ['Numerar preguntas', 'numerarPreguntas'], ['Mostrar barra de avance', 'mostrarProgreso'], ['Permitir enviar otra respuesta', 'otraRespuesta'],
    ['Abre el', 'apertura'], ['Cierra el', 'cierre'], ['Límite de respuestas', 'limiteRespuestas'],
    ['Puntuación', 'puntuacion'], ['Método de puntuación', 'metodo'], ['Niveles de puntuación', 'niveles']
  ];

  /* ---------- puntuación ---------- */
  const NO_CUENTA = /^(-|—|na|n\/a|nocuenta|noaplica|vacio)$/;
  const numero = function (v) { if (typeof v === 'number') return v; const s = String(v == null ? '' : v).trim().replace(',', '.'); return s !== '' && isFinite(Number(s)) ? Number(s) : NaN; };
  const COLOR_NOMBRE = { verde: 'ok', amarillo: 'warn', naranja: 'warn', ambar: 'warn', rojo: 'bad', azul: 'azul', gris: 'gris' };
  function colorDe(texto) {
    const n = norm(texto);
    for (const k in COLOR_NOMBRE) { if (n.indexOf(k) >= 0) return COLOR_NOMBRE[k]; }
    return 'gris';
  }
  /** «4.2 = Verde | 3.5 = Amarillo | 0 = Rojo»; el color sale del nombre o de «(verde)» al final. */
  function leerNiveles(v) {
    const out = [], malos = [];
    String(v == null ? '' : v).split(/\r?\n|\||;/).map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (p) {
      const m = /^(-?\d+(?:[.,]\d+)?)\s*[=:]?\s*(.*)$/.exec(p);
      if (!m) { malos.push(p); return; }
      let etq = m[2].trim(), color = '';
      const c = /\(([^)]+)\)\s*$/.exec(etq);
      if (c && colorDe(c[1]) !== 'gris') { color = colorDe(c[1]); etq = etq.slice(0, c.index).trim(); }
      out.push({ desde: Number(m[1].replace(',', '.')), etiqueta: etq.slice(0, 40), color: color || colorDe(etq) });
    });
    return { rangos: out.slice(0, 10), malos: malos };
  }
  function escribirNiveles(rangos) {
    return (rangos || []).filter(function (r) { return r.desde !== '' && r.desde != null; }).map(function (r) {
      const etq = r.etiqueta || '';
      return r.desde + ' = ' + etq + (colorDe(etq) === (r.color || 'gris') ? '' : ' (' + (FG.COLORES_NIVEL[r.color] || 'Gris').toLowerCase() + ')');
    }).join(' | ');
  }

  /** Lista de una celda: un elemento por renglón o separado con «|». «[ID] Texto» fija el identificador. */
  function lista(v, pref, max, avisos, donde) {
    const partes = String(v == null ? '' : v).split(/\r?\n|\|/).map(function (x) { return x.trim(); }).filter(Boolean);
    const usados = {};
    return partes.map(function (p, i) {
      let id = '', t = p;
      const m = /^\[([A-Za-z0-9_-]{1,40})\]\s*(.*)$/.exec(p);
      if (m) { id = m[1]; t = m[2]; }
      if (!id || usados[id]) {
        if (id && avisos) avisos.push(donde + ': el identificador [' + id + '] está repetido; se asignó otro.');
        let n = i + 1; while (usados[pref + n]) n++; id = pref + n;
      }
      usados[id] = true;
      return { id: id, texto: t.slice(0, max) };
    });
  }

  function fechaLocal(v) {
    if (v == null || v === '') return '';
    let d = null;
    if (v instanceof Date) d = v;
    else {
      const s = String(v).trim();
      let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(s);
      if (m) d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
      m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(s);
      if (!d && m) d = new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0));
    }
    if (!d || isNaN(d)) return null;
    const p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function hoja(wb, nombre) {
    const k = wb.SheetNames.find(function (n) { return norm(n) === norm(nombre); });
    return k ? wb.Sheets[k] : null;
  }

  /* =====================================================================
   * LEER LAYOUT → definición de formulario
   * ===================================================================== */
  FG.leerLayout = function (XLSX, datos) {
    const errores = [], avisos = [];
    const b = new Uint8Array(datos.buffer ? datos.buffer.slice(datos.byteOffset, datos.byteOffset + datos.byteLength) : datos);
    const esLibro = (b[0] === 0x50 && b[1] === 0x4B) || (b[0] === 0xD0 && b[1] === 0xCF);
    let wb;
    if (esLibro) wb = XLSX.read(b, { type: 'array', cellDates: true });
    else {
      /* CSV o texto: Excel lo guarda en UTF-8 («CSV UTF-8») o en Windows-1252 («CSV») */
      let texto;
      try { texto = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { texto = new TextDecoder('windows-1252').decode(b); }
      // raw: el CSV se lee como texto; si no, «1,5» (decimal en español) se convierte en 15.
      wb = XLSX.read(texto.replace(/^﻿/, ''), { type: 'string', raw: true });
    }
    const def = FG.definicionVacia('Formulario sin título');
    def.secciones = [];
    def.ajustes.numerarPreguntas = false;
    const P = { activo: false, metodo: 'promedio', rangos: [] };
    let activoExplicito = false;

    /* Hoja Formulario */
    const hf = hoja(wb, 'Formulario');
    if (hf) {
      const mapa = {};
      CAMPOS.forEach(function (c) { mapa[norm(c[0])] = c[1]; });
      mapa.nombre = 'titulo'; mapa.instrucciones = 'descripcion'; mapa.mensajedeagradecimiento = 'mensajeFinal';
      XLSX.utils.sheet_to_json(hf, { header: 1, defval: '', raw: true }).forEach(function (r, i) {
        const campo = mapa[norm(r[0])];
        const v = r[1];
        if (!campo || v === '' || v == null) return;
        const T = def.tema, A = def.ajustes;
        switch (campo) {
          case 'titulo': def.titulo = txt(v, 150); break;
          case 'descripcion': def.descripcion = txt(v, 5000); break;
          case 'mensajeFinal': A.mensajeFinal = txt(v, 1000); break;
          case 'mensajeCerrado': A.mensajeCerrado = txt(v, 500); break;
          case 'tema': {
            const t = FG.TEMAS.find(function (x) { return norm(x.id) === norm(v) || norm(x.n) === norm(v); });
            if (t) { ['primario', 'fondo', 'fondo2', 'tarjeta', 'texto', 'tipoFondo', 'fuenteTitulos', 'fuenteTexto', 'esquinas'].forEach(function (k) { T[k] = t[k]; }); T.preset = t.id; }
            else avisos.push('Formulario, fila ' + (i + 1) + ': no existe el tema «' + v + '»; se usó Corporativo GES.');
            break;
          }
          case 'estiloOpciones': T.estiloOpciones = norm(v).indexOf('boton') === 0 ? 'botones' : 'lista'; break;
          case 'primario':
            if (/^#?[0-9a-fA-F]{6}$/.test(String(v).trim())) { T.primario = ('#' + String(v).trim().replace('#', '')).toUpperCase(); T.preset = ''; }
            else avisos.push('Formulario, fila ' + (i + 1) + ': el color «' + v + '» no es #RRGGBB; se ignoró.');
            break;
          case 'fuenteTitulos': case 'fuenteTexto': {
            const f = FG.FUENTES.find(function (x) { return norm(x) === norm(v); });
            if (f) { T[campo] = f; T.preset = ''; } else avisos.push('Formulario, fila ' + (i + 1) + ': la letra «' + v + '» no está disponible; se ignoró.');
            break;
          }
          case 'numerarPreguntas': case 'mostrarProgreso': case 'otraRespuesta': A[campo] = esSi(v); break;
          case 'apertura': case 'cierre': {
            const f = fechaLocal(v);
            if (f === null) avisos.push('Formulario, fila ' + (i + 1) + ': la fecha «' + v + '» no se entendió; usa AAAA-MM-DD HH:MM.'); else A[campo] = f;
            break;
          }
          case 'limiteRespuestas': A.limiteRespuestas = Math.max(0, Math.floor(Number(v) || 0)); break;
          case 'puntuacion': P.activo = esSi(v); activoExplicito = true; break;
          case 'metodo': {
            const n = norm(v);
            const k = Object.keys(FG.METODOS).find(function (m) { return n.indexOf(m) >= 0 || norm(FG.METODOS[m].n) === n; });
            if (k) P.metodo = k; else avisos.push('Formulario, fila ' + (i + 1) + ': método «' + v + '» no reconocido; usa Promedio, Suma o Porcentaje. Se usó Promedio.');
            break;
          }
          case 'niveles': {
            const nv = leerNiveles(v);
            P.rangos = nv.rangos;
            if (nv.malos.length) avisos.push('Formulario, fila ' + (i + 1) + ': no se entendió el nivel «' + nv.malos[0] + '». Escribe «valor = nombre», por ejemplo 4.2 = Verde.');
            break;
          }
        }
      });
    }

    /* Hoja Preguntas */
    const hp = hoja(wb, 'Preguntas') || wb.Sheets[wb.SheetNames.find(function (n) { return norm(n) !== 'formulario' && norm(n) !== 'instrucciones' && norm(n) !== 'tipos'; })];
    if (!hp) { errores.push('El archivo no tiene la hoja «Preguntas».'); return { def: def, errores: errores, avisos: avisos }; }
    const filas = XLSX.utils.sheet_to_json(hp, { header: 1, defval: '', raw: true });
    const iEnc = filas.findIndex(function (r) { return r.some(function (c) { return norm(c) === 'tipo'; }) && r.some(function (c) { return norm(c) === 'pregunta'; }); });
    if (iEnc < 0) { errores.push('En la hoja «Preguntas» no encontré los encabezados «Tipo» y «Pregunta».'); return { def: def, errores: errores, avisos: avisos }; }
    const col = {};
    filas[iEnc].forEach(function (c, j) { col[norm(c)] = j; });
    const val = function (r, nombre) { const j = col[norm(nombre)]; return j == null ? '' : r[j]; };
    const num = function (v) { return v === '' || v == null || !isFinite(Number(v)) ? '' : Number(v); };

    const codigos = {};
    let sec = null, nAuto = 0;
    const nuevaSeccion = function (titulo, desc) {
      sec = { id: 's' + (def.secciones.length + 1), titulo: titulo, descripcion: desc, imagen: '', siguiente: 'siguiente', preguntas: [] };
      def.secciones.push(sec);
    };

    for (let i = iEnc + 1; i < filas.length; i++) {
      const r = filas[i];
      const fila = 'Fila ' + (i + 1);
      const tipoTxt = val(r, 'Tipo'), titulo = txt(val(r, 'Pregunta'), 1000);
      if (norm(tipoTxt) === '' && titulo === '' && norm(val(r, 'Opciones')) === '') continue;
      const tipo = tipoDe(tipoTxt);
      if (!tipo) { errores.push(fila + ': el tipo «' + (tipoTxt || '(vacío)') + '» no existe. Revisa la hoja «Tipos».'); continue; }
      if (tipo === 'seccion') { nuevaSeccion(txt(titulo, 200), txt(val(r, 'Ayuda'), 3000)); continue; }
      if (!sec) nuevaSeccion('', '');

      let codigo = String(val(r, 'Código') || '').trim();
      if (codigo && !/^[A-Za-z0-9_]{1,30}$/.test(codigo)) { errores.push(fila + ': el código «' + codigo + '» solo puede tener letras sin acento, números y guion bajo (máximo 30).'); continue; }
      if (!codigo && tipo !== 'texto_info') { do { nAuto++; codigo = 'P' + nAuto; } while (codigos[codigo]); }
      if (!codigo) codigo = 'INFO' + (i + 1);
      if (codigos[codigo]) { errores.push(fila + ': el código «' + codigo + '» ya se usó en la ' + codigos[codigo] + '.'); continue; }
      codigos[codigo] = fila.toLowerCase();

      const q = FG.nuevaPregunta(tipo, codigo);
      q.id = 'q' + (i + 1);
      q.titulo = titulo;
      q.ayuda = txt(val(r, 'Ayuda'), 2000);
      q.obligatoria = tipo !== 'texto_info' && esSi(val(r, 'Obligatoria'));
      const c = q.config;
      const mn = num(val(r, 'Mínimo')), mx = num(val(r, 'Máximo'));
      const detalle = String(val(r, 'Detalle') || '').trim();
      const nombre = fila + ' (' + codigo + ')';

      if (!titulo && tipo !== 'texto_info') errores.push(nombre + ': falta el texto de la pregunta.');
      if (['opcion_unica', 'casillas', 'lista'].indexOf(tipo) >= 0) {
        q.opciones = lista(val(r, 'Opciones'), 'o', 500, avisos, nombre);
        if (!q.opciones.length) errores.push(nombre + ': escribe las opciones en la columna «Opciones», una por renglón o separadas con |.');
        if (tipo !== 'lista') { c.otro = esSi(val(r, 'Incluir Otro')); c.aleatorio = esSi(val(r, 'Orden aleatorio')); }
        if (tipo === 'casillas') { c.min = mn; c.max = mx; }
      }
      if (tipo.indexOf('cuadricula') === 0) {
        q.filas = lista(val(r, 'Filas'), 'f', 300, avisos, nombre);
        q.columnas = lista(val(r, 'Columnas'), 'c', 200, avisos, nombre);
        if (!q.filas.length || !q.columnas.length) errores.push(nombre + ': una cuadrícula necesita «Filas» y «Columnas».');
      }
      if (tipo === 'escala_lineal') {
        c.min = mn === 0 ? 0 : 1; c.max = mx === '' ? 5 : Math.max(2, Math.min(10, Math.round(mx)));
        if (mn !== '' && mn !== 0 && mn !== 1) avisos.push(nombre + ': la escala solo puede empezar en 0 o 1; se usó 1.');
        if (mx !== '' && (mx < 2 || mx > 10)) avisos.push(nombre + ': la escala termina entre 2 y 10; se usó ' + c.max + '.');
        c.etiquetaMin = txt(val(r, 'Etiqueta inicial'), 100); c.etiquetaMax = txt(val(r, 'Etiqueta final'), 100);
      }
      if (tipo === 'calificacion') {
        c.max = mx === '' ? 5 : Math.max(3, Math.min(10, Math.round(mx)));
        if (detalle) { const ic = ICONOS[norm(detalle)]; if (ic) c.icono = ic; else avisos.push(nombre + ': ícono «' + detalle + '» no reconocido; se usaron estrellas.'); }
      }
      if (tipo === 'numero') { c.min = mn; c.max = mx; }
      if (tipo === 'archivo') {
        c.maxArchivos = mx === '' ? 1 : Math.max(1, Math.min(10, Math.round(mx)));
        c.tipos = detalle ? detalle.split(/[,;|\n]/).map(function (t) { return GRUPOS[norm(t)]; }).filter(Boolean) : [];
        c.tipos = c.tipos.filter(function (t, k) { return c.tipos.indexOf(t) === k; });
      }
      if (tipo === 'foto') { c.maxArchivos = mx === '' ? 3 : Math.max(1, Math.min(5, Math.round(mx))); c.soloCamara = norm(detalle).indexOf('solocamara') >= 0; }
      if (tipo === 'texto_info' && detalle) {
        if (/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(detalle)) c.video = detalle; else avisos.push(nombre + ': en «Detalle» solo se acepta un enlace de YouTube.');
      }
      /* Puntuación: la pregunta cuenta si tiene Valores, Peso, Dimensión o Invertir */
      const vTxt = String(val(r, 'Valores') == null ? '' : val(r, 'Valores')).trim();
      const pesoV = val(r, 'Peso'), dimTxt = txt(val(r, 'Dimensión'), 60), invV = val(r, 'Invertir');
      if (vTxt || String(pesoV).trim() !== '' || dimTxt || esSi(invV)) {
        if (FG.PUNTUABLES.indexOf(tipo) < 0) avisos.push(nombre + ': «' + (FG.TIPOS[tipo] || {}).n + '» no se puede puntuar; se ignoraron Valores, Peso y Dimensión.');
        else {
          const p = { incluir: true, valores: {}, peso: 1, dimension: dimTxt, invertir: esSi(invV) };
          if (String(pesoV).trim() !== '') {
            const w = numero(pesoV);
            if (isFinite(w) && w >= 0) p.peso = w; else errores.push(nombre + ': el peso «' + pesoV + '» debe ser un número mayor o igual a 0.');
          }
          const lst = FG.listaValuada(q);
          if (vTxt && !lst) avisos.push(nombre + ': en escalas y calificaciones vale el número elegido; se ignoró «Valores».');
          if (vTxt && lst) {
            const partes = vTxt.split(/\r?\n|\||;/).map(function (x) { return x.trim(); });
            if (partes.length > 1 && partes[partes.length - 1] === '' && partes.length === lst.length + 1) partes.pop();
            const que = tipo === 'cuadricula_unica' ? 'columnas' : 'opciones';
            if (partes.length !== lst.length) avisos.push(nombre + ': «Valores» tiene ' + partes.length + ' elementos y hay ' + lst.length + ' ' + que + '; se asignaron en orden.');
            partes.forEach(function (x, k) {
              if (k >= lst.length || x === '' || NO_CUENTA.test(norm(x) || x)) return;
              const n = numero(x);
              if (isFinite(n)) p.valores[lst[k].id] = n;
              else errores.push(nombre + ': en «Valores» el elemento ' + (k + 1) + ' («' + x + '») no es un número. Usa - para «no cuenta».');
            });
          }
          if (lst && !Object.keys(p.valores).length) avisos.push(nombre + ': cuenta para el puntaje pero no tiene «Valores»; no sumará hasta que se los asignes.');
          q.puntaje = p;
        }
      }
      const todo = [q.titulo, q.ayuda].concat(q.opciones.map(function (o) { return o.texto; })).join(' ');
      if (/pendiente/i.test(todo)) avisos.push(nombre + ': contiene la palabra «PENDIENTE». Revísala antes de publicar.');
      sec.preguntas.push(q);
    }
    if (!def.secciones.length || !def.secciones.some(function (s) { return s.preguntas.length; })) errores.push('El layout no tiene preguntas.');
    const conPuntaje = def.secciones.some(function (s) { return s.preguntas.some(function (q) { return q.puntaje; }); });
    if (!activoExplicito && conPuntaje) P.activo = true;
    if (P.activo || conPuntaje || P.rangos.length) def.puntuacion = P;
    if (P.activo && !conPuntaje) avisos.push('La puntuación está activa pero ninguna pregunta tiene Valores, Peso o Dimensión.');
    def.secciones.forEach(function (s, k) { if (!s.preguntas.length && def.secciones.length > 1) avisos.push('La sección ' + (k + 1) + (s.titulo ? ' «' + s.titulo + '»' : '') + ' no tiene preguntas.'); });
    return { def: def, errores: errores.slice(0, 30), avisos: avisos.slice(0, 30) };
  };

  /* =====================================================================
   * ESCRIBIR LAYOUT ← definición de formulario
   * ===================================================================== */
  function listaTexto(items, pref) {
    return (items || []).map(function (o, i) { return (o.id === pref + (i + 1) ? '' : '[' + o.id + '] ') + o.texto; }).join('\n');
  }
  function fechaTexto(v) { return v ? String(v).replace('T', ' ') : ''; }

  FG.escribirLayout = function (XLSX, def) {
    const T = FG.temaCompleto(def.tema), A = def.ajustes || {};
    const preset = FG.TEMAS.find(function (t) { return t.id === T.preset; });
    const siNo = function (b) { return b ? 'Sí' : 'No'; };

    const instr = [
      ['LAYOUT PARA CARGAR FORMULARIOS · ' + ((G.FG_CONFIG && G.FG_CONFIG.MARCA) || 'Formularios GES')],
      [''],
      ['1. En la hoja «Formulario» escribe el título, la descripción y los ajustes. Deja en blanco lo que no uses.'],
      ['2. En la hoja «Preguntas» escribe una fila por pregunta. La columna «Tipo» debe tener uno de los nombres de la hoja «Tipos».'],
      ['3. Para empezar una sección nueva, escribe una fila con Tipo = Sección; su título va en «Pregunta» y su descripción en «Ayuda».'],
      ['4. Opciones, Filas y Columnas: una por renglón dentro de la celda (Alt + Enter) o separadas con |.'],
      ['   Si quieres fijar el identificador de una fila de cuadrícula, escríbelo entre corchetes: [R1] El área responde a tiempo.'],
      ['8. Puntuación (opcional): llena «Valores», «Peso», «Dimensión» o «Invertir» en las preguntas que deben contar.'],
      ['   Valores: un número por opción (o por columna en cuadrículas), en el mismo orden y separados con |. Ej.: 1 | 2 | 3 | 4 | 5 | -'],
      ['   Usa - en la opción que no debe contar, como «No aplica». En escalas y calificaciones vale el número elegido: solo llena Peso o Dimensión.'],
      ['   En la hoja «Formulario» define el método (Promedio, Suma o Porcentaje) y los niveles: 4.2 = Verde | 3.5 = Amarillo | 0 = Rojo'],
      ['   Los valores no se muestran a quien responde; solo se usan en los resultados del panel.'],
      ['5. «Código» es el nombre de la columna en la hoja de respuestas. Si lo dejas vacío se numera solo (P1, P2…). Sin acentos ni espacios.'],
      ['6. «Obligatoria», «Incluir Otro» y «Orden aleatorio»: escribe Sí o déjalo vacío.'],
      ['7. Carga el archivo en el panel: Nuevo formulario › Cargar layout. Se crea como borrador para que lo revises antes de publicar.'],
      [''],
      ['No se cargan desde el layout: imágenes, saltos entre secciones ni logo. Agrégalos en el editor después de cargar.']
    ];
    const form = [['Campo', 'Valor', 'Notas']].concat([
      ['Título', def.titulo || '', 'Obligatorio'],
      ['Descripción', def.descripcion || '', 'Instrucciones, tiempo estimado, aviso de privacidad'],
      ['Mensaje final', A.mensajeFinal || '', 'Se muestra al enviar'],
      ['Mensaje cuando está cerrado', A.mensajeCerrado || '', ''],
      ['Tema', preset ? preset.n : 'Corporativo GES', FG.TEMAS.map(function (t) { return t.n; }).join(', ')],
      ['Estilo de opciones', T.estiloOpciones === 'botones' ? 'Botones' : 'Lista', 'Lista o Botones'],
      ['Color principal', preset ? '' : T.primario, 'Opcional, formato #RRGGBB; reemplaza el color del tema'],
      ['Letra de títulos', preset ? '' : T.fuenteTitulos, 'Opcional: ' + FG.FUENTES.join(', ')],
      ['Letra del texto', preset ? '' : T.fuenteTexto, 'Opcional'],
      ['Numerar preguntas', siNo(A.numerarPreguntas), 'Sí o No'],
      ['Mostrar barra de avance', siNo(A.mostrarProgreso !== false), 'Sí o No'],
      ['Permitir enviar otra respuesta', siNo(A.otraRespuesta !== false), 'Sí o No'],
      ['Abre el', fechaTexto(A.apertura), 'Opcional, AAAA-MM-DD HH:MM'],
      ['Cierra el', fechaTexto(A.cierre), 'Opcional, AAAA-MM-DD HH:MM'],
      ['Límite de respuestas', A.limiteRespuestas || '', 'Opcional'],
      ['Puntuación', def.puntuacion && def.puntuacion.activo ? 'Sí' : 'No', 'Sí para calcular puntaje con Valores, Peso y Dimensión de la hoja Preguntas'],
      ['Método de puntuación', FG.METODOS[(def.puntuacion || {}).metodo] ? FG.METODOS[def.puntuacion.metodo].n : FG.METODOS.promedio.n, 'Promedio ponderado, Suma ponderada o Porcentaje del máximo'],
      ['Niveles de puntuación', escribirNiveles((def.puntuacion || {}).rangos), 'Ej.: 4.2 = Verde | 3.5 = Amarillo | 0 = Rojo. Cada nivel aplica desde su valor hacia arriba']
    ]);
    const preg = [COLS];
    (def.secciones || []).forEach(function (s, si) {
      if (si > 0 || s.titulo || s.descripcion) preg.push(['Sección', '', s.titulo || '', s.descripcion || '']);
      (s.preguntas || []).forEach(function (q) {
        const c = q.config || {};
        const r = new Array(COLS.length).fill('');
        const put = function (k, v) { r[COLS.indexOf(k)] = v == null ? '' : v; };
        put('Tipo', (FG.TIPOS[q.tipo] || {}).n || q.tipo);
        put('Código', q.tipo === 'texto_info' ? '' : q.codigo);
        put('Pregunta', q.titulo); put('Ayuda', q.ayuda);
        if (q.tipo !== 'texto_info') put('Obligatoria', q.obligatoria ? 'Sí' : '');
        if (['opcion_unica', 'casillas', 'lista'].indexOf(q.tipo) >= 0) put('Opciones', listaTexto(q.opciones, 'o'));
        if (q.tipo.indexOf('cuadricula') === 0) { put('Filas', listaTexto(q.filas, 'f')); put('Columnas', listaTexto(q.columnas, 'c')); }
        if (q.tipo === 'escala_lineal') { put('Mínimo', c.min === 0 ? 0 : (c.min || 1)); put('Máximo', c.max || 5); put('Etiqueta inicial', c.etiquetaMin); put('Etiqueta final', c.etiquetaMax); }
        if (q.tipo === 'calificacion') { put('Máximo', c.max || 5); put('Detalle', c.icono || 'estrella'); }
        if (q.tipo === 'numero' || q.tipo === 'casillas') { put('Mínimo', c.min); put('Máximo', c.max); }
        if (q.tipo === 'opcion_unica' || q.tipo === 'casillas') { put('Incluir Otro', c.otro ? 'Sí' : ''); put('Orden aleatorio', c.aleatorio ? 'Sí' : ''); }
        if (q.tipo === 'archivo') { put('Máximo', c.maxArchivos || 1); put('Detalle', (c.tipos || []).join(', ')); }
        if (q.tipo === 'foto') { put('Máximo', c.maxArchivos || 3); put('Detalle', c.soloCamara ? 'solo cámara' : ''); }
        if (q.tipo === 'texto_info') put('Detalle', c.video || '');
        const p = FG.puntua(q);
        if (p) {
          const lst = FG.listaValuada(q);
          if (lst) put('Valores', lst.map(function (o) { const v = (p.valores || {})[o.id]; return v === undefined || v === null || v === '' ? '-' : v; }).join(' | '));
          put('Peso', p.peso === undefined || p.peso === '' ? 1 : p.peso);
          put('Dimensión', p.dimension || '');
          put('Invertir', p.invertir ? 'Sí' : '');
        }
        preg.push(r);
      });
    });
    const tipos = [['Tipo (escríbelo así)', 'Para qué sirve', 'Columnas que usa']].concat([
      ['Sección', 'Empieza una sección nueva (otra pantalla)', 'Pregunta = título, Ayuda = descripción'],
      ['Respuesta corta', 'Texto de una línea', ''], ['Párrafo', 'Texto largo', ''],
      ['Número', 'Solo números', 'Mínimo, Máximo'], ['Correo electrónico', 'Valida formato de correo', ''], ['Teléfono', 'Valida formato de teléfono', ''],
      ['Fecha', 'Selector de fecha', ''], ['Hora', 'Selector de hora', ''],
      ['Opción única', 'Elegir una opción', 'Opciones, Incluir Otro, Orden aleatorio'],
      ['Casillas (varias respuestas)', 'Elegir varias opciones', 'Opciones, Mínimo y Máximo de elecciones, Incluir Otro, Orden aleatorio'],
      ['Lista desplegable', 'Elegir una opción de una lista larga', 'Opciones'],
      ['Sí / No', 'Dos opciones fijas', ''],
      ['Escala lineal', 'Número en una escala (0–10, 1–5…)', 'Mínimo (0 o 1), Máximo (2 a 10), Etiqueta inicial, Etiqueta final'],
      ['Calificación con íconos', 'Estrellas, corazones, pulgares o caritas', 'Máximo (3 a 10), Detalle = estrella, corazon, pulgar o cara'],
      ['Cuadrícula de opción única', 'Varias filas evaluadas con la misma escala', 'Filas, Columnas'],
      ['Cuadrícula de casillas', 'Varias filas con varias elecciones por fila', 'Filas, Columnas'],
      ['Subir archivo', 'Adjuntar documentos', 'Máximo = número de archivos, Detalle = pdf, imagen, word, excel, powerpoint, video, audio'],
      ['Foto (cámara o galería)', 'Tomar o elegir fotos', 'Máximo = número de fotos, Detalle = solo cámara'],
      ['Texto, imagen o video', 'Bloque informativo sin respuesta', 'Pregunta = título, Ayuda = texto, Detalle = enlace de YouTube']
    ]);

    const wb = XLSX.utils.book_new();
    const hI = XLSX.utils.aoa_to_sheet(instr); hI['!cols'] = [{ wch: 120 }];
    const hF = XLSX.utils.aoa_to_sheet(form); hF['!cols'] = [{ wch: 30 }, { wch: 70 }, { wch: 60 }];
    const hP = XLSX.utils.aoa_to_sheet(preg);
    hP['!cols'] = [{ wch: 26 }, { wch: 10 }, { wch: 60 }, { wch: 40 }, { wch: 11 }, { wch: 50 }, { wch: 50 }, { wch: 34 }, { wch: 9 }, { wch: 9 }, { wch: 18 }, { wch: 18 }, { wch: 11 }, { wch: 13 }, { wch: 24 }, { wch: 28 }, { wch: 8 }, { wch: 18 }, { wch: 10 }];
    hP['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(1, preg.length - 1), c: COLS.length - 1 } }) };
    const hT = XLSX.utils.aoa_to_sheet(tipos); hT['!cols'] = [{ wch: 30 }, { wch: 45 }, { wch: 90 }];
    XLSX.utils.book_append_sheet(wb, hI, 'Instrucciones');
    XLSX.utils.book_append_sheet(wb, hF, 'Formulario');
    XLSX.utils.book_append_sheet(wb, hP, 'Preguntas');
    XLSX.utils.book_append_sheet(wb, hT, 'Tipos');
    return wb;
  };
})();
