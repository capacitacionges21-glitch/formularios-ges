/* Formularios GES · página pública de respuesta (f.html?id=...) */
(function () {
  'use strict';
  const FG = window.FG;
  const CFG = window.FG_CONFIG || {};
  const app = document.getElementById('app');
  const marca = CFG.MARCA || 'Formularios GES';
  const params = new URLSearchParams(location.search);
  const id = params.get('id') || '';
  const incrustado = params.get('embed') === '1';

  /* En algunos celulares el navegador dibuja la página más ancha que la pantalla (zoom de página menor a 100 %
   * o «Sitio para computadora») y todo se ve diminuto. Si pasa, se agranda el formulario en la misma proporción. */
  let anchoVisto = 0;
  function ajustarAPantalla() {
    const ancho = document.documentElement.clientWidth;
    if (!ancho || ancho === anchoVisto) return;
    anchoVisto = ancho;
    let z = 1;
    if (window.matchMedia && matchMedia('(pointer: coarse)').matches && window.screen && screen.width) {
      // iOS siempre informa el ancho en vertical, por eso se elige el lado según la orientación.
      const tipo = (screen.orientation && screen.orientation.type) || (window.innerWidth > window.innerHeight ? 'landscape' : 'portrait');
      const lado = tipo.indexOf('landscape') === 0 ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
      z = ancho / lado;
    }
    z = z > 1.25 ? Math.min(z, 3) : 1;
    app.style.zoom = z === 1 ? '' : z.toFixed(3);
    app.style.minHeight = incrustado ? '0' : z === 1 ? '' : 'calc(100vh / ' + z.toFixed(3) + ')';
  }
  ajustarAPantalla();
  window.addEventListener('resize', ajustarAPantalla);
  if (FG.DEMO) {
    document.getElementById('aviso-demo').appendChild(FG.h('div', { class: 'fg-demo' },
      'Modo demostración: este formulario existe solo en este navegador y las respuestas no se envían a ningún servidor.'));
  }

  async function iniciar() {
    if (!id) { FG.pintarAviso(app, null, 'Enlace incompleto', 'Este enlace no indica qué formulario abrir. Pide de nuevo el enlace a quien te lo compartió.', marca); return; }
    let r;
    try {
      r = await FG.api('formulario.publico', { id: id });
    } catch (e) {
      const titulo = e.codigo === 'NO_EXISTE' ? 'Formulario no encontrado' : e.codigo === 'NO_DISPONIBLE' ? 'Formulario no disponible' : 'No se pudo cargar';
      const msg = e.codigo === 'RED' ? 'Revisa tu conexión a internet y vuelve a cargar la página.' : e.message;
      FG.pintarAviso(app, null, titulo, msg, marca);
      return;
    }
    const def = r.def;
    document.title = def.titulo || 'Formulario';
    if (!r.abierto) { FG.pintarAviso(app, def, def.titulo, r.motivo, marca); return; }
    FG.renderizar(app, def, {
      marca: marca,
      guardarBorrador: true,
      enviar: async function (payload) {
        let ultimo;
        for (let intento = 0; intento < 3; intento++) {
          try { return await FG.api('respuesta.enviar', payload); }
          catch (e) {
            ultimo = e;
            if (e.codigo !== 'RED' && e.codigo !== 'OCUPADO') break;
            await new Promise(function (ok) { setTimeout(ok, 1500 * (intento + 1)); });
          }
        }
        throw ultimo;
      }
    });
    if (incrustado) app.style.minHeight = '0';
  }
  iniciar();
})();
