/* Formularios GES · motor de formularios
 * Lo usan la pantalla de respuesta (f.html) y la vista previa del panel (index.html).
 * Todo texto del formulario se inserta como texto (nunca como HTML).
 */
(function () {
  'use strict';
  const FG = window.FG = window.FG || {};

  /* ---------- utilidades DOM ---------- */
  const PROPS = ['value', 'checked', 'selected', 'disabled', 'indeterminate'];
  function h(tag, attrs) {
    const el = tag === 'svg' || tag === 'path' || tag === 'circle'
      ? document.createElementNS('http://www.w3.org/2000/svg', tag)
      : document.createElement(tag);
    const props = {};
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (PROPS.indexOf(k) >= 0) { props[k] = v; continue; }
      if (k === 'class') el.setAttribute('class', v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
    for (let i = 2; i < arguments.length; i++) agregar(el, arguments[i]);
    for (const k in props) el[k] = props[k];
    return el;
  }
  function agregar(el, x) {
    if (x == null || x === false || x === '') return;
    if (Array.isArray(x)) { x.forEach(function (y) { agregar(el, y); }); return; }
    el.appendChild(x instanceof Node ? x : document.createTextNode(String(x)));
  }
  FG.h = h;
  FG.uid = function (pref) { return (pref || '') + Math.random().toString(36).slice(2, 8); };
  FG.uuid = function () {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  };
  FG.esImagen = function (v) { return typeof v === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,/.test(v); };

  /* ---------- catálogo ---------- */
  FG.TIPOS = {
    texto_corto: { n: 'Respuesta corta', g: 'Texto y datos', i: 'Aa', d: 'Texto libre de una línea. Ej.: nombre, puesto, número de empleado.' },
    parrafo: { n: 'Párrafo', g: 'Texto y datos', i: '¶', d: 'Texto libre largo, en varias líneas. Ej.: comentarios o sugerencias.' },
    numero: { n: 'Número', g: 'Texto y datos', i: '123', d: 'Solo acepta números; puedes fijar un mínimo y un máximo. Ej.: edad, años de antigüedad.' },
    correo: { n: 'Correo electrónico', g: 'Texto y datos', i: '@', d: 'Revisa que tenga formato de correo, como nombre@empresa.com.' },
    telefono: { n: 'Teléfono', g: 'Texto y datos', i: 'Tel', d: 'Revisa que sea un número de teléfono válido. Ej.: celular de contacto.' },
    fecha: { n: 'Fecha', g: 'Texto y datos', i: 'Día', d: 'Se elige en un calendario. Ej.: fecha de ingreso o de la visita.' },
    hora: { n: 'Hora', g: 'Texto y datos', i: 'Hr', d: 'Se elige la hora. Ej.: hora de entrada o de la incidencia.' },
    opcion_unica: { n: 'Opción única', g: 'Selección', i: '◉', d: 'Todas las opciones a la vista; se elige solo una. Ej.: giro, turno.' },
    casillas: { n: 'Casillas (varias respuestas)', g: 'Selección', i: '☐', d: 'Se pueden marcar varias opciones. Ej.: cursos que ha tomado.' },
    lista: { n: 'Lista desplegable', g: 'Selección', i: '▾', d: 'Menú que se abre para elegir una opción; ideal para listas largas. Ej.: sucursal, estado.' },
    si_no: { n: 'Sí / No', g: 'Selección', i: 'S/N', d: 'Dos botones para responder Sí o No. Ej.: ¿recibiste tu inducción?' },
    escala_lineal: { n: 'Escala lineal', g: 'Escalas', i: '1–5', d: 'Elegir un número en una escala (de 0 o 1 hasta 10) con etiquetas en los extremos. Ej.: del 0 al 10, ¿qué tanto nos recomendarías?' },
    calificacion: { n: 'Calificación con íconos', g: 'Escalas', i: '★', d: 'Calificar con estrellas, corazones, pulgares o caritas. Ej.: califica la atención recibida.' },
    cuadricula_unica: { n: 'Cuadrícula de opción única', g: 'Cuadrículas', i: '▦', d: 'Tabla: varias afirmaciones (filas) con la misma escala (columnas); una respuesta por fila. Ej.: satisfacción de 1 a 5.' },
    cuadricula_casillas: { n: 'Cuadrícula de casillas', g: 'Cuadrículas', i: '▩', d: 'Tabla donde se pueden marcar varias columnas por fila. Ej.: qué días usa cada servicio.' },
    archivo: { n: 'Subir archivo', g: 'Archivos y fotos', i: '⇪', d: 'Adjuntar documentos: PDF, Word, Excel, imágenes, etc. Se guardan en Drive.' },
    foto: { n: 'Foto (cámara o galería)', g: 'Archivos y fotos', i: '▣', d: 'Tomar una foto con el celular o elegirla de la galería. Ej.: evidencia de una visita.' },
    texto_info: { n: 'Texto, imagen o video', g: 'Contenido', i: 'T', d: 'Bloque sin respuesta para dar instrucciones o mostrar una imagen o un video de YouTube.' }
  };

  FG.nuevaPregunta = function (tipo, codigo) {
    const q = { id: FG.uid('q'), codigo: codigo, tipo: tipo, titulo: '', ayuda: '', obligatoria: false, imagen: '', opciones: [], filas: [], columnas: [], config: {} };
    const ops = function () { return [{ id: 'o1', texto: 'Opción 1' }, { id: 'o2', texto: 'Opción 2' }]; };
    switch (tipo) {
      case 'opcion_unica': q.opciones = ops(); q.config = { otro: false, aleatorio: false, saltos: false }; break;
      case 'casillas': q.opciones = ops(); q.config = { otro: false, aleatorio: false, min: '', max: '' }; break;
      case 'lista': q.opciones = ops(); q.config = { saltos: false }; break;
      case 'numero': q.config = { min: '', max: '' }; break;
      case 'escala_lineal': q.config = { min: 1, max: 5, etiquetaMin: '', etiquetaMax: '' }; break;
      case 'calificacion': q.config = { max: 5, icono: 'estrella' }; break;
      case 'cuadricula_unica': case 'cuadricula_casillas':
        q.filas = [{ id: 'f1', texto: 'Fila 1' }, { id: 'f2', texto: 'Fila 2' }];
        q.columnas = [{ id: 'c1', texto: 'Columna 1' }, { id: 'c2', texto: 'Columna 2' }];
        q.config = { todasFilas: true }; break;
      case 'archivo': q.config = { tipos: [], maxArchivos: 1, maxMB: 10 }; break;
      case 'foto': q.config = { maxArchivos: 3, soloCamara: false }; break;
      case 'texto_info': q.titulo = 'Título'; q.config = { video: '' }; break;
    }
    return q;
  };

  /* ---------- temas ---------- */
  FG.FUENTES = ['Montserrat', 'Poppins', 'Roboto', 'Open Sans', 'Lato', 'Nunito', 'Raleway', 'Source Sans 3', 'Work Sans', 'Oswald', 'Playfair Display', 'Merriweather', 'Lora', 'Bitter', 'Quicksand', 'Caveat'];
  FG.TEMA_BASE = {
    preset: 'ges', primario: '#015EA3', fondo: '#ECECEC', fondo2: '#FFFFFF', tarjeta: '#FFFFFF', texto: '#1E1B31',
    tipoFondo: 'solido', imagenFondo: '', oscurecer: 30, fuenteTitulos: 'Montserrat', fuenteTexto: 'Montserrat',
    tamano: 'normal', esquinas: 'rectas', ancho: 'normal', imagenEncabezado: '', altoEncabezado: 'medio',
    logo: '', posLogo: 'izquierda', alineacion: 'izquierda', estiloOpciones: 'lista',
    txtSiguiente: '', txtAnterior: '', txtEnviar: '', imagenFinal: ''
  };
  FG.TEMAS = [
    { id: 'ges', n: 'Corporativo GES', primario: '#015EA3', fondo: '#ECECEC', fondo2: '#FFFFFF', tarjeta: '#FFFFFF', texto: '#1E1B31', tipoFondo: 'solido', fuenteTitulos: 'Montserrat', fuenteTexto: 'Montserrat', esquinas: 'rectas' },
    { id: 'noche', n: 'Noche', primario: '#F0C479', fondo: '#19142E', fondo2: '#2E2850', tarjeta: '#241F3C', texto: '#FFFFFF', tipoFondo: 'degradado', fuenteTitulos: 'Montserrat', fuenteTexto: 'Montserrat', esquinas: 'rectas' },
    { id: 'calido', n: 'Cálido', primario: '#C2410C', fondo: '#FFF1E0', fondo2: '#FFE2C2', tarjeta: '#FFFFFF', texto: '#3B1F0E', tipoFondo: 'degradado', fuenteTitulos: 'Poppins', fuenteTexto: 'Poppins', esquinas: 'suaves' },
    { id: 'fresco', n: 'Fresco', primario: '#0F766E', fondo: '#E3F4F1', fondo2: '#FFFFFF', tarjeta: '#FFFFFF', texto: '#0F2A2A', tipoFondo: 'solido', fuenteTitulos: 'Nunito', fuenteTexto: 'Nunito', esquinas: 'redondas' },
    { id: 'salud', n: 'Salud', primario: '#1D4ED8', fondo: '#EAF1FB', fondo2: '#FFFFFF', tarjeta: '#FFFFFF', texto: '#0F1E3D', tipoFondo: 'solido', fuenteTitulos: 'Source Sans 3', fuenteTexto: 'Source Sans 3', esquinas: 'suaves' },
    { id: 'elegante', n: 'Elegante', primario: '#1E1B31', fondo: '#F4F1EA', fondo2: '#FFFFFF', tarjeta: '#FFFFFF', texto: '#1E1B31', tipoFondo: 'solido', fuenteTitulos: 'Playfair Display', fuenteTexto: 'Lato', esquinas: 'rectas' },
    { id: 'energia', n: 'Energía', primario: '#BE123C', fondo: '#FFE4E6', fondo2: '#FFF7ED', tarjeta: '#FFFFFF', texto: '#3F0D1A', tipoFondo: 'degradado', fuenteTitulos: 'Raleway', fuenteTexto: 'Raleway', esquinas: 'redondas' },
    { id: 'minimo', n: 'Mínimo', primario: '#111111', fondo: '#FFFFFF', fondo2: '#FFFFFF', tarjeta: '#FFFFFF', texto: '#111111', tipoFondo: 'solido', fuenteTitulos: 'Work Sans', fuenteTexto: 'Work Sans', esquinas: 'rectas' }
  ];
  FG.temaCompleto = function (t) { return Object.assign({}, FG.TEMA_BASE, t || {}); };

  function luminancia(hex) {
    const n = parseInt(String(hex).slice(1), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  FG.contraste = function (a, b) { const x = luminancia(a), y = luminancia(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  FG.textoSobre = function (hex) { return FG.contraste(hex, '#FFFFFF') >= FG.contraste(hex, '#1E1B31') ? '#FFFFFF' : '#1E1B31'; };

  const fuentesCargadas = {};
  FG.cargarFuentes = function (lista) {
    const faltan = lista.filter(function (f) { return f && !fuentesCargadas[f] && FG.FUENTES.indexOf(f) >= 0; });
    if (!faltan.length) return;
    faltan.forEach(function (f) { fuentesCargadas[f] = true; });
    const fam = faltan.map(function (f) { return 'family=' + encodeURIComponent(f).replace(/%20/g, '+') + ':wght@400;600;700'; }).join('&');
    document.head.appendChild(h('link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?' + fam + '&display=swap' }));
  };

  FG.aplicarTema = function (el, tema) {
    const T = FG.temaCompleto(tema);
    const s = el.style;
    s.setProperty('--fg-p', T.primario);
    s.setProperty('--fg-sp', FG.textoSobre(T.primario));
    s.setProperty('--fg-c', T.tarjeta);
    s.setProperty('--fg-t', T.texto);
    s.setProperty('--fg-r', { rectas: '0px', suaves: '8px', redondas: '18px' }[T.esquinas]);
    s.setProperty('--fg-w', { angosto: '640px', normal: '770px', ancho: '980px' }[T.ancho]);
    s.setProperty('--fg-z', { chico: '15px', normal: '16px', grande: '18px' }[T.tamano]);
    s.setProperty('--fg-ft', '"' + T.fuenteTitulos + '", "Helvetica Neue", Arial, sans-serif');
    s.setProperty('--fg-fx', '"' + T.fuenteTexto + '", "Helvetica Neue", Arial, sans-serif');
    // Si el texto no se lee sobre la tarjeta, el acento usa el color de texto
    s.setProperty('--fg-acento', FG.contraste(T.primario, T.tarjeta) >= 3 ? T.primario : T.texto);
    let fondo = T.fondo;
    if (T.tipoFondo === 'degradado') fondo = 'linear-gradient(160deg, ' + T.fondo + ', ' + T.fondo2 + ')';
    if (T.tipoFondo === 'imagen' && FG.esImagen(T.imagenFondo)) {
      const o = (Number(T.oscurecer) || 0) / 100;
      fondo = 'linear-gradient(rgba(0,0,0,' + o + '), rgba(0,0,0,' + o + ')), url("' + T.imagenFondo + '") center / cover no-repeat, ' + T.fondo;
    }
    s.background = fondo;
    el.classList.toggle('fg-botones', T.estiloOpciones === 'botones');
    el.classList.toggle('fg-centro', T.alineacion === 'centro');
    FG.cargarFuentes([T.fuenteTitulos, T.fuenteTexto]);
    return T;
  };

  /* ---------- navegación (misma lógica que el servidor) ---------- */
  FG.siguienteSeccion = function (def, i, resp) {
    const secs = def.secciones || [];
    const sec = secs[i];
    let destino = null;
    (sec.preguntas || []).forEach(function (q) {
      if ((q.tipo === 'opcion_unica' || q.tipo === 'lista') && q.config && q.config.saltos) {
        const op = (q.opciones || []).find(function (o) { return o.id === resp[q.id]; });
        if (op && op.irA) destino = op.irA;
      }
    });
    if (!destino) destino = sec.siguiente || 'siguiente';
    if (destino === 'enviar') return -1;
    if (destino !== 'siguiente') {
      const j = secs.findIndex(function (s) { return s.id === destino; });
      if (j > i) return j;
    }
    return i + 1 < secs.length ? i + 1 : -1;
  };
  FG.recorrido = function (def, resp) {
    const v = []; let i = 0, g = 0;
    while (i >= 0 && i < def.secciones.length && g++ < 200) { v.push(i); i = FG.siguienteSeccion(def, i, resp); }
    return v;
  };

  /* ---------- Puntuación (ponderaciones) ----------
   * La clave (valores, pesos, rangos) vive en la definición del panel. El servidor la quita antes de
   * entregar el formulario a quien responde. El cálculo se hace en el panel sobre las respuestas
   * guardadas, así que un cambio de valores se refleja también en respuestas ya recibidas. */
  FG.PUNTUABLES = ['opcion_unica', 'lista', 'casillas', 'si_no', 'escala_lineal', 'calificacion', 'cuadricula_unica'];
  FG.METODOS = {
    promedio: { n: 'Promedio ponderado', d: 'Promedio de los puntajes, cada pregunta multiplicada por su peso. Úsalo cuando todas las preguntas usan la misma escala (por ejemplo, de 1 a 5).' },
    suma: { n: 'Suma ponderada', d: 'Suma de los puntajes por su peso. Úsalo para exámenes o listas de verificación donde cada acierto suma puntos.' },
    porcentaje: { n: 'Porcentaje del máximo', d: 'Qué porcentaje del puntaje máximo posible se obtuvo (0 a 100). Úsalo cuando mezclas escalas distintas, por ejemplo 1–5 con 0–10.' }
  };
  FG.COLORES_NIVEL = { ok: 'Verde', warn: 'Amarillo', bad: 'Rojo', azul: 'Azul', gris: 'Gris' };
  const esNum = function (v) { return v !== '' && v != null && v !== true && v !== false && isFinite(Number(v)); };
  FG.puntua = function (q) { return FG.PUNTUABLES.indexOf(q.tipo) >= 0 && q.puntaje && q.puntaje.incluir ? q.puntaje : null; };
  FG.sinClave = function (def) {
    const d = JSON.parse(JSON.stringify(def));
    delete d.puntuacion; delete d.indicadores;
    (d.secciones || []).forEach(function (s) { (s.preguntas || []).forEach(function (q) { delete q.puntaje; }); });
    return d;
  };
  /** Opciones a las que se asigna valor según el tipo. */
  FG.listaValuada = function (q) {
    if (q.tipo === 'si_no') return [{ id: 'si', texto: 'Sí' }, { id: 'no', texto: 'No' }];
    if (q.tipo === 'cuadricula_unica') return q.columnas || [];
    if (['opcion_unica', 'lista', 'casillas'].indexOf(q.tipo) >= 0) return q.opciones || [];
    return null; // escalas: vale el número elegido
  };
  /**
   * Modo «respuesta correcta»: todas las opciones valen 0 o 1 y al menos una vale 1.
   * Devuelve los ids correctos, o null si la pregunta usa valores libres.
   */
  FG.correctas = function (q) {
    const p = q.puntaje;
    if (!p || !p.incluir || ['opcion_unica', 'lista', 'casillas', 'si_no'].indexOf(q.tipo) < 0) return null;
    const lst = FG.listaValuada(q) || [];
    const v = p.valores || {};
    const unos = [];
    for (let i = 0; i < lst.length; i++) {
      const x = v[lst[i].id];
      if (x !== 0 && x !== 1) return null;
      if (x === 1) unos.push(lst[i].id);
    }
    return unos.length ? unos : null;
  };
  /** [mínimo, máximo] posibles de una pregunta, o null si no tiene valores. */
  FG.rangoPuntaje = function (q, p) {
    const c = q.config || {};
    if (q.tipo === 'escala_lineal') return [c.min === 0 ? 0 : (Number(c.min) || 1), Number(c.max) || 5];
    if (q.tipo === 'calificacion') return [1, Number(c.max) || 5];
    const vs = (FG.listaValuada(q) || []).map(function (o) { return p.valores && p.valores[o.id]; }).filter(esNum).map(Number);
    if (!vs.length) return null;
    if (q.tipo === 'casillas' && FG.correctas(q)) return [0, 1]; // acierto o error
    if (q.tipo === 'casillas') {
      return [vs.filter(function (v) { return v < 0; }).reduce(function (a, b) { return a + b; }, 0), vs.filter(function (v) { return v > 0; }).reduce(function (a, b) { return a + b; }, 0)];
    }
    return [Math.min.apply(null, vs), Math.max.apply(null, vs)];
  };
  /**
   * Puntaje de una pregunta en una respuesta guardada (fila = { CODIGO: texto }).
   * q y p dan la clave (borrador); qTxt da los textos y el código con que se guardó (versión publicada).
   * opcFila: id de fila de cuadrícula para obtener solo esa fila.
   */
  FG.puntajePregunta = function (q, p, fila, qTxt, opcFila) {
    qTxt = qTxt || q;
    const rg = FG.rangoPuntaje(q, p);
    if (!rg) return null;
    const idDe = function (lista, t) { const o = (lista || []).find(function (x) { return x.texto === t; }); return o ? o.id : null; };
    const val = function (id) { return id != null && p.valores && esNum(p.valores[id]) ? Number(p.valores[id]) : null; };
    const inv = function (v) { return v == null ? null : (p.invertir ? rg[0] + rg[1] - v : v); };
    const celda = fila[qTxt.codigo];
    const txt = celda == null ? '' : String(celda);
    switch (q.tipo) {
      case 'opcion_unica': case 'lista': {
        const v = val(idDe(qTxt.opciones, txt));
        // Con respuesta correcta, «Otro» o cualquier texto que no coincide cuenta como error.
        return v == null && txt && FG.correctas(q) ? 0 : inv(v);
      }
      case 'si_no': return inv(val(txt === 'Sí' ? 'si' : txt === 'No' ? 'no' : null));
      case 'casillas': {
        if (!txt) return null;
        const ok = FG.correctas(q);
        if (ok) {
          // Acierto solo si marcó exactamente las correctas (como en un examen).
          const marcadas = txt.split('; ').map(function (t) { return idDe(qTxt.opciones, t) || ('?' + t); });
          return marcadas.length === ok.length && ok.every(function (id) { return marcadas.indexOf(id) >= 0; }) ? 1 : 0;
        }
        const vs = txt.split('; ').map(function (t) { return val(idDe(qTxt.opciones, t)); }).filter(function (v) { return v != null; });
        return vs.length ? inv(vs.reduce(function (a, b) { return a + b; }, 0)) : null;
      }
      case 'escala_lineal': case 'calificacion': return esNum(celda) ? inv(Number(celda)) : null;
      case 'cuadricula_unica': {
        const vs = (qTxt.filas || []).filter(function (f) { return !opcFila || f.id === opcFila; })
          .map(function (f) { const x = fila[qTxt.codigo + '.' + f.id]; return inv(val(idDe(qTxt.columnas, x == null ? '' : String(x)))); })
          .filter(function (v) { return v != null; });
        return vs.length ? vs.reduce(function (a, b) { return a + b; }, 0) / vs.length : null;
      }
    }
    return null;
  };
  /** Nombres de dimensión en el orden en que aparecen. */
  FG.dimensiones = function (def) {
    const out = [];
    (def.secciones || []).forEach(function (s) { (s.preguntas || []).forEach(function (q) { const p = FG.puntua(q); if (p && p.dimension && out.indexOf(p.dimension) < 0) out.push(p.dimension); }); });
    return out;
  };
  FG.nivelDe = function (P, x) {
    if (x == null || !P || !(P.rangos || []).length) return null;
    const r = P.rangos.filter(function (r) { return esNum(r.desde); }).slice().sort(function (a, b) { return Number(b.desde) - Number(a.desde); });
    if (!r.length) return null;
    return r.find(function (z) { return x >= Number(z.desde) - 1e-9; }) || r[r.length - 1];
  };
  /**
   * Puntaje de una respuesta guardada: { total, nivel, dimensiones: {nombre: valor}, preguntas: {id: valor} }.
   * def: definición con la clave (borrador). defTxt: definición con que se guardaron las respuestas (publicada).
   */
  FG.puntuar = function (def, fila, defTxt) {
    const P = def.puntuacion || {};
    const metodo = FG.METODOS[P.metodo] ? P.metodo : 'promedio';
    const porId = {};
    (defTxt || def).secciones.forEach(function (s) { s.preguntas.forEach(function (q) { porId[q.id] = q; }); });
    const acum = {};
    const sumar = function (k, v, w, rg) {
      const a = acum[k] = acum[k] || { s: 0, w: 0, n: 0, num: 0, den: 0 };
      a.s += w * v; a.w += w; a.n++;
      a.num += w * (v - rg[0]); a.den += w * (rg[1] - rg[0]);
    };
    const preguntas = {};
    def.secciones.forEach(function (s) {
      s.preguntas.forEach(function (q) {
        const p = FG.puntua(q);
        const qTxt = porId[q.id];
        if (!p || !qTxt) return;
        const v = FG.puntajePregunta(q, p, fila, qTxt);
        preguntas[q.id] = v;
        if (v == null) return;
        const w = esNum(p.peso) ? Number(p.peso) : 1;
        const rg = FG.rangoPuntaje(q, p);
        sumar('', v, w, rg);
        if (p.dimension) sumar('d:' + p.dimension, v, w, rg);
      });
    });
    const valor = function (a) {
      if (!a || !a.n) return null;
      if (metodo === 'suma') return a.s;
      if (metodo === 'porcentaje') return a.den > 0 ? a.num / a.den * 100 : null;
      return a.w > 0 ? a.s / a.w : null;
    };
    const dimensiones = {};
    FG.dimensiones(def).forEach(function (d) { dimensiones[d] = valor(acum['d:' + d]); });
    const total = valor(acum['']);
    return { total: total, nivel: FG.nivelDe(P, total), dimensiones: dimensiones, preguntas: preguntas };
  };
  /** Hay puntuación activa con al menos una pregunta que cuenta. */
  FG.tienePuntuacion = function (def) {
    return !!(def && def.puntuacion && def.puntuacion.activo && def.secciones.some(function (s) { return s.preguntas.some(function (q) { return FG.puntua(q); }); }));
  };
  FG.formatoPuntaje = function (v, metodo) {
    if (v == null || !isFinite(v)) return '—';
    const r = Math.round(v * 100) / 100;
    return r.toLocaleString('es-MX', { maximumFractionDigits: 2 }) + (metodo === 'porcentaje' ? ' %' : '');
  };

  FG.columnasDe = function (def) {
    const cols = [];
    def.secciones.forEach(function (s) {
      s.preguntas.forEach(function (q) {
        if (q.tipo === 'texto_info') return;
        if (q.tipo.indexOf('cuadricula') === 0) q.filas.forEach(function (f) { cols.push({ clave: q.codigo + '.' + f.id, q: q, fila: f, etiqueta: q.titulo + ' › ' + f.texto }); });
        else cols.push({ clave: q.codigo, q: q, etiqueta: q.titulo });
      });
    });
    return cols;
  };

  /* ---------- archivos ---------- */
  FG.comprimirImagen = function (file, max, calidad, formato) {
    return new Promise(function (ok, mal) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        const k = Math.min(1, (max || 1600) / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        const ctx = c.getContext('2d');
        const fmt = formato || 'image/jpeg';
        if (fmt === 'image/jpeg') { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, c.width, c.height); }
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL(fmt, calidad || 0.82));
      };
      img.onerror = function () { URL.revokeObjectURL(url); mal(new Error('No se pudo leer la imagen «' + file.name + '».')); };
      img.src = url;
    });
  };
  FG.leerArchivo = function (file) {
    return new Promise(function (ok, mal) {
      const r = new FileReader();
      r.onload = function () { ok(String(r.result)); };
      r.onerror = function () { mal(new Error('No se pudo leer «' + file.name + '».')); };
      r.readAsDataURL(file);
    });
  };
  FG.tamano = function (bytes) { return bytes > 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB'; };
  const ACEPTA = { imagen: 'image/*', pdf: '.pdf,application/pdf', word: '.doc,.docx', excel: '.xls,.xlsx,.csv', presentacion: '.ppt,.pptx', video: 'video/*', audio: 'audio/*' };
  FG.GRUPOS_ARCHIVO = { imagen: 'Imágenes', pdf: 'PDF', word: 'Word', excel: 'Excel / CSV', presentacion: 'PowerPoint', video: 'Video', audio: 'Audio' };

  /* ---------- íconos de calificación ---------- */
  const ICONOS = {
    estrella: 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z',
    corazon: 'M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.7 1.2 5.3 3 1.6-1.8 3.2-3 5.3-3 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z',
    pulgar: 'M2 10h4v11H2zM8 21V10l5-8c1.7 0 2.6 1.2 2.2 2.9L14.5 9H20a2 2 0 0 1 2 2.3l-1.4 7.8A2.2 2.2 0 0 1 18.4 21z'
  };
  function icono(tipo, i, total) {
    if (tipo === 'cara') {
      const p = total > 1 ? i / (total - 1) : 1; // 0 triste … 1 feliz
      const y = 15.5 + (0.5 - p) * 3;
      const curva = 15.5 + (p - 0.5) * 6;
      return h('svg', { viewBox: '0 0 24 24', class: 'fg-ico', 'aria-hidden': 'true' },
        h('circle', { cx: 12, cy: 12, r: 10, class: 'fg-ico-cara' }),
        h('circle', { cx: 8.5, cy: 9.5, r: 1.3, class: 'fg-ico-ojo' }),
        h('circle', { cx: 15.5, cy: 9.5, r: 1.3, class: 'fg-ico-ojo' }),
        h('path', { d: 'M7.5 ' + y + ' Q12 ' + curva + ' 16.5 ' + y, class: 'fg-ico-boca' }));
    }
    return h('svg', { viewBox: '0 0 24 24', class: 'fg-ico', 'aria-hidden': 'true' }, h('path', { d: ICONOS[tipo] || ICONOS.estrella }));
  }

  /* =====================================================================
   * RENDERIZADOR
   * opts: { vista: bool, enviar: async fn(payload), marca: texto, guardarBorrador: bool }
   * ===================================================================== */
  FG.renderizar = function (cont, def, opts) {
    opts = opts || {};
    const T = FG.aplicarTema(cont, def.tema);
    cont.classList.add('fg');
    const claveBorrador = 'fg_borrador_' + def.id + '_v' + (def.version || 0);
    const st = { resp: {}, archivos: {}, hist: [], actual: 0, orden: {}, rid: FG.uuid(), errores: {}, enviando: false };

    if (opts.guardarBorrador) {
      try {
        const b = JSON.parse(localStorage.getItem(claveBorrador) || 'null');
        if (b && b.resp) { st.resp = b.resp; st.recuperado = true; }
      } catch (e) { /* sin almacenamiento */ }
    }
    function guardarBorrador() {
      if (!opts.guardarBorrador) return;
      try { localStorage.setItem(claveBorrador, JSON.stringify({ resp: st.resp, t: Date.now() })); } catch (e) { /* lleno o bloqueado */ }
    }
    function borrarBorrador() { try { localStorage.removeItem(claveBorrador); } catch (e) { /* nada */ } }

    function numerosPorPregunta() {
      const m = {}; let n = 0;
      def.secciones.forEach(function (s) { s.preguntas.forEach(function (q) { if (q.tipo !== 'texto_info') m[q.id] = ++n; }); });
      return m;
    }
    const numeros = numerosPorPregunta();
    const hayObligatorias = def.secciones.some(function (s) { return s.preguntas.some(function (q) { return q.obligatoria; }); });

    function set(q, v) {
      st.resp[q.id] = v;
      if (st.errores[q.id]) { delete st.errores[q.id]; const e = cont.querySelector('#err-' + q.id); if (e) { e.textContent = ''; e.parentNode.classList.remove('fg-q-error'); } }
      guardarBorrador();
      actualizarNav();
    }

    function ordenOpciones(q) {
      if (!q.config || !q.config.aleatorio) return q.opciones;
      if (!st.orden[q.id]) {
        const a = q.opciones.slice();
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
        st.orden[q.id] = a;
      }
      return st.orden[q.id];
    }

    /* ----- controles por tipo ----- */
    const C = {};
    function campoTexto(tipo, extra) {
      return function (q) {
        const c = q.config || {};
        return h('input', Object.assign({
          type: tipo, class: 'fg-in', id: 'in-' + q.id, value: st.resp[q.id] || '', 'aria-labelledby': 't-' + q.id,
          placeholder: c.marcador || 'Tu respuesta', maxlength: c.maxLargo || 500,
          oninput: function (e) { set(q, e.target.value); }
        }, extra || {}));
      };
    }
    C.texto_corto = campoTexto('text');
    C.correo = campoTexto('email', { inputmode: 'email', autocomplete: 'email', placeholder: 'nombre@correo.com' });
    C.telefono = campoTexto('tel', { inputmode: 'tel', autocomplete: 'tel', placeholder: '10 dígitos' });
    C.fecha = campoTexto('date', { placeholder: null });
    C.hora = campoTexto('time', { placeholder: null });
    C.numero = function (q) {
      const c = q.config || {};
      return campoTexto('number', { inputmode: 'decimal', step: 'any', min: c.min === '' ? null : c.min, max: c.max === '' ? null : c.max, placeholder: 'Número', maxlength: null })(q);
    };
    C.parrafo = function (q) {
      const ta = h('textarea', { class: 'fg-in fg-ta', id: 'in-' + q.id, rows: 3, 'aria-labelledby': 't-' + q.id, placeholder: (q.config && q.config.marcador) || 'Tu respuesta', maxlength: (q.config && q.config.maxLargo) || 5000, value: st.resp[q.id] || '',
        oninput: function (e) { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; set(q, e.target.value); } });
      return ta;
    };
    function opcionesRadio(q, ops, conOtro) {
      const g = h('div', { class: 'fg-ops', role: 'radiogroup', 'aria-labelledby': 't-' + q.id });
      ops.forEach(function (o) {
        const id = 'r-' + q.id + '-' + o.id;
        g.appendChild(h('label', { class: 'fg-op', for: id },
          h('input', { type: 'radio', name: 'n-' + q.id, id: id, value: o.id, checked: st.resp[q.id] === o.id, onchange: function () { set(q, o.id); } }),
          h('span', { class: 'fg-op-t' }, o.texto)));
      });
      if (conOtro) {
        const id = 'r-' + q.id + '-otro';
        const txt = h('input', { type: 'text', class: 'fg-in fg-otro', placeholder: 'Otro', 'aria-label': 'Otro', value: st.resp[q.id + ':otro'] || '', maxlength: 500,
          oninput: function (e) { st.resp[q.id + ':otro'] = e.target.value; const r = cont.querySelector('#' + id); if (r && !r.checked) { r.checked = true; } set(q, '__otro'); } });
        g.appendChild(h('label', { class: 'fg-op', for: id },
          h('input', { type: 'radio', name: 'n-' + q.id, id: id, value: '__otro', checked: st.resp[q.id] === '__otro', onchange: function () { set(q, '__otro'); txt.focus(); } }),
          h('span', { class: 'fg-op-t' }, 'Otro:'), txt));
      }
      if (!q.obligatoria) {
        g.appendChild(h('button', { type: 'button', class: 'fg-limpiar', onclick: function () { g.querySelectorAll('input[type=radio]').forEach(function (r) { r.checked = false; }); set(q, ''); } }, 'Borrar selección'));
      }
      return g;
    }
    C.opcion_unica = function (q) { return opcionesRadio(q, ordenOpciones(q), q.config && q.config.otro); };
    C.si_no = function (q) { return opcionesRadio(q, [{ id: 'si', texto: 'Sí' }, { id: 'no', texto: 'No' }], false); };
    C.lista = function (q) {
      return h('select', { class: 'fg-in fg-sel', id: 'in-' + q.id, 'aria-labelledby': 't-' + q.id, value: st.resp[q.id] || '', onchange: function (e) { set(q, e.target.value); } },
        h('option', { value: '' }, 'Elige una opción'),
        q.opciones.map(function (o) { return h('option', { value: o.id }, o.texto); }));
    };
    C.casillas = function (q) {
      const val = function () { return Array.isArray(st.resp[q.id]) ? st.resp[q.id].slice() : []; };
      const g = h('div', { class: 'fg-ops', role: 'group', 'aria-labelledby': 't-' + q.id });
      const cambiar = function (id, on) { let v = val().filter(function (x) { return x !== id; }); if (on) v.push(id); set(q, v); };
      ordenOpciones(q).forEach(function (o) {
        const id = 'c-' + q.id + '-' + o.id;
        g.appendChild(h('label', { class: 'fg-op', for: id },
          h('input', { type: 'checkbox', id: id, checked: val().indexOf(o.id) >= 0, onchange: function (e) { cambiar(o.id, e.target.checked); } }),
          h('span', { class: 'fg-op-t' }, o.texto)));
      });
      if (q.config && q.config.otro) {
        const id = 'c-' + q.id + '-otro';
        g.appendChild(h('label', { class: 'fg-op', for: id },
          h('input', { type: 'checkbox', id: id, checked: val().indexOf('__otro') >= 0, onchange: function (e) { cambiar('__otro', e.target.checked); } }),
          h('span', { class: 'fg-op-t' }, 'Otro:'),
          h('input', { type: 'text', class: 'fg-in fg-otro', 'aria-label': 'Otro', value: st.resp[q.id + ':otro'] || '', maxlength: 500,
            oninput: function (e) { st.resp[q.id + ':otro'] = e.target.value; const c = cont.querySelector('#' + id); if (!c.checked) { c.checked = true; cambiar('__otro', true); } else guardarBorrador(); } })));
      }
      return g;
    };
    C.escala_lineal = function (q) {
      const c = q.config || {};
      const a = Number(c.min === 0 ? 0 : (c.min || 1)), b = Number(c.max || 5);
      const fila = h('div', { class: 'fg-escala', role: 'radiogroup', 'aria-labelledby': 't-' + q.id });
      for (let n = a; n <= b; n++) {
        const id = 'e-' + q.id + '-' + n;
        fila.appendChild(h('label', { class: 'fg-esc', for: id },
          h('input', { type: 'radio', name: 'n-' + q.id, id: id, value: n, checked: Number(st.resp[q.id]) === n && st.resp[q.id] !== '', onchange: function () { set(q, n); } }),
          h('span', {}, n)));
      }
      return h('div', {}, fila, (c.etiquetaMin || c.etiquetaMax) ? h('div', { class: 'fg-esc-et' }, h('span', {}, c.etiquetaMin || ''), h('span', {}, c.etiquetaMax || '')) : null);
    };
    C.calificacion = function (q) {
      const c = q.config || {};
      const max = Math.max(3, Math.min(10, Number(c.max) || 5));
      const g = h('div', { class: 'fg-calif fg-calif-' + (c.icono || 'estrella'), role: 'radiogroup', 'aria-labelledby': 't-' + q.id });
      const pintar = function () { const v = Number(st.resp[q.id]) || 0; g.querySelectorAll('button').forEach(function (b, i) { b.classList.toggle('on', c.icono === 'cara' ? i + 1 === v : i + 1 <= v); b.setAttribute('aria-checked', String(i + 1 === v)); }); };
      for (let i = 1; i <= max; i++) {
        g.appendChild(h('button', { type: 'button', role: 'radio', 'aria-label': i + ' de ' + max, onclick: function () { set(q, i); pintar(); } }, icono(c.icono || 'estrella', i - 1, max)));
      }
      setTimeout(pintar, 0);
      return g;
    };
    function cuadricula(multiple) {
      return function (q) {
        const v = st.resp[q.id] && typeof st.resp[q.id] === 'object' ? st.resp[q.id] : {};
        const tabla = h('table', { class: 'fg-grid' },
          h('thead', {}, h('tr', {}, h('th', {}), q.columnas.map(function (c) { return h('th', { scope: 'col' }, c.texto); }))),
          h('tbody', {}, q.filas.map(function (f) {
            return h('tr', {}, h('th', { scope: 'row' }, f.texto), q.columnas.map(function (c) {
              const id = 'g-' + q.id + '-' + f.id + '-' + c.id;
              const marcado = multiple ? (Array.isArray(v[f.id]) && v[f.id].indexOf(c.id) >= 0) : v[f.id] === c.id;
              return h('td', { 'data-col': c.texto }, h('label', { for: id, class: 'fg-celda' },
                h('input', { type: multiple ? 'checkbox' : 'radio', name: 'n-' + q.id + '-' + f.id, id: id, checked: marcado, 'aria-label': f.texto + ': ' + c.texto,
                  onchange: function (e) {
                    const actual = Object.assign({}, st.resp[q.id] || {});
                    if (multiple) { let l = Array.isArray(actual[f.id]) ? actual[f.id].filter(function (x) { return x !== c.id; }) : []; if (e.target.checked) l.push(c.id); actual[f.id] = l; }
                    else actual[f.id] = c.id;
                    set(q, actual);
                  } }),
                h('span', { class: 'fg-celda-t' }, c.texto)));
            }));
          })));
        return h('div', { class: 'fg-grid-w' }, tabla);
      };
    }
    C.cuadricula_unica = cuadricula(false);
    C.cuadricula_casillas = cuadricula(true);

    function controlArchivos(q, esFoto) {
      const c = q.config || {};
      const maxN = Number(c.maxArchivos) || (esFoto ? 3 : 1);
      const maxMB = Number(c.maxMB) || 10;
      const lista = h('div', { class: esFoto ? 'fg-fotos' : 'fg-archs' });
      const aviso = h('div', { class: 'fg-nota' });
      const pintarLista = function () {
        lista.replaceChildren();
        (st.archivos[q.id] || []).forEach(function (a, i) {
          const quitar = h('button', { type: 'button', class: 'fg-quitar', 'aria-label': 'Quitar ' + a.nombre, onclick: function () { st.archivos[q.id].splice(i, 1); pintarLista(); set(q, st.archivos[q.id].length || ''); } }, '×');
          if (esFoto) lista.appendChild(h('div', { class: 'fg-foto' }, h('img', { src: a.vista, alt: a.nombre }), quitar));
          else lista.appendChild(h('div', { class: 'fg-arch' }, h('span', { class: 'fg-arch-n' }, a.nombre), h('span', { class: 'fg-arch-s' }, FG.tamano(a.bytes)), quitar));
        });
        botones.style.display = (st.archivos[q.id] || []).length >= maxN ? 'none' : '';
      };
      const recibir = async function (files) {
        aviso.textContent = '';
        st.archivos[q.id] = st.archivos[q.id] || [];
        for (const f of Array.from(files)) {
          if (st.archivos[q.id].length >= maxN) { aviso.textContent = 'Máximo ' + maxN + (maxN === 1 ? ' archivo.' : ' archivos.'); break; }
          try {
            if (esFoto || (/^image\/(jpeg|png|webp)$/.test(f.type) && f.size > 1.5 * 1048576)) {
              if (!/^image\//.test(f.type)) { aviso.textContent = '«' + f.name + '» no es una imagen.'; continue; }
              const url = await FG.comprimirImagen(f, 1600, 0.8);
              const datos = url.split(',')[1];
              st.archivos[q.id].push({ nombre: f.name.replace(/\.\w+$/, '') + '.jpg', tipo: 'image/jpeg', datos: datos, bytes: Math.floor(datos.length * 3 / 4), vista: url });
            } else {
              if (f.size > maxMB * 1048576) { aviso.textContent = '«' + f.name + '» pesa ' + FG.tamano(f.size) + '; el máximo es ' + maxMB + ' MB.'; continue; }
              const url = await FG.leerArchivo(f);
              st.archivos[q.id].push({ nombre: f.name, tipo: f.type || 'application/octet-stream', datos: url.split(',')[1], bytes: f.size });
            }
          } catch (e) { aviso.textContent = e.message; }
        }
        pintarLista();
        set(q, st.archivos[q.id].length || '');
      };
      const acepta = esFoto ? 'image/*' : ((c.tipos || []).map(function (t) { return ACEPTA[t]; }).join(',') || null);
      const inputGaleria = h('input', { type: 'file', accept: acepta, multiple: maxN > 1, class: 'fg-oculto', id: 'fa-' + q.id, onchange: function (e) { recibir(e.target.files); e.target.value = ''; } });
      const inputCamara = esFoto ? h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'fg-oculto', id: 'fc-' + q.id, onchange: function (e) { recibir(e.target.files); e.target.value = ''; } }) : null;
      const botones = h('div', { class: 'fg-subir' },
        esFoto ? h('label', { class: 'fg-btn fg-btn-sec', for: 'fc-' + q.id }, 'Tomar foto') : null,
        (!esFoto || !c.soloCamara) ? h('label', { class: 'fg-btn fg-btn-sec', for: 'fa-' + q.id }, esFoto ? 'Elegir de la galería' : 'Elegir archivo') : null,
        h('span', { class: 'fg-nota' }, esFoto ? ('Hasta ' + maxN + (maxN === 1 ? ' foto' : ' fotos')) : ('Hasta ' + maxN + (maxN === 1 ? ' archivo' : ' archivos') + ' de ' + maxMB + ' MB' + ((c.tipos || []).length ? ' · ' + c.tipos.map(function (t) { return FG.GRUPOS_ARCHIVO[t]; }).join(', ') : ''))));
      const zona = h('div', { class: 'fg-zona',
        ondragover: function (e) { e.preventDefault(); zona.classList.add('sobre'); },
        ondragleave: function () { zona.classList.remove('sobre'); },
        ondrop: function (e) { e.preventDefault(); zona.classList.remove('sobre'); recibir(e.dataTransfer.files); } },
        inputGaleria, inputCamara, botones, lista, aviso);
      setTimeout(pintarLista, 0);
      return zona;
    }
    C.archivo = function (q) { return controlArchivos(q, false); };
    C.foto = function (q) { return controlArchivos(q, true); };

    function videoEmbed(url) {
      const m = String(url || '').match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,20})/);
      if (!m) return null;
      return h('div', { class: 'fg-video' }, h('iframe', { src: 'https://www.youtube-nocookie.com/embed/' + m[1], title: 'Video', allow: 'encrypted-media; picture-in-picture', allowfullscreen: true, loading: 'lazy' }));
    }

    /* ----- tarjetas ----- */
    function tarjetaPregunta(q) {
      if (q.tipo === 'texto_info') {
        return h('div', { class: 'fg-card fg-info' },
          q.titulo ? h('h3', { class: 'fg-info-t' }, q.titulo) : null,
          q.ayuda ? h('p', { class: 'fg-desc' }, q.ayuda) : null,
          FG.esImagen(q.imagen) ? h('img', { class: 'fg-img', src: q.imagen, alt: '' }) : null,
          q.config && q.config.video ? videoEmbed(q.config.video) : null);
      }
      const ctrl = (C[q.tipo] || C.texto_corto)(q);
      const err = st.errores[q.id];
      return h('div', { class: 'fg-card fg-q' + (err ? ' fg-q-error' : ''), id: 'q-' + q.id },
        h('div', { class: 'fg-q-t', id: 't-' + q.id },
          def.ajustes && def.ajustes.numerarPreguntas ? h('span', { class: 'fg-num' }, numeros[q.id] + '.') : null,
          q.titulo || 'Pregunta sin título',
          q.obligatoria ? h('span', { class: 'fg-req', title: 'Obligatoria' }, ' *') : null),
        q.ayuda ? h('div', { class: 'fg-q-a' }, q.ayuda) : null,
        FG.esImagen(q.imagen) ? h('img', { class: 'fg-img', src: q.imagen, alt: '' }) : null,
        ctrl,
        h('div', { class: 'fg-err', id: 'err-' + q.id, role: 'alert' }, err || ''));
    }

    function encabezado(compacto) {
      const partes = [];
      if (FG.esImagen(T.imagenEncabezado)) partes.push(h('div', { class: 'fg-banner fg-alto-' + T.altoEncabezado }, h('img', { src: T.imagenEncabezado, alt: '' })));
      partes.push(h('div', { class: 'fg-card fg-portada' + (FG.esImagen(T.imagenEncabezado) ? ' fg-con-banner' : '') },
        FG.esImagen(T.logo) ? h('img', { class: 'fg-logo fg-logo-' + T.posLogo, src: T.logo, alt: '' }) : null,
        h('h1', { class: 'fg-titulo' }, def.titulo || 'Formulario sin título'),
        !compacto && def.descripcion ? h('p', { class: 'fg-desc' }, def.descripcion) : null,
        !compacto && hayObligatorias ? h('p', { class: 'fg-nota fg-req-nota' }, h('span', { class: 'fg-req' }, '*'), ' Indica una pregunta obligatoria') : null,
        st.recuperado && !compacto ? h('p', { class: 'fg-recuperado' }, 'Recuperamos las respuestas que dejaste pendientes en este dispositivo. ',
          h('button', { type: 'button', class: 'fg-limpiar', onclick: function () { st.resp = {}; st.recuperado = false; borrarBorrador(); pintar(); } }, 'Empezar de nuevo')) : null));
      return partes;
    }

    let navSiguiente = null;
    function actualizarNav() {
      if (!navSiguiente) return;
      const sig = FG.siguienteSeccion(def, st.actual, st.resp);
      navSiguiente.textContent = sig < 0 ? (T.txtEnviar || 'Enviar') : (T.txtSiguiente || 'Siguiente');
    }

    function columna() { return h('div', { class: 'fg-col' }); }
    function pie() { return h('div', { class: 'fg-pie' }, opts.marca || 'Formularios GES'); }

    function pintar() {
      const sec = def.secciones[st.actual];
      const col = columna();
      const total = def.secciones.length;
      agregar(col, encabezado(st.actual > 0));
      if (def.ajustes && def.ajustes.mostrarProgreso !== false && total > 1) {
        const pct = Math.round(st.actual / total * 100);
        col.appendChild(h('div', { class: 'fg-prog', role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Avance' },
          h('div', { class: 'fg-prog-b' }, h('span', { style: { width: pct + '%' } })), h('span', { class: 'fg-prog-t' }, 'Sección ' + (st.actual + 1) + ' de ' + total)));
      }
      if (sec.titulo || sec.descripcion || FG.esImagen(sec.imagen)) {
        col.appendChild(h('div', { class: 'fg-card fg-sec' },
          FG.esImagen(sec.imagen) ? h('img', { class: 'fg-sec-img', src: sec.imagen, alt: '' }) : null,
          h('div', { class: 'fg-sec-cuerpo' }, sec.titulo ? h('h2', { class: 'fg-sec-t' }, sec.titulo) : null, sec.descripcion ? h('p', { class: 'fg-desc' }, sec.descripcion) : null)));
      }
      sec.preguntas.forEach(function (q) { col.appendChild(tarjetaPregunta(q)); });
      col.appendChild(h('input', { type: 'text', name: 'web', id: 'fg-web', class: 'fg-trampa', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' }));
      navSiguiente = h('button', { type: 'button', class: 'fg-btn', onclick: avanzar }, '');
      col.appendChild(h('div', { class: 'fg-nav' },
        st.hist.length ? h('button', { type: 'button', class: 'fg-btn fg-btn-sec', onclick: regresar }, T.txtAnterior || 'Anterior') : h('span'),
        navSiguiente));
      col.appendChild(h('div', { class: 'fg-estado', id: 'fg-estado', role: 'status' }));
      col.appendChild(pie());
      cont.replaceChildren(col);
      actualizarNav();
    }

    function validarSeccion() {
      const errores = {};
      const sec = def.secciones[st.actual];
      sec.preguntas.forEach(function (q) {
        if (q.tipo === 'texto_info') return;
        const v = st.resp[q.id];
        const c = q.config || {};
        const archivos = st.archivos[q.id] || [];
        const vacio = (q.tipo === 'archivo' || q.tipo === 'foto') ? !archivos.length
          : v == null || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every(function (k) { const x = v[k]; return x == null || x === '' || (Array.isArray(x) && !x.length); }));
        if (vacio) { if (q.obligatoria) errores[q.id] = 'Esta pregunta es obligatoria.'; return; }
        if (v === '__otro' && !String(st.resp[q.id + ':otro'] || '').trim()) errores[q.id] = 'Escribe tu respuesta en «Otro».';
        switch (q.tipo) {
          case 'correo': if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) errores[q.id] = 'Escribe un correo válido.'; break;
          case 'telefono': if (!/^[0-9+()\s-]{7,20}$/.test(v)) errores[q.id] = 'Escribe un teléfono válido.'; break;
          case 'numero': {
            const n = Number(v);
            if (!isFinite(n)) errores[q.id] = 'Escribe un número.';
            else if (c.min !== '' && c.min != null && n < Number(c.min)) errores[q.id] = 'El valor mínimo es ' + c.min + '.';
            else if (c.max !== '' && c.max != null && n > Number(c.max)) errores[q.id] = 'El valor máximo es ' + c.max + '.';
            break;
          }
          case 'casillas':
            if (c.min && v.length < Number(c.min)) errores[q.id] = 'Elige al menos ' + c.min + '.';
            else if (c.max && v.length > Number(c.max)) errores[q.id] = 'Elige como máximo ' + c.max + '.';
            else if (v.indexOf('__otro') >= 0 && !String(st.resp[q.id + ':otro'] || '').trim()) errores[q.id] = 'Escribe tu respuesta en «Otro».';
            break;
          case 'cuadricula_unica': case 'cuadricula_casillas':
            if (q.obligatoria && c.todasFilas !== false && q.filas.some(function (f) { const x = v[f.id]; return x == null || x === '' || (Array.isArray(x) && !x.length); })) errores[q.id] = 'Responde todas las filas.';
            break;
        }
      });
      st.errores = errores;
      return Object.keys(errores);
    }

    function mostrarErrores(ids) {
      ids.forEach(function (id) {
        const e = cont.querySelector('#err-' + id);
        if (e) { e.textContent = st.errores[id]; e.parentNode.classList.add('fg-q-error'); }
      });
      const primero = cont.querySelector('#q-' + ids[0]);
      if (primero) { primero.scrollIntoView({ behavior: 'smooth', block: 'center' }); const f = primero.querySelector('input,select,textarea,button'); if (f) setTimeout(function () { f.focus({ preventScroll: true }); }, 300); }
    }

    function arriba() { const r = cont.getBoundingClientRect(); if (r.top < 0) window.scrollBy({ top: r.top, behavior: 'smooth' }); if (cont.scrollTop) cont.scrollTop = 0; }

    function avanzar() {
      if (st.enviando) return;
      const errs = validarSeccion();
      if (errs.length) { mostrarErrores(errs); return; }
      const sig = FG.siguienteSeccion(def, st.actual, st.resp);
      if (sig < 0) { enviar(); return; }
      st.hist.push(st.actual);
      st.actual = sig;
      pintar(); arriba();
    }
    function regresar() { st.actual = st.hist.pop(); st.errores = {}; pintar(); arriba(); }

    async function enviar() {
      const estado = cont.querySelector('#fg-estado');
      const visitadas = FG.recorrido(def, st.resp);
      const respuestas = {}; const archivos = {};
      visitadas.forEach(function (si) {
        def.secciones[si].preguntas.forEach(function (q) {
          if (st.resp[q.id] !== undefined && st.resp[q.id] !== '') respuestas[q.id] = st.resp[q.id];
          if (st.resp[q.id + ':otro'] !== undefined) respuestas[q.id + ':otro'] = st.resp[q.id + ':otro'];
          if ((st.archivos[q.id] || []).length) archivos[q.id] = st.archivos[q.id].map(function (a) { return { nombre: a.nombre, tipo: a.tipo, datos: a.datos }; });
        });
      });
      const trampa = cont.querySelector('#fg-web');
      const payload = { formId: def.id, respuestaId: st.rid, respuestas: respuestas, archivos: archivos, web: trampa ? trampa.value : '' };
      if (opts.vista || !opts.enviar) { pintarFinal(true); return; }
      const bytes = JSON.stringify(payload).length;
      st.enviando = true;
      if (navSiguiente) { navSiguiente.disabled = true; navSiguiente.textContent = 'Enviando…'; }
      estado.textContent = bytes > 1048576 ? 'Enviando ' + FG.tamano(bytes) + '. Puede tardar unos segundos.' : '';
      try {
        await opts.enviar(payload);
        borrarBorrador();
        pintarFinal(false);
      } catch (e) {
        st.enviando = false;
        if (navSiguiente) { navSiguiente.disabled = false; actualizarNav(); }
        estado.textContent = (e && e.message ? e.message : 'No se pudo enviar.') + ' Revisa tu conexión y vuelve a intentarlo; tus respuestas siguen aquí.';
        estado.classList.add('fg-estado-error');
      }
    }

    function pintarFinal(esVista) {
      const col = columna();
      if (FG.esImagen(T.imagenEncabezado)) col.appendChild(h('div', { class: 'fg-banner fg-alto-' + T.altoEncabezado }, h('img', { src: T.imagenEncabezado, alt: '' })));
      col.appendChild(h('div', { class: 'fg-card fg-portada fg-final' },
        FG.esImagen(T.imagenFinal) ? h('img', { class: 'fg-img', src: T.imagenFinal, alt: '' }) : null,
        h('h1', { class: 'fg-titulo' }, def.titulo),
        h('p', { class: 'fg-desc' }, (def.ajustes && def.ajustes.mensajeFinal) || '¡Gracias! Tu respuesta se registró.'),
        esVista ? h('p', { class: 'fg-nota' }, 'Vista previa: esta respuesta no se guardó.') : null,
        (def.ajustes && def.ajustes.otraRespuesta !== false) || esVista ? h('button', { type: 'button', class: 'fg-limpiar', onclick: reiniciar }, 'Enviar otra respuesta') : null));
      col.appendChild(pie());
      cont.replaceChildren(col);
      arriba();
    }

    function reiniciar() {
      st.resp = {}; st.archivos = {}; st.hist = []; st.actual = 0; st.errores = {}; st.rid = FG.uuid(); st.enviando = false; st.recuperado = false; st.orden = {};
      pintar(); arriba();
    }

    pintar();
    return { reiniciar: reiniciar, irA: function (i) { st.actual = Math.max(0, Math.min(def.secciones.length - 1, i)); st.hist = []; pintar(); } };
  };

  /** Pantalla de aviso con el mismo tema (formulario cerrado, no encontrado). */
  FG.pintarAviso = function (cont, def, titulo, mensaje, marca) {
    const T = FG.aplicarTema(cont, def ? def.tema : {});
    cont.classList.add('fg');
    const col = h('div', { class: 'fg-col' });
    if (def && FG.esImagen(T.imagenEncabezado)) col.appendChild(h('div', { class: 'fg-banner fg-alto-' + T.altoEncabezado }, h('img', { src: T.imagenEncabezado, alt: '' })));
    col.appendChild(h('div', { class: 'fg-card fg-portada' },
      def && FG.esImagen(T.logo) ? h('img', { class: 'fg-logo fg-logo-' + T.posLogo, src: T.logo, alt: '' }) : null,
      h('h1', { class: 'fg-titulo' }, titulo), h('p', { class: 'fg-desc' }, mensaje)));
    col.appendChild(h('div', { class: 'fg-pie' }, marca || 'Formularios GES'));
    cont.replaceChildren(col);
  };
})();
