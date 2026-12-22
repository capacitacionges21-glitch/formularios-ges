/* Formularios GES · indicadores por área.
 * Cada pregunta se asigna a un indicador (def.indicadores.preguntas) y sus respuestas se agrupan por área:
 * por sección (cada sección evalúa un área) o por una pregunta (la persona elige el área).
 * Dos encuestas se pueden cruzar por el nombre del área: la que evalúa a las áreas y la que contestan las áreas.
 * Como la puntuación, se calcula en el panel con las respuestas guardadas y no se envía a quien responde. */
(function () {
  'use strict';
  const FG = window.FG;

  const ESCALA = ['cuadricula_unica', 'escala_lineal', 'calificacion', 'opcion_unica', 'lista'];
  const OPCION = ['opcion_unica', 'lista', 'casillas', 'si_no'];
  FG.INDICADORES = {
    indice: { n: 'Índice de servicio', g: 'De quien evalúa a las áreas', forma: 'escala', tipos: ESCALA, d: 'Promedio de los reactivos convertido a %: la mejor respuesta es 100 %.' },
    confianza: { n: 'Confianza (0 a 10)', g: 'De quien evalúa a las áreas', forma: 'nps', tipos: ['escala_lineal', 'calificacion', 'numero', 'opcion_unica', 'lista'], d: '% de 9 y 10 menos % de 0 a 6. Va de −100 a 100.' },
    primera: { n: 'Resolución a la primera', g: 'De quien evalúa a las áreas', forma: 'opcion', tipos: OPCION, d: '% de personas que eligió la opción indicada.' },
    horas: { n: 'Horas de venta en riesgo', g: 'De quien evalúa a las áreas', forma: 'suma', tipos: ['numero', 'texto_corto', 'opcion_unica', 'lista'], d: 'Suma de lo reportado.' },
    percepcion: { n: 'Percepción propia del servicio', g: 'De quien trabaja en las áreas', forma: 'escala', tipos: ESCALA, d: 'Cómo se califica el área. Se resta el índice que le dan para obtener la brecha.' },
    sistema: { n: 'Sistema (condiciones)', g: 'De quien trabaja en las áreas', forma: 'escala', tipos: ESCALA, d: 'Promedio de 1 a 5. Un eje de la matriz de causa raíz.' },
    compromiso: { n: 'Compromiso (actitud)', g: 'De quien trabaja en las áreas', forma: 'escala', tipos: ESCALA, d: 'Promedio de 1 a 5. El otro eje de la matriz.' },
    disposicion: { n: 'Disposición a conocer la operación', g: 'De quien trabaja en las áreas', forma: 'escala', tipos: ESCALA, d: '% de respuestas en 4 o 5.' },
    conoce: { n: 'Conoce qué es', g: 'Generales (sin área)', forma: 'opcion', tipos: OPCION, d: '% que eligió la opción indicada.' },
    apoyo: { n: 'Atención o apoyo', g: 'Generales (sin área)', forma: 'opcion', tipos: OPCION, d: '% que eligió la opción indicada.' }
  };
  FG.CORTE_MATRIZ = 3.5;
  FG.BRECHA_CIEGA = 1;
  FG.CUADRANTES = {
    ajuste: { n: 'Ajuste fino', d: 'Hay condiciones y actitud. Se trabajan la brecha de percepción y las conductas.', c: 'ok' },
    actitud: { n: 'Tema de actitud', d: 'Hay condiciones, falta compromiso: liderazgo, consecuencias y reconocimiento.', c: 'warn' },
    proceso: { n: 'Tema de proceso', d: 'Hay compromiso, faltan condiciones: tiempos acordados, criterios de urgencia y recursos.', c: 'warn' },
    doble: { n: 'Doble frente', d: 'Faltan ambos. Primero el proceso, rápido y visible; después la actitud.', c: 'bad' }
  };

  const SIN_VALOR = /^\s*(no aplica|n\s*\/?\s*a\.?|no s[eé]|no lo s[eé]|no tuve contacto|sin contacto|prefiero no (contestar|responder|decir))\b/i;
  const plano = function (t) { return String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); };
  const claveArea = function (t) { return plano(t).replace(/^(el |la |las |los )?(area|departamento|gerencia) (de |del |de la )?/, '').replace(/[^a-z0-9ñ ]/g, '').replace(/\s+/g, ' ').trim(); };
  FG.claveArea = claveArea;
  const esNum = function (v) { return v !== '' && v != null && typeof v !== 'boolean' && isFinite(Number(v)); };
  const media = function (l) { return l.length ? l.reduce(function (a, b) { return a + b; }, 0) / l.length : null; };

  FG.opcionesEscala = function (q) { return (q.tipo === 'cuadricula_unica' ? q.columnas : q.opciones || []).filter(function (o) { return !SIN_VALOR.test(o.texto || ''); }); };
  const MEJOR = /^(5\b|totalmente de acuerdo|muy de acuerdo|siempre|excelente|muy buen|muy satisf)/;
  const PEOR = /^(1\b|totalmente en desacuerdo|muy en desacuerdo|nunca|pesim|muy mal|deficiente|muy insatisf)/;
  /** Las opciones van de mejor a peor (el valor más alto es la primera). */
  const vaAlReves = function (q) {
    const o = FG.opcionesEscala(q).map(function (x) { return plano(x.texto); });
    return o.length > 1 && (MEJOR.test(o[0]) || PEOR.test(o[o.length - 1])) && !PEOR.test(o[0]);
  };

  /** Reactivos contestados: [{ t: texto, v: valor de 1 a 5 }]. Escalas de otro tamaño se llevan a 5 en proporción. */
  function reactivos(q, cfg, fila, qTxt) {
    const uno = function (id, inv) {
      const ops = FG.opcionesEscala(q);
      const i = ops.findIndex(function (o) { return o.id === id; });
      if (i < 0 || ops.length < 2) return null;
      return (inv ? ops.length - i : i + 1) / ops.length * 5;
    };
    const idDe = function (lista, t) { const o = (lista || []).find(function (x) { return x.texto === t; }); return o ? o.id : null; };
    const out = [];
    if (q.tipo === 'cuadricula_unica') {
      const inversas = cfg.filasInv || [];
      (qTxt.filas || []).forEach(function (f) {
        const x = fila[qTxt.codigo + '.' + f.id];
        const v = x == null || x === '' ? null : uno(idDe(qTxt.columnas, String(x)), !!cfg.inv !== (inversas.indexOf(f.id) >= 0));
        if (v != null) out.push({ t: f.texto || q.titulo, v: v });
      });
      return out;
    }
    const celda = fila[qTxt.codigo];
    if (celda == null || celda === '') return out;
    let v = null;
    if (q.tipo === 'escala_lineal' || q.tipo === 'calificacion') {
      const rg = FG.rangoPuntaje(q, {});
      if (esNum(celda)) v = (cfg.inv ? rg[0] + rg[1] - Number(celda) : Number(celda)) / rg[1] * 5;
    } else v = uno(idDe(qTxt.opciones, String(celda)), !!cfg.inv);
    if (v != null) out.push({ t: q.titulo, v: v });
    return out;
  }
  /** Número contestado: tal cual, o el primero que aparezca en el texto («3 horas», «1,5»). */
  function numeroDe(celda) {
    if (celda == null || celda === '') return null;
    if (esNum(celda)) return Number(celda);
    const m = /-?\d+(?:[.,]\d+)?/.exec(String(celda));
    return m ? Number(m[0].replace(',', '.')) : null;
  }
  /** Eligió la opción indicada: true / false, o null si no contestó. */
  function eligio(q, cfg, fila, qTxt) {
    const celda = fila[qTxt.codigo];
    if (celda == null || celda === '') return null;
    const lista = q.tipo === 'si_no' ? [{ id: 'si', texto: 'Sí' }, { id: 'no', texto: 'No' }] : qTxt.opciones || [];
    const textos = (cfg.opciones || []).map(function (id) { const o = lista.find(function (x) { return x.id === id; }); return o ? o.texto : null; });
    return String(celda).split(q.tipo === 'casillas' ? '; ' : '\u0000').some(function (t) { return textos.indexOf(t) >= 0; });
  }

  FG.nombreSeccion = function (def, i) { const s = def.secciones[i]; return (s.titulo || '').trim() || 'Sección ' + (i + 1); };
  FG.tieneIndicadores = function (def) { return !!(def && def.indicadores && def.indicadores.activo); };

  /**
   * Calcula los indicadores de una encuesta.
   * def: borrador, con la configuración. filas: [{ CODIGO: valor }]. defTxt: versión con que se guardaron las respuestas.
   * Devuelve { areas: { clave: {...} }, total, general, tipos }.
   */
  FG.indicadores = function (def, filas, defTxt) {
    const I = def.indicadores || {}; const asignadas = I.preguntas || {};
    const pub = {}; (defTxt || def).secciones.forEach(function (s) { s.preguntas.forEach(function (q) { pub[q.id] = q; }); });
    const porPregunta = I.modo === 'pregunta';
    const qArea = porPregunta ? pub[I.pregunta] : null;
    const nueva = function (nombre) { return { nombre: nombre, n: 0, indice: [], percepcion: [], sistema: [], compromiso: [], disposicion: [], confianza: [], primera: [], horas: [], reactivos: {} }; };
    const areas = {}, total = nueva('Todas las áreas'), general = { conoce: [], apoyo: [] }, tipos = {};

    filas.forEach(function (fila) {
      const persona = {}; // lo que esta persona contestó, por área
      def.secciones.forEach(function (s, si) {
        const nombre = porPregunta ? (qArea ? String(fila[qArea.codigo] == null ? '' : fila[qArea.codigo]).trim() : '') : ((I.areas || {})[s.id] || FG.nombreSeccion(def, si));
        s.preguntas.forEach(function (q) {
          const cfg = asignadas[q.id], T = cfg && FG.INDICADORES[cfg.tipo], qTxt = pub[q.id];
          if (!T || T.tipos.indexOf(q.tipo) < 0) return;
          tipos[cfg.tipo] = true;
          if (!qTxt || qTxt.tipo !== q.tipo) return;
          if (cfg.tipo === 'conoce' || cfg.tipo === 'apoyo') { const e = eligio(q, cfg, fila, qTxt); if (e != null) general[cfg.tipo].push(e ? 1 : 0); return; }
          const k = claveArea(nombre); if (!k) return;
          let datos;
          if (T.forma === 'escala') datos = reactivos(q, cfg, fila, qTxt);
          else if (T.forma === 'opcion') { const e = eligio(q, cfg, fila, qTxt); datos = e == null ? [] : [{ v: e ? 1 : 0 }]; }
          else { const x = numeroDe(fila[qTxt.codigo]); datos = x == null || (T.forma === 'nps' && (x < 0 || x > 10)) || (T.forma === 'suma' && x < 0) ? [] : [{ v: x }]; }
          if (!datos.length) return;
          const p = persona[k] = persona[k] || { nombre: nombre, d: {} };
          (p.d[cfg.tipo] = p.d[cfg.tipo] || []).push.apply(p.d[cfg.tipo], datos);
        });
      });
      Object.keys(persona).forEach(function (k) {
        const p = persona[k];
        [areas[k] = areas[k] || nueva(p.nombre), total].forEach(function (a) {
          a.n++;
          Object.keys(p.d).forEach(function (t) {
            const vs = p.d[t].map(function (x) { return x.v; });
            // En escalas cada persona pesa igual: primero su promedio, después el del área.
            if (['indice', 'percepcion', 'sistema', 'compromiso'].indexOf(t) >= 0) {
              a[t].push(media(vs));
              p.d[t].forEach(function (x) { const r = a.reactivos[t] = a.reactivos[t] || {}; (r[x.t] = r[x.t] || []).push(x.v); });
            } else a[t].push.apply(a[t], t === 'disposicion' ? vs.map(function (v) { return v >= 4 - 1e-9 ? 1 : 0; }) : vs);
          });
        });
      });
    });

    const cerrar = function (a) {
      const pct = function (l) { return l.length ? media(l) * 100 : null; };
      const c = a.confianza;
      const r = { nombre: a.nombre, n: a.n, indice: media(a.indice), percepcion: media(a.percepcion), sistema: media(a.sistema), compromiso: media(a.compromiso),
        disposicion: pct(a.disposicion), primera: pct(a.primera),
        confianza: c.length ? (c.filter(function (v) { return v >= 9; }).length - c.filter(function (v) { return v <= 6; }).length) / c.length * 100 : null,
        horas: a.horas.length ? a.horas.reduce(function (x, y) { return x + y; }, 0) : null, reactivos: {} };
      r.indicePct = r.indice == null ? null : r.indice / 5 * 100;
      Object.keys(a.reactivos).forEach(function (t) {
        r.reactivos[t] = Object.keys(a.reactivos[t]).map(function (x) { return { t: x, v: media(a.reactivos[t][x]), n: a.reactivos[t][x].length }; }).sort(function (x, y) { return x.v - y.v; });
      });
      return r;
    };
    const res = { areas: {}, total: cerrar(total), general: {}, tipos: tipos };
    Object.keys(areas).forEach(function (k) { res.areas[k] = cerrar(areas[k]); });
    ['conoce', 'apoyo'].forEach(function (t) { res.general[t] = { v: general[t].length ? media(general[t]) * 100 : null, n: general[t].length }; });
    return res;
  };

  FG.cuadrante = function (sistema, compromiso) {
    if (sistema == null || compromiso == null) return null;
    const s = sistema >= FG.CORTE_MATRIZ - 1e-9, c = compromiso >= FG.CORTE_MATRIZ - 1e-9;
    return s && c ? 'ajuste' : s ? 'actitud' : c ? 'proceso' : 'doble';
  };

  /**
   * Une una o dos encuestas por nombre de área. minimo: respuestas necesarias en cada encuesta para mostrar sus datos.
   * Cada área: { nombre, n: [de A, de B], oculto, ...indicadores, brecha, cuadrante }.
   */
  FG.tableroIndicadores = function (a, b, minimo) {
    const EXTERNOS = ['indice', 'indicePct', 'confianza', 'primera', 'horas'], INTERNOS = ['percepcion', 'sistema', 'compromiso', 'disposicion'];
    minimo = Math.max(1, Number(minimo) || 1);
    const claves = Object.keys(a.areas); if (b) Object.keys(b.areas).forEach(function (k) { if (claves.indexOf(k) < 0) claves.push(k); });
    const areas = claves.map(function (k) {
      const x = a.areas[k], y = b && b.areas[k];
      const r = { clave: k, nombre: (x || y).nombre, nA: x ? x.n : 0, nB: y ? y.n : 0, reactivos: {}, faltan: [] };
      const util = [x, y].filter(function (z) { if (!z) return false; if (z.n < minimo) { r.faltan.push({ n: z.n, de: z === x ? 'A' : 'B' }); return false; } return true; });
      EXTERNOS.concat(INTERNOS).forEach(function (t) { const z = util.find(function (u) { return u[t] != null; }); r[t] = z ? z[t] : null; });
      util.forEach(function (u) { Object.keys(u.reactivos).forEach(function (t) { if (!r.reactivos[t]) r.reactivos[t] = u.reactivos[t]; }); });
      r.brecha = r.percepcion != null && r.indice != null ? r.percepcion - r.indice : null;
      r.puntoCiego = r.brecha != null && r.brecha > FG.BRECHA_CIEGA + 1e-9;
      r.cuadrante = FG.cuadrante(r.sistema, r.compromiso);
      r.soloEnUna = !!b && (!x || !y);
      return r;
    });
    const tipos = Object.assign({}, a.tipos, b ? b.tipos : {});
    return { areas: areas, tipos: tipos, minimo: minimo, cruzado: !!b, a: a, b: b || null };
  };

  /** Propone el indicador de cada pregunta por su tipo, su texto y su código. Siempre se puede corregir a mano. */
  FG.sugerirIndicadores = function (def) {
    const todas = []; def.secciones.forEach(function (s, si) { s.preguntas.forEach(function (q) { todas.push({ q: q, s: s, si: si }); }); });
    const es010 = function (q) { return ['escala_lineal', 'calificacion'].indexOf(q.tipo) >= 0 && Number(q.config && q.config.max) === 10; };
    const evaluan = def.secciones.filter(function (s) { return s.preguntas.some(es010); });
    const deArea = todas.filter(function (x) {
      return ['opcion_unica', 'lista'].indexOf(x.q.tipo) >= 0 && /\barea\b/.test(plano(x.q.titulo) + ' ' + plano(x.q.codigo)) && !(x.q.opciones || []).some(function (o) { return /^(atencion|apoyo)\b/.test(plano(o.texto)); });
    });
    const preguntaArea = deArea.find(function (x) { return /^area\b|area.*(trabaj|pertenec|evalu|calific)|(trabaj|pertenec|evalu|calific).*area/.test(plano(x.q.titulo)); })
      || deArea.find(function (x) { return (x.q.opciones || []).length > 2; });
    const modo = evaluan.length > 1 || !preguntaArea ? 'seccion' : 'pregunta';
    const out = {};
    todas.forEach(function (x) {
      const q = x.q, t = plano(q.titulo), cod = plano(q.codigo).toUpperCase(), sec = plano(x.s.titulo);
      if (modo === 'pregunta' && preguntaArea.q === q) return;
      const ops = q.tipo === 'si_no' ? [] : (q.opciones || []);
      const con = function (re) { return ops.filter(function (o) { return re.test(plano(o.texto)); }); };
      const pon = function (tipo, extra) { if (FG.INDICADORES[tipo].tipos.indexOf(q.tipo) >= 0) out[q.id] = Object.assign({ tipo: tipo }, extra || {}); };
      if (es010(q)) { pon('confianza'); return; }
      if (['numero', 'texto_corto'].indexOf(q.tipo) >= 0) { if (/\bhoras\b/.test(t)) pon('horas'); return; }
      if (['opcion_unica', 'lista'].indexOf(q.tipo) >= 0) {
        const primera = con(/\b(a la primera|primera vez|primer contacto)\b/);
        if (primera.length) { pon('primera', { opciones: [primera[0].id] }); return; }
        if (/\bque (significa|es)\b/.test(t)) { const ok = FG.correctas(q) || con(/\bapoyo\b/).map(function (o) { return o.id; }).slice(0, 1); if (ok.length) { pon('conoce', { opciones: ok }); return; } }
        const apoyo = con(/^apoyo/);
        if (apoyo.length && con(/^atencion/).length && ops.length <= 5) { pon('apoyo', { opciones: [apoyo[0].id] }); return; }
      }
      const textos = FG.opcionesEscala(q).map(function (o) { return plano(o.texto); });
      const escala = ['cuadricula_unica', 'calificacion', 'escala_lineal'].indexOf(q.tipo) >= 0
        || (['opcion_unica', 'lista'].indexOf(q.tipo) >= 0 && textos.length >= 4 && textos.some(function (o) { return MEJOR.test(o); }) && textos.some(function (o) { return PEOR.test(o); }));
      if (!escala) return;
      const extra = ['cuadricula_unica', 'opcion_unica', 'lista'].indexOf(q.tipo) >= 0 && vaAlReves(q) ? { inv: true } : {};
      const negativas = q.tipo === 'cuadricula_unica' ? q.filas.filter(function (f) { return /\((reactivo )?invertid[ao]\)/.test(plano(f.texto)); }).map(function (f) { return f.id; }) : [];
      if (negativas.length) extra.filasInv = negativas;
      if (evaluan.length) { if (evaluan.indexOf(x.s) >= 0 || modo === 'pregunta') pon('indice', extra); return; }
      const letra = /^([B-F])[\d._-]*$/.exec(cod);
      const donde = sec + ' ' + t;
      if (letra) pon({ B: 'percepcion', C: 'sistema', D: 'compromiso', E: 'compromiso', F: 'disposicion' }[letra[1]], extra);
      else if (/conocer (la |a la )?operacion|visitar|disposicion|voluntari/.test(donde)) pon('disposicion', extra);
      else if (/compromiso|actitud|orgullo|pertenencia|como veo a la operacion/.test(donde)) pon('compromiso', extra);
      else if (/sistema|proceso|condicion|recursos|herramientas|coordinacion|me limita|causas? raiz/.test(donde)) pon('sistema', extra);
      else if (/percep|servicio|como atend|asi atiendo/.test(donde)) pon('percepcion', extra);
    });
    return { modo: modo, pregunta: preguntaArea ? preguntaArea.q.id : '', preguntas: out };
  };
})();
