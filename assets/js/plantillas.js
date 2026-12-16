/* Formularios GES · plantillas para empezar rápido. Son ejemplos editables, no instrumentos validados. */
(function () {
  'use strict';
  const FG = window.FG;
  let n = 0;
  const op = function (textos) { return textos.map(function (t, i) { return { id: 'o' + (i + 1), texto: t }; }); };
  const q = function (tipo, titulo, extra) {
    n++;
    const base = FG.nuevaPregunta(tipo, 'P' + n);
    base.id = 'q' + n;
    base.titulo = titulo;
    return Object.assign(base, extra || {});
  };
  const tema = function (id) {
    const t = FG.TEMAS.find(function (x) { return x.id === id; }) || FG.TEMAS[0];
    const r = Object.assign({}, FG.TEMA_BASE, t); r.preset = t.id; delete r.id; delete r.n; return r;
  };
  const ajustes = function (msg) { return { mostrarProgreso: true, otraRespuesta: false, numerarPreguntas: true, mensajeFinal: msg, mensajeCerrado: '', apertura: '', cierre: '', limiteRespuestas: 0 }; };
  const acuerdo = ['Totalmente en desacuerdo', 'En desacuerdo', 'Ni de acuerdo ni en desacuerdo', 'De acuerdo', 'Totalmente de acuerdo'];

  function servicio() {
    n = 0;
    return {
      titulo: 'Encuesta de satisfacción del servicio',
      descripcion: 'Tu opinión nos ayuda a mejorar. Responder toma menos de 3 minutos.',
      tema: tema('ges'), ajustes: ajustes('¡Gracias por tu opinión! La usaremos para mejorar el servicio.'),
      secciones: [{
        id: 's1', titulo: '', descripcion: '', imagen: '', siguiente: 'siguiente',
        preguntas: [
          q('lista', '¿Qué área te atendió?', { obligatoria: true, opciones: op(['Capital Humano', 'Nóminas', 'Sistemas', 'Compras', 'Mantenimiento']) }),
          q('calificacion', 'En general, ¿qué tan satisfecho estás con la atención?', { obligatoria: true, config: { max: 5, icono: 'estrella' } }),
          q('cuadricula_unica', 'Califica los siguientes aspectos', {
            obligatoria: true,
            filas: [{ id: 'f1', texto: 'Tiempo de respuesta' }, { id: 'f2', texto: 'Amabilidad' }, { id: 'f3', texto: 'Solución del problema' }, { id: 'f4', texto: 'Claridad de la información' }],
            columnas: [{ id: 'c1', texto: 'Malo' }, { id: 'c2', texto: 'Regular' }, { id: 'c3', texto: 'Bueno' }, { id: 'c4', texto: 'Excelente' }],
            config: { todasFilas: true }
          }),
          q('escala_lineal', '¿Qué tan probable es que recomiendes este servicio a un compañero?', { obligatoria: true, config: { min: 0, max: 10, etiquetaMin: 'Nada probable', etiquetaMax: 'Muy probable' } }),
          q('parrafo', '¿Qué podemos mejorar?')
        ]
      }]
    };
  }

  function salida() {
    n = 0;
    return {
      titulo: 'Encuesta de salida',
      descripcion: 'Gracias por el tiempo que trabajaste con nosotros. Tus respuestas son confidenciales y se usan solo para mejorar.',
      tema: tema('elegante'), ajustes: ajustes('Gracias por tu sinceridad. Te deseamos mucho éxito.'),
      secciones: [
        {
          id: 's1', titulo: 'Datos generales', descripcion: '', imagen: '', siguiente: 'siguiente',
          preguntas: [
            q('lista', 'Área', { obligatoria: true, opciones: op(['Operaciones', 'Administración', 'Comercial', 'Capital Humano', 'Otra']) }),
            q('opcion_unica', 'Antigüedad', { obligatoria: true, opciones: op(['Menos de 3 meses', '3 a 12 meses', '1 a 3 años', 'Más de 3 años']) }),
            q('opcion_unica', '¿Cuál es el motivo principal de tu salida?', {
              obligatoria: true, opciones: op(['Mejor oferta económica', 'Crecimiento profesional', 'Relación con jefe inmediato', 'Horario o carga de trabajo', 'Motivos personales', 'Cambio de residencia']),
              config: { otro: true, aleatorio: false, saltos: false }
            })
          ]
        },
        {
          id: 's2', titulo: 'Tu experiencia', descripcion: 'Indica qué tan de acuerdo estás con cada afirmación.', imagen: '', siguiente: 'siguiente',
          preguntas: [
            q('cuadricula_unica', 'Durante mi tiempo en la empresa…', {
              obligatoria: true,
              filas: [{ id: 'f1', texto: 'Recibí la capacitación necesaria' }, { id: 'f2', texto: 'Mi jefe me dio retroalimentación útil' }, { id: 'f3', texto: 'Mi sueldo era acorde a mis funciones' }, { id: 'f4', texto: 'Tuve oportunidades de crecer' }, { id: 'f5', texto: 'El ambiente de trabajo era bueno' }],
              columnas: acuerdo.map(function (t, i) { return { id: 'c' + (i + 1), texto: t }; }), config: { todasFilas: true }
            }),
            q('si_no', '¿Volverías a trabajar con nosotros?', { obligatoria: true }),
            q('parrafo', '¿Qué cambiarías para que otras personas se queden?')
          ]
        }
      ]
    };
  }

  function autoevaluacion() {
    n = 0;
    return {
      titulo: 'Autoevaluación de desempeño',
      descripcion: 'Evalúa con honestidad tu desempeño del periodo. Esta información se revisará con tu jefe inmediato.',
      tema: tema('fresco'), ajustes: ajustes('Tu autoevaluación quedó registrada.'),
      secciones: [
        {
          id: 's1', titulo: 'Identificación', descripcion: '', imagen: '', siguiente: 'siguiente',
          preguntas: [
            q('texto_corto', 'Nombre completo', { obligatoria: true }),
            q('texto_corto', 'Número de empleado', { obligatoria: true }),
            q('lista', 'Periodo evaluado', { obligatoria: true, opciones: op(['Enero – junio', 'Julio – diciembre']) })
          ]
        },
        {
          id: 's2', titulo: 'Competencias', descripcion: '1 = Necesito mejorar mucho · 5 = Lo hago de forma sobresaliente', imagen: '', siguiente: 'siguiente',
          preguntas: [
            q('escala_lineal', 'Cumplo los objetivos de mi puesto en tiempo y forma', { obligatoria: true, config: { min: 1, max: 5, etiquetaMin: 'Necesito mejorar', etiquetaMax: 'Sobresaliente' } }),
            q('escala_lineal', 'Trabajo en equipo y apoyo a mis compañeros', { obligatoria: true, config: { min: 1, max: 5, etiquetaMin: 'Necesito mejorar', etiquetaMax: 'Sobresaliente' } }),
            q('escala_lineal', 'Comunico con claridad avances y problemas', { obligatoria: true, config: { min: 1, max: 5, etiquetaMin: 'Necesito mejorar', etiquetaMax: 'Sobresaliente' } }),
            q('escala_lineal', 'Propongo mejoras a los procesos', { obligatoria: true, config: { min: 1, max: 5, etiquetaMin: 'Necesito mejorar', etiquetaMax: 'Sobresaliente' } })
          ]
        },
        {
          id: 's3', titulo: 'Logros y desarrollo', descripcion: '', imagen: '', siguiente: 'siguiente',
          preguntas: [
            q('parrafo', 'Menciona tus tres logros más importantes del periodo', { obligatoria: true }),
            q('casillas', '¿En qué temas te gustaría capacitarte?', { opciones: op(['Liderazgo', 'Excel y análisis de datos', 'Atención a clientes', 'Seguridad e higiene', 'Comunicación efectiva']), config: { otro: true, max: 3, min: '' } }),
            q('archivo', 'Evidencias (opcional)', { ayuda: 'Puedes adjuntar reconocimientos, reportes o constancias.', config: { tipos: ['pdf', 'imagen', 'word', 'excel'], maxArchivos: 3, maxMB: 10 } })
          ]
        }
      ]
    };
  }

  FG.PLANTILLAS = [
    { id: 'blanco', n: 'En blanco', d: 'Empieza desde cero', color: '#015EA3', crear: function () { return FG.definicionVacia('Formulario sin título'); } },
    { id: 'servicio', n: 'Encuesta de servicio', d: 'Satisfacción, NPS y comentarios', color: '#015EA3', crear: servicio },
    { id: 'salida', n: 'Encuesta de salida', d: 'Motivos de baja y experiencia', color: '#1E1B31', crear: salida },
    { id: 'autoevaluacion', n: 'Autoevaluación', d: 'Competencias, logros y evidencias', color: '#0F766E', crear: autoevaluacion }
  ];
})();
