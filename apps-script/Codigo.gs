/**
 * FORMULARIOS GES — Servidor (Google Apps Script)
 * Versión 1.2.0 · Etapa 1 (tipo Google Forms) + personalización + puntuación + indicadores por área
 * Si ya lo tenías instalado: pega este archivo encima y usa Implementar › Administrar implementaciones ›
 * editar › Versión: Nueva versión. La URL no cambia y no hay que volver a ejecutar «instalar».
 *
 * CÓMO SE INSTALA (resumen; la guía completa está en README.md del repositorio):
 *   1. Pega este archivo completo en Código.gs y guarda.
 *   2. Elige la función «instalar» en la barra superior y pulsa Ejecutar. Autoriza los permisos.
 *   3. Abre «Registro de ejecución»: ahí aparece la contraseña temporal del usuario «admin».
 *   4. Implementar › Nueva implementación › Aplicación web
 *        Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario
 *   5. Copia la URL que termina en /exec y pégala en assets/js/config.js del sitio.
 *
 * SEGURIDAD: este archivo no contiene contraseñas ni llaves. Puede vivir en un repositorio público.
 */

const APP = {
  nombre: 'Formularios GES',
  version: '1.2.0',
  sesionSeg: 21600,          // 6 horas (máximo que permite CacheService)
  maxIntentos: 5,            // intentos fallidos de acceso antes de bloquear
  bloqueoSeg: 900,           // 15 minutos de bloqueo
  iteracionesHash: 200,
  maxSolicitudMB: 30,        // tamaño máximo de una solicitud (incluye archivos)
  maxDefinicionMB: 8,        // tamaño máximo de un formulario guardado (incluye imágenes)
  respaldosConservar: 14
};

const ROLES = { lector: 1, editor: 2, admin: 3 };

const TIPOS_VALIDOS = [
  'texto_corto', 'parrafo', 'numero', 'correo', 'telefono', 'fecha', 'hora',
  'opcion_unica', 'casillas', 'lista', 'si_no',
  'escala_lineal', 'calificacion',
  'cuadricula_unica', 'cuadricula_casillas',
  'archivo', 'foto',
  'texto_info'
];

const ENCABEZADOS = {
  Formularios: ['id', 'titulo', 'estado', 'version', 'pendiente', 'respuestas', 'creado', 'actualizado', 'publicado', 'autor', 'defId', 'respId', 'archId'],
  Usuarios: ['usuario', 'nombre', 'rol', 'sal', 'hash', 'activo', 'debeCambiar', 'creado', 'ultimoAcceso'],
  Bitacora: ['fecha', 'usuario', 'accion', 'objeto', 'detalle']
};

class ErrorApp extends Error {
  constructor(mensaje, codigo) { super(mensaje); this.codigo = codigo || null; }
}

/* =========================================================================
 * INSTALACIÓN
 * ========================================================================= */

/** Ejecuta esta función UNA vez desde el editor. Crea carpetas, hojas y el usuario admin. */
function instalar() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('CONFIG_ID')) {
    try {
      SpreadsheetApp.openById(props.getProperty('CONFIG_ID'));
      console.log('Formularios GES ya estaba instalado. Si olvidaste la contraseña de admin, ejecuta «restablecerAdmin».');
      return;
    } catch (e) { /* la hoja ya no existe: se reinstala */ }
  }

  const raiz = DriveApp.createFolder('Formularios GES');
  const defs = raiz.createFolder('Definiciones');
  const resp = raiz.createFolder('Respuestas');
  const arch = raiz.createFolder('Archivos subidos');
  const resg = raiz.createFolder('Respaldos');

  const ss = SpreadsheetApp.create('Formularios GES · Configuración');
  DriveApp.getFileById(ss.getId()).moveTo(raiz);
  Object.keys(ENCABEZADOS).forEach(function (nombre) {
    const sh = ss.insertSheet(nombre);
    sh.getRange(1, 1, 1, ENCABEZADOS[nombre].length).setValues([ENCABEZADOS[nombre]]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:Z').setNumberFormat('@'); // texto plano: evita que Sheets convierta ids o claves
  });
  ss.getSheets().forEach(function (sh) { if (!ENCABEZADOS[sh.getName()]) ss.deleteSheet(sh); });
  ['Formularios', 'Bitacora'].forEach(function (n) {
    const sh = ss.getSheetByName(n);
    const cols = n === 'Formularios' ? ['creado', 'actualizado', 'publicado'] : ['fecha'];
    cols.forEach(function (c) {
      const j = ENCABEZADOS[n].indexOf(c) + 1;
      sh.getRange(2, j, sh.getMaxRows() - 1, 1).setNumberFormat('yyyy-mm-dd hh:mm');
    });
  });

  props.setProperties({
    CONFIG_ID: ss.getId(), RAIZ_ID: raiz.getId(), DEFS_ID: defs.getId(),
    RESP_ID: resp.getId(), ARCH_ID: arch.getId(), RESG_ID: resg.getId()
  });

  const temporal = contrasenaTemporal_();
  const sal = 's$' + Utilities.getUuid().replace(/-/g, '');
  agregar_(tabla_('Usuarios'), {
    usuario: 'admin', nombre: 'Administrador', rol: 'admin', sal: sal, hash: hash_(temporal, sal),
    activo: 'si', debeCambiar: 'si', creado: new Date(), ultimoAcceso: ''
  });

  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'respaldoDiario') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('respaldoDiario').timeBased().everyDays(1).atHour(2).create();

  registrar_('sistema', 'instalar', '', 'Instalación inicial');
  console.log('INSTALACIÓN TERMINADA');
  console.log('Carpeta en Drive: ' + raiz.getUrl());
  console.log('Usuario: admin');
  console.log('Contraseña temporal: ' + temporal + '   (se pedirá cambiarla al entrar)');
}

/** Si se pierde la contraseña de admin: genera una nueva temporal y la muestra en el registro. */
function restablecerAdmin() {
  const t = tabla_('Usuarios');
  const u = t.filas.find(function (f) { return String(f.usuario) === 'admin'; });
  const temporal = contrasenaTemporal_();
  const sal = 's$' + Utilities.getUuid().replace(/-/g, '');
  if (u) actualizar_(t, u, { sal: sal, hash: hash_(temporal, sal), activo: 'si', debeCambiar: 'si' });
  else agregar_(t, { usuario: 'admin', nombre: 'Administrador', rol: 'admin', sal: sal, hash: hash_(temporal, sal), activo: 'si', debeCambiar: 'si', creado: new Date() });
  CacheService.getScriptCache().remove('intentos_admin');
  registrar_('sistema', 'restablecerAdmin', 'admin', '');
  console.log('Usuario: admin · Contraseña temporal: ' + temporal);
}

/** Copia diaria de la hoja de configuración (la programa «instalar»). */
function respaldoDiario() {
  const props = PropertiesService.getScriptProperties();
  const carpeta = DriveApp.getFolderById(props.getProperty('RESG_ID'));
  const fecha = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  DriveApp.getFileById(props.getProperty('CONFIG_ID')).makeCopy('Respaldo configuración ' + fecha, carpeta);
  const archivos = [];
  const it = carpeta.getFiles();
  while (it.hasNext()) archivos.push(it.next());
  archivos.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  archivos.slice(APP.respaldosConservar).forEach(function (f) { f.setTrashed(true); });
}

/* =========================================================================
 * ENTRADA HTTP
 * ========================================================================= */

function doGet() {
  return json_({ ok: true, app: APP.nombre, version: APP.version });
}

function doPost(e) {
  let req;
  try {
    if (!e || !e.postData) throw new ErrorApp('Solicitud vacía');
    if (e.postData.length > APP.maxSolicitudMB * 1024 * 1024) throw new ErrorApp('La solicitud es demasiado grande. Reduce el tamaño de los archivos.');
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: err instanceof ErrorApp ? err.message : 'Solicitud inválida' });
  }
  try {
    const accion = ACCIONES[req.accion];
    if (!accion) throw new ErrorApp('Acción desconocida');
    const ses = accion.rol ? sesion_(req.token, accion.rol, req.accion) : null;
    const datos = accion.fn(req.datos || {}, ses);
    return json_({ ok: true, datos: datos === undefined ? null : datos });
  } catch (err) {
    if (!(err instanceof ErrorApp)) console.error(req && req.accion, err && err.stack ? err.stack : err);
    return json_({ ok: false, error: err instanceof ErrorApp ? err.message : 'Ocurrió un error en el servidor. Intenta de nuevo.', codigo: err.codigo || null });
  }
}

const ACCIONES = {
  // Públicas (sin sesión)
  'formulario.publico': { rol: null, fn: formularioPublico_ },
  'respuesta.enviar': { rol: null, fn: enviarRespuesta_ },
  'login': { rol: null, fn: login_ },
  // Con sesión
  'logout': { rol: 'lector', fn: logout_ },
  'yo': { rol: 'lector', fn: function (d, s) { return s; } },
  'password.cambiar': { rol: 'lector', fn: cambiarPassword_ },
  'formularios.listar': { rol: 'lector', fn: listarFormularios_ },
  'formulario.obtener': { rol: 'lector', fn: obtenerFormulario_ },
  'formulario.crear': { rol: 'editor', fn: crearFormulario_ },
  'formulario.guardar': { rol: 'editor', fn: guardarFormulario_ },
  'formulario.publicar': { rol: 'editor', fn: publicarFormulario_ },
  'formulario.estado': { rol: 'editor', fn: cambiarEstado_ },
  'formulario.duplicar': { rol: 'editor', fn: duplicarFormulario_ },
  'respuestas.obtener': { rol: 'lector', fn: obtenerRespuestas_ },
  'usuarios.listar': { rol: 'admin', fn: listarUsuarios_ },
  'usuarios.guardar': { rol: 'admin', fn: guardarUsuario_ },
  'usuarios.restablecer': { rol: 'admin', fn: restablecerUsuario_ },
  'bitacora.listar': { rol: 'admin', fn: listarBitacora_ }
};

/* =========================================================================
 * SESIONES Y USUARIOS
 * ========================================================================= */

function login_(d) {
  const usuario = String(d.usuario || '').trim().toLowerCase();
  const pass = String(d.password || '');
  if (!usuario || !pass) throw new ErrorApp('Escribe usuario y contraseña.');
  const cache = CacheService.getScriptCache();
  const claveIntentos = 'intentos_' + usuario;
  const intentos = Number(cache.get(claveIntentos) || 0);
  if (intentos >= APP.maxIntentos) throw new ErrorApp('Demasiados intentos. Espera 15 minutos e intenta de nuevo.');

  const t = tabla_('Usuarios');
  const u = t.filas.find(function (f) { return String(f.usuario).toLowerCase() === usuario; });
  if (!u || String(u.activo) !== 'si' || hash_(pass, String(u.sal)) !== String(u.hash)) {
    cache.put(claveIntentos, String(intentos + 1), APP.bloqueoSeg);
    registrar_(usuario, 'login.fallido', '', '');
    throw new ErrorApp('Usuario o contraseña incorrectos.');
  }
  cache.remove(claveIntentos);
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  const ses = { usuario: String(u.usuario), nombre: String(u.nombre), rol: String(u.rol), debeCambiar: String(u.debeCambiar) === 'si' };
  cache.put('sesion_' + token, JSON.stringify(ses), APP.sesionSeg);
  actualizar_(t, u, { ultimoAcceso: new Date() });
  registrar_(ses.usuario, 'login', '', '');
  return Object.assign({ token: token }, ses);
}

function sesion_(token, rolMinimo, accion) {
  if (!token) throw new ErrorApp('Inicia sesión.', 'SESION');
  const cache = CacheService.getScriptCache();
  const raw = cache.get('sesion_' + token);
  if (!raw) throw new ErrorApp('Tu sesión venció. Inicia sesión de nuevo.', 'SESION');
  const ses = JSON.parse(raw);
  ses.token = token;
  if (ses.debeCambiar && ['password.cambiar', 'logout', 'yo'].indexOf(accion) < 0) throw new ErrorApp('Debes cambiar tu contraseña.', 'CAMBIAR');
  if ((ROLES[ses.rol] || 0) < ROLES[rolMinimo]) throw new ErrorApp('No tienes permiso para esta acción.', 'PERMISO');
  return ses;
}

function logout_(d, ses) {
  CacheService.getScriptCache().remove('sesion_' + ses.token);
  return true;
}

function cambiarPassword_(d, ses) {
  const nueva = String(d.nueva || '');
  validarPassword_(nueva);
  const t = tabla_('Usuarios');
  const u = t.filas.find(function (f) { return String(f.usuario) === ses.usuario; });
  if (!u) throw new ErrorApp('Usuario no encontrado.');
  if (hash_(String(d.actual || ''), String(u.sal)) !== String(u.hash)) throw new ErrorApp('La contraseña actual no es correcta.');
  const sal = 's$' + Utilities.getUuid().replace(/-/g, '');
  actualizar_(t, u, { sal: sal, hash: hash_(nueva, sal), debeCambiar: 'no' });
  ses.debeCambiar = false;
  const copia = Object.assign({}, ses); delete copia.token;
  CacheService.getScriptCache().put('sesion_' + ses.token, JSON.stringify(copia), APP.sesionSeg);
  registrar_(ses.usuario, 'password.cambiar', '', '');
  return copia;
}

function validarPassword_(p) {
  if (p.length < 8) throw new ErrorApp('La contraseña debe tener al menos 8 caracteres.');
  if (!/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(p) || !/[0-9]/.test(p)) throw new ErrorApp('La contraseña debe combinar letras y números.');
}

function listarUsuarios_() {
  return tabla_('Usuarios').filas.map(function (u) {
    return { usuario: String(u.usuario), nombre: String(u.nombre), rol: String(u.rol), activo: String(u.activo) === 'si', ultimoAcceso: u.ultimoAcceso || null };
  });
}

function guardarUsuario_(d, ses) {
  const usuario = String(d.usuario || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) throw new ErrorApp('Usuario no válido: usa de 3 a 40 letras minúsculas, números, punto, guion o guion bajo.');
  if (!ROLES[d.rol]) throw new ErrorApp('Rol no válido.');
  const nombre = texto_(d.nombre, 80) || usuario;
  const t = tabla_('Usuarios');
  const u = t.filas.find(function (f) { return String(f.usuario) === usuario; });
  const activo = d.activo === false ? 'no' : 'si';
  if (u) {
    if (String(u.rol) === 'admin' && (d.rol !== 'admin' || activo === 'no')) {
      const admins = t.filas.filter(function (f) { return String(f.rol) === 'admin' && String(f.activo) === 'si'; });
      if (admins.length <= 1) throw new ErrorApp('Debe quedar al menos un administrador activo.');
    }
    actualizar_(t, u, { nombre: nombre, rol: d.rol, activo: activo });
    registrar_(ses.usuario, 'usuario.actualizar', usuario, d.rol + ' ' + activo);
    return { usuario: usuario };
  }
  const temporal = contrasenaTemporal_();
  const sal = 's$' + Utilities.getUuid().replace(/-/g, '');
  agregar_(t, { usuario: usuario, nombre: nombre, rol: d.rol, sal: sal, hash: hash_(temporal, sal), activo: 'si', debeCambiar: 'si', creado: new Date() });
  registrar_(ses.usuario, 'usuario.crear', usuario, d.rol);
  return { usuario: usuario, temporal: temporal };
}

function restablecerUsuario_(d, ses) {
  const t = tabla_('Usuarios');
  const u = t.filas.find(function (f) { return String(f.usuario) === String(d.usuario); });
  if (!u) throw new ErrorApp('Usuario no encontrado.');
  const temporal = contrasenaTemporal_();
  const sal = 's$' + Utilities.getUuid().replace(/-/g, '');
  actualizar_(t, u, { sal: sal, hash: hash_(temporal, sal), debeCambiar: 'si' });
  CacheService.getScriptCache().remove('intentos_' + String(u.usuario));
  registrar_(ses.usuario, 'usuario.restablecer', String(u.usuario), '');
  return { usuario: String(u.usuario), temporal: temporal };
}

function listarBitacora_() {
  const f = tabla_('Bitacora').filas;
  return f.slice(-300).reverse().map(function (r) {
    return { fecha: r.fecha, usuario: String(r.usuario), accion: String(r.accion), objeto: String(r.objeto), detalle: String(r.detalle) };
  });
}

/* =========================================================================
 * FORMULARIOS (ADMINISTRACIÓN)
 * ========================================================================= */

function listarFormularios_(d) {
  return tabla_('Formularios').filas
    .filter(function (f) { return d.archivados ? true : String(f.estado) !== 'archivado'; })
    .map(resumenIndice_)
    .sort(function (a, b) { return new Date(b.actualizado) - new Date(a.actualizado); });
}

function resumenIndice_(f) {
  return {
    id: String(f.id), titulo: String(f.titulo), estado: String(f.estado), version: Number(f.version || 0),
    pendiente: String(f.pendiente) === 'si', respuestas: Number(f.respuestas || 0),
    creado: f.creado, actualizado: f.actualizado, publicado: f.publicado || null, autor: String(f.autor)
  };
}

function crearFormulario_(d, ses) {
  const id = 'f' + Utilities.getUuid().replace(/-/g, '').slice(0, 11);
  const titulo = texto_(d.titulo, 150) || 'Formulario sin título';
  const def = d.def ? limpiarDefinicion_(d.def) : definicionInicial_(titulo);
  def.id = id; def.titulo = titulo;
  const archivo = DriveApp.getFolderById(prop_('DEFS_ID')).createFile(id + '.json', JSON.stringify({ borrador: def, publicado: null }), 'application/json');
  const ahora = new Date();
  agregar_(tabla_('Formularios'), {
    id: id, titulo: titulo, estado: 'borrador', version: 0, pendiente: 'no', respuestas: 0,
    creado: ahora, actualizado: ahora, publicado: '', autor: ses.usuario, defId: archivo.getId(), respId: '', archId: ''
  });
  registrar_(ses.usuario, 'formulario.crear', id, titulo);
  return { id: id };
}

function obtenerFormulario_(d) {
  const r = indice_(d.id);
  const doc = leerDefinicion_(r.fila);
  return {
    resumen: resumenIndice_(r.fila),
    def: doc.borrador,
    servidor: APP.version,
    publicado: doc.publicado ? { version: doc.publicado.version } : null,
    hojaUrl: r.fila.respId ? 'https://docs.google.com/spreadsheets/d/' + r.fila.respId + '/edit' : null,
    carpetaUrl: r.fila.archId ? 'https://drive.google.com/drive/folders/' + r.fila.archId : null
  };
}

function guardarFormulario_(d, ses) {
  const r = indice_(d.id);
  const def = limpiarDefinicion_(d.def);
  def.id = String(r.fila.id);
  const doc = leerDefinicion_(r.fila);
  doc.borrador = def;
  escribirDefinicion_(r.fila, doc);
  const cambios = { titulo: def.titulo, actualizado: new Date() };
  if (String(r.fila.estado) !== 'borrador') cambios.pendiente = 'si';
  actualizar_(r.t, r.fila, cambios);
  return resumenIndice_(r.fila);
}

function publicarFormulario_(d, ses) {
  const r = indice_(d.id);
  const doc = leerDefinicion_(r.fila);
  const def = doc.borrador;
  const errores = validarParaPublicar_(def);
  if (errores.length) throw new ErrorApp('No se puede publicar: ' + errores.join(' '));
  const version = Number(r.fila.version || 0) + 1;
  const pub = JSON.parse(JSON.stringify(def));
  pub.version = version;
  pub.publicadoEn = new Date().toISOString();
  doc.publicado = pub;
  escribirDefinicion_(r.fila, doc);

  const cambios = { version: version, pendiente: 'no', publicado: new Date(), actualizado: new Date() };
  if (String(r.fila.estado) === 'borrador' || String(r.fila.estado) === 'archivado') cambios.estado = 'publicado';
  if (!r.fila.respId) {
    const ss = SpreadsheetApp.create('Respuestas · ' + def.titulo);
    DriveApp.getFileById(ss.getId()).moveTo(DriveApp.getFolderById(prop_('RESP_ID')));
    const sh = ss.getSheets()[0];
    sh.setName('Respuestas');
    sh.getRange(1, 1, 1, 3).setValues([['Marca temporal', 'ID respuesta', 'Versión']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    ss.insertSheet('Diccionario');
    cambios.respId = ss.getId();
    const carpeta = DriveApp.getFolderById(prop_('ARCH_ID')).createFolder(def.titulo + ' (' + r.fila.id + ')');
    cambios.archId = carpeta.getId();
  }
  actualizar_(r.t, r.fila, cambios);
  const ss = SpreadsheetApp.openById(String(r.fila.respId));
  asegurarColumnas_(ss.getSheetByName('Respuestas'), columnasDe_(pub));
  escribirDiccionario_(ss.getSheetByName('Diccionario') || ss.insertSheet('Diccionario'), pub);
  CacheService.getScriptCache().remove('pub_' + r.fila.id);
  registrar_(ses.usuario, 'formulario.publicar', String(r.fila.id), 'v' + version);
  return resumenIndice_(r.fila);
}

function cambiarEstado_(d, ses) {
  const r = indice_(d.id);
  const estado = String(d.estado);
  if (['publicado', 'cerrado', 'archivado'].indexOf(estado) < 0) throw new ErrorApp('Estado no válido.');
  if (estado === 'publicado' && !Number(r.fila.version)) throw new ErrorApp('Publica el formulario primero.');
  actualizar_(r.t, r.fila, { estado: estado, actualizado: new Date() });
  CacheService.getScriptCache().remove('pub_' + r.fila.id);
  registrar_(ses.usuario, 'formulario.estado', String(r.fila.id), estado);
  return resumenIndice_(r.fila);
}

function duplicarFormulario_(d, ses) {
  const r = indice_(d.id);
  const doc = leerDefinicion_(r.fila);
  const def = JSON.parse(JSON.stringify(doc.borrador));
  return crearFormulario_({ titulo: def.titulo + ' (copia)', def: def }, ses);
}

function obtenerRespuestas_(d) {
  const r = indice_(d.id);
  const doc = leerDefinicion_(r.fila);
  if (!r.fila.respId) return { columnas: [], filas: [], def: doc.publicado || doc.borrador, hojaUrl: null };
  const sh = SpreadsheetApp.openById(String(r.fila.respId)).getSheetByName('Respuestas');
  const valores = sh.getDataRange().getValues();
  const columnas = valores.shift().map(String);
  return {
    columnas: columnas,
    filas: valores,
    def: doc.publicado || doc.borrador,
    hojaUrl: 'https://docs.google.com/spreadsheets/d/' + r.fila.respId + '/edit'
  };
}

/* =========================================================================
 * FORMULARIO PÚBLICO Y RESPUESTAS
 * ========================================================================= */

function formularioPublico_(d) {
  const id = String(d.id || '');
  if (!/^f[a-f0-9]{11}$/.test(id)) throw new ErrorApp('Formulario no encontrado.', 'NO_EXISTE');
  const cache = CacheService.getScriptCache();
  const enCache = cache.get('pub_' + id);
  if (enCache) return JSON.parse(enCache);

  const r = indice_(id, true);
  if (!r) throw new ErrorApp('Formulario no encontrado.', 'NO_EXISTE');
  const doc = leerDefinicion_(r.fila);
  const pub = doc.publicado;
  if (!pub || String(r.fila.estado) === 'borrador' || String(r.fila.estado) === 'archivado') throw new ErrorApp('Este formulario no está disponible.', 'NO_DISPONIBLE');
  const disp = disponibilidad_(r.fila, pub);
  const salida = { def: sinClave_(pub), abierto: disp.abierto, motivo: disp.motivo };
  const texto = JSON.stringify(salida);
  if (texto.length < 95000) cache.put('pub_' + id, texto, 300);
  return salida;
}

function disponibilidad_(fila, pub) {
  const aj = pub.ajustes || {};
  const ahora = new Date();
  if (String(fila.estado) === 'cerrado') return { abierto: false, motivo: aj.mensajeCerrado || 'Este formulario ya no acepta respuestas.' };
  if (aj.apertura && ahora < new Date(aj.apertura)) return { abierto: false, motivo: 'Este formulario abre el ' + fechaLegible_(aj.apertura) + '.' };
  if (aj.cierre && ahora > new Date(aj.cierre)) return { abierto: false, motivo: aj.mensajeCerrado || 'Este formulario cerró el ' + fechaLegible_(aj.cierre) + '.' };
  if (Number(aj.limiteRespuestas) > 0 && Number(fila.respuestas || 0) >= Number(aj.limiteRespuestas)) return { abierto: false, motivo: aj.mensajeCerrado || 'Este formulario alcanzó el límite de respuestas.' };
  return { abierto: true, motivo: '' };
}

function enviarRespuesta_(d) {
  const id = String(d.formId || '');
  if (!/^f[a-f0-9]{11}$/.test(id)) throw new ErrorApp('Formulario no encontrado.');
  if (d.web) throw new ErrorApp('No se pudo enviar.'); // campo trampa contra robots
  const rid = String(d.respuestaId || '');
  if (!/^[a-zA-Z0-9-]{10,60}$/.test(rid)) throw new ErrorApp('Solicitud inválida.');
  const cache = CacheService.getScriptCache();
  if (cache.get('resp_' + rid)) return { duplicada: true };

  const r = indice_(id, true);
  if (!r) throw new ErrorApp('Formulario no encontrado.');
  const doc = leerDefinicion_(r.fila);
  const pub = doc.publicado;
  if (!pub || ['publicado', 'cerrado'].indexOf(String(r.fila.estado)) < 0) throw new ErrorApp('Este formulario no está disponible.');
  const disp = disponibilidad_(r.fila, pub);
  if (!disp.abierto) throw new ErrorApp(disp.motivo, 'CERRADO');

  const resp = d.respuestas && typeof d.respuestas === 'object' ? d.respuestas : {};
  const visitadas = recorrido_(pub, resp);
  const errores = validarRespuestas_(pub, visitadas, resp, d.archivos || {});
  if (errores.length) throw new ErrorApp(errores[0], 'VALIDACION');

  // Archivos: se guardan antes del bloqueo para no detener a otros
  const urls = guardarArchivos_(pub, visitadas, d.archivos || {}, String(r.fila.archId), rid);

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw new ErrorApp('Hay muchas respuestas en este momento. Espera unos segundos y vuelve a enviar.', 'OCUPADO');
  try {
    if (cache.get('resp_' + rid)) return { duplicada: true };
    const sh = SpreadsheetApp.openById(String(r.fila.respId)).getSheetByName('Respuestas');
    const celdas = celdasDe_(pub, visitadas, resp, urls);
    const columnas = asegurarColumnas_(sh, Object.keys(celdas));
    const fila = columnas.map(function (c) {
      if (c === 'Marca temporal') return new Date();
      if (c === 'ID respuesta') return rid;
      if (c === 'Versión') return pub.version;
      return celdas.hasOwnProperty(c) ? celdas[c] : '';
    });
    sh.appendRow(fila);
    const ri = indice_(id, true);
    actualizar_(ri.t, ri.fila, { respuestas: Number(ri.fila.respuestas || 0) + 1 });
    cache.put('resp_' + rid, '1', 21600);
  } finally {
    lock.releaseLock();
  }
  cache.remove('pub_' + id);
  return { ok: true };
}

/** Secuencia de secciones que recorre quien responde (misma lógica que motor.js). */
function recorrido_(def, resp) {
  const secs = def.secciones || [];
  const visitadas = [];
  let i = 0;
  let guardia = 0;
  while (i >= 0 && i < secs.length && guardia++ < 200) {
    visitadas.push(i);
    i = siguienteSeccion_(def, i, resp);
  }
  return visitadas;
}

function siguienteSeccion_(def, i, resp) {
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
}

function validarRespuestas_(def, visitadas, resp, archivos) {
  const errores = [];
  visitadas.forEach(function (si) {
    (def.secciones[si].preguntas || []).forEach(function (q) {
      if (q.tipo === 'texto_info') return;
      const v = resp[q.id];
      const c = q.config || {};
      const nombre = '«' + (q.titulo || q.codigo) + '»';
      const vacio = esVacio_(q, v, archivos[q.id]);
      if (vacio) { if (q.obligatoria) errores.push('Falta responder ' + nombre + '.'); return; }
      const s = typeof v === 'string' ? v : '';
      switch (q.tipo) {
        case 'texto_corto': case 'parrafo':
          if (s.length > (Number(c.maxLargo) || (q.tipo === 'parrafo' ? 5000 : 500))) errores.push(nombre + ' es demasiado largo.');
          break;
        case 'correo':
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) errores.push(nombre + ': correo no válido.');
          break;
        case 'telefono':
          if (!/^[0-9+()\s-]{7,20}$/.test(s)) errores.push(nombre + ': teléfono no válido.');
          break;
        case 'numero': {
          const n = Number(v);
          if (!isFinite(n)) errores.push(nombre + ': escribe un número.');
          else if (c.min !== '' && c.min != null && n < Number(c.min)) errores.push(nombre + ': el mínimo es ' + c.min + '.');
          else if (c.max !== '' && c.max != null && n > Number(c.max)) errores.push(nombre + ': el máximo es ' + c.max + '.');
          break;
        }
        case 'fecha': if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) errores.push(nombre + ': fecha no válida.'); break;
        case 'hora': if (!/^\d{2}:\d{2}$/.test(s)) errores.push(nombre + ': hora no válida.'); break;
        case 'opcion_unica': case 'lista':
          if (v !== '__otro' && !(q.opciones || []).some(function (o) { return o.id === v; })) errores.push(nombre + ': opción no válida.');
          break;
        case 'si_no': if (v !== 'si' && v !== 'no') errores.push(nombre + ': opción no válida.'); break;
        case 'casillas': {
          if (!Array.isArray(v)) { errores.push(nombre + ': respuesta no válida.'); break; }
          if (c.min && v.length < Number(c.min)) errores.push(nombre + ': elige al menos ' + c.min + '.');
          if (c.max && v.length > Number(c.max)) errores.push(nombre + ': elige como máximo ' + c.max + '.');
          break;
        }
        case 'escala_lineal': {
          const n = Number(v), a = c.min === 0 ? 0 : Number(c.min || 1), b = Number(c.max || 5);
          if (!(n >= a && n <= b && Math.round(n) === n)) errores.push(nombre + ': valor fuera de la escala.');
          break;
        }
        case 'calificacion': {
          const n = Number(v);
          if (!(n >= 1 && n <= Number(c.max || 5) && Math.round(n) === n)) errores.push(nombre + ': calificación no válida.');
          break;
        }
        case 'cuadricula_unica': case 'cuadricula_casillas': {
          if (typeof v !== 'object' || Array.isArray(v)) { errores.push(nombre + ': respuesta no válida.'); break; }
          if (q.obligatoria && c.todasFilas !== false) {
            const faltan = (q.filas || []).some(function (f) { const x = v[f.id]; return x == null || x === '' || (Array.isArray(x) && !x.length); });
            if (faltan) errores.push('Responde todas las filas de ' + nombre + '.');
          }
          break;
        }
        case 'archivo': case 'foto': {
          const lista = archivos[q.id] || [];
          const maxN = Number(c.maxArchivos || (q.tipo === 'foto' ? 3 : 1));
          if (lista.length > maxN) errores.push(nombre + ': máximo ' + maxN + ' archivo(s).');
          const maxMB = Number(c.maxMB || 10);
          lista.forEach(function (a) {
            const bytes = Math.floor(String(a.datos || '').length * 3 / 4);
            if (bytes > maxMB * 1024 * 1024) errores.push(nombre + ': «' + a.nombre + '» supera ' + maxMB + ' MB.');
            if (!mimePermitido_(q, String(a.tipo || ''), String(a.nombre || ''))) errores.push(nombre + ': tipo de archivo no permitido (' + a.nombre + ').');
          });
          break;
        }
      }
    });
  });
  return errores;
}

function esVacio_(q, v, archivos) {
  if (q.tipo === 'archivo' || q.tipo === 'foto') return !archivos || !archivos.length;
  if (v == null || v === '') return true;
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === 'object') return Object.keys(v).every(function (k) { const x = v[k]; return x == null || x === '' || (Array.isArray(x) && !x.length); });
  return false;
}

const GRUPOS_MIME = {
  imagen: /^image\/(jpeg|png|gif|webp|heic|heif)$/,
  pdf: /^application\/pdf$/,
  word: /(msword|wordprocessingml)/,
  excel: /(ms-excel|spreadsheetml|text\/csv)/,
  presentacion: /(ms-powerpoint|presentationml)/,
  video: /^video\//,
  audio: /^audio\//
};

function mimePermitido_(q, mime, nombre) {
  if (/\.(exe|bat|cmd|js|vbs|ps1|msi|scr|jar|com|html?|svg)$/i.test(nombre)) return false;
  if (q.tipo === 'foto') return GRUPOS_MIME.imagen.test(mime);
  const tipos = (q.config && q.config.tipos) || [];
  if (!tipos.length) return true;
  return tipos.some(function (t) { return GRUPOS_MIME[t] && GRUPOS_MIME[t].test(mime); });
}

function guardarArchivos_(def, visitadas, archivos, carpetaId, rid) {
  const urls = {};
  const permitidas = {};
  visitadas.forEach(function (si) { (def.secciones[si].preguntas || []).forEach(function (q) { if (q.tipo === 'archivo' || q.tipo === 'foto') permitidas[q.id] = q; }); });
  const ids = Object.keys(archivos).filter(function (k) { return permitidas[k] && (archivos[k] || []).length; });
  if (!ids.length) return urls;
  const carpeta = DriveApp.getFolderById(carpetaId);
  ids.forEach(function (qid) {
    const q = permitidas[qid];
    urls[qid] = archivos[qid].map(function (a, n) {
      const nombre = rid.slice(0, 8) + '_' + q.codigo + '_' + (n + 1) + '_' + String(a.nombre || 'archivo').replace(/[^\w.\-áéíóúñÁÉÍÓÚÑ ]/g, '_').slice(0, 80);
      const blob = Utilities.newBlob(Utilities.base64Decode(String(a.datos)), String(a.tipo || 'application/octet-stream'), nombre);
      return carpeta.createFile(blob).getUrl();
    });
  });
  return urls;
}

/** Convierte las respuestas en celdas {clave: valor} usando los textos de la versión publicada. */
function celdasDe_(def, visitadas, resp, urls) {
  const celdas = {};
  visitadas.forEach(function (si) {
    (def.secciones[si].preguntas || []).forEach(function (q) {
      if (q.tipo === 'texto_info') return;
      const v = resp[q.id];
      const texto = function (id) {
        if (id === '__otro') return 'Otro: ' + String(resp[q.id + ':otro'] || '').slice(0, 500);
        const o = (q.opciones || []).find(function (x) { return x.id === id; });
        return o ? o.texto : '';
      };
      switch (q.tipo) {
        case 'opcion_unica': case 'lista': celdas[q.codigo] = v ? texto(v) : ''; break;
        case 'si_no': celdas[q.codigo] = v === 'si' ? 'Sí' : v === 'no' ? 'No' : ''; break;
        case 'casillas': celdas[q.codigo] = Array.isArray(v) ? v.map(texto).join('; ') : ''; break;
        case 'numero': case 'escala_lineal': case 'calificacion': celdas[q.codigo] = v === '' || v == null ? '' : Number(v); break;
        case 'cuadricula_unica': case 'cuadricula_casillas':
          (q.filas || []).forEach(function (f) {
            const x = v && v[f.id];
            const col = function (id) { const o = (q.columnas || []).find(function (c) { return c.id === id; }); return o ? o.texto : ''; };
            celdas[q.codigo + '.' + f.id] = x == null ? '' : Array.isArray(x) ? x.map(col).join('; ') : col(x);
          });
          break;
        case 'archivo': case 'foto': celdas[q.codigo] = (urls[q.id] || []).join('\n'); break;
        default: celdas[q.codigo] = v == null ? '' : String(v).slice(0, 5000);
      }
    });
  });
  Object.keys(celdas).forEach(function (k) { celdas[k] = seguroParaHoja_(celdas[k]); });
  return celdas;
}

/** Evita que un texto se interprete como fórmula en Google Sheets. */
function seguroParaHoja_(v) {
  if (typeof v === 'string' && /^[=+\-@]/.test(v)) return "'" + v;
  return v;
}

/* =========================================================================
 * DEFINICIONES
 * ========================================================================= */

function definicionInicial_(titulo) {
  return {
    titulo: titulo,
    descripcion: '',
    tema: {},
    ajustes: { mostrarProgreso: true, otraRespuesta: true, mensajeFinal: '¡Gracias! Tu respuesta se registró.' },
    secciones: [{
      id: 's1', titulo: '', descripcion: '', imagen: '', siguiente: 'siguiente',
      preguntas: [{ id: 'q1', codigo: 'P1', tipo: 'opcion_unica', titulo: 'Pregunta sin título', ayuda: '', obligatoria: false,
        opciones: [{ id: 'o1', texto: 'Opción 1' }], config: {} }]
    }]
  };
}

const RE_COLOR = /^#[0-9a-fA-F]{6}$/;
const RE_IMAGEN = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const FUENTES = ['Montserrat', 'Poppins', 'Roboto', 'Open Sans', 'Lato', 'Nunito', 'Raleway', 'Source Sans 3', 'Work Sans', 'Oswald', 'Playfair Display', 'Merriweather', 'Lora', 'Bitter', 'Quicksand', 'Caveat'];

function limpiarDefinicion_(def) {
  if (!def || typeof def !== 'object') throw new ErrorApp('Formulario no válido.');
  const tamano = JSON.stringify(def).length;
  if (tamano > APP.maxDefinicionMB * 1024 * 1024) throw new ErrorApp('El formulario pesa demasiado (' + Math.round(tamano / 1048576) + ' MB). Usa imágenes más ligeras.');
  const img = function (v) { return typeof v === 'string' && RE_IMAGEN.test(v) ? v : ''; };
  const color = function (v, def) { return typeof v === 'string' && RE_COLOR.test(v) ? v : def; };
  const opcion = function (lista) { return Array.isArray(lista) ? lista : []; };
  const t = def.tema || {};
  const tema = {
    preset: texto_(t.preset, 40),
    primario: color(t.primario, '#015EA3'), fondo: color(t.fondo, '#ECECEC'), fondo2: color(t.fondo2, '#FFFFFF'),
    tarjeta: color(t.tarjeta, '#FFFFFF'), texto: color(t.texto, '#1E1B31'),
    tipoFondo: ['solido', 'degradado', 'imagen'].indexOf(t.tipoFondo) >= 0 ? t.tipoFondo : 'solido',
    imagenFondo: img(t.imagenFondo), oscurecer: Math.max(0, Math.min(80, Number(t.oscurecer) || 0)),
    fuenteTitulos: FUENTES.indexOf(t.fuenteTitulos) >= 0 ? t.fuenteTitulos : 'Montserrat',
    fuenteTexto: FUENTES.indexOf(t.fuenteTexto) >= 0 ? t.fuenteTexto : 'Montserrat',
    tamano: ['chico', 'normal', 'grande'].indexOf(t.tamano) >= 0 ? t.tamano : 'normal',
    esquinas: ['rectas', 'suaves', 'redondas'].indexOf(t.esquinas) >= 0 ? t.esquinas : 'rectas',
    ancho: ['angosto', 'normal', 'ancho'].indexOf(t.ancho) >= 0 ? t.ancho : 'normal',
    imagenEncabezado: img(t.imagenEncabezado),
    altoEncabezado: ['bajo', 'medio', 'alto'].indexOf(t.altoEncabezado) >= 0 ? t.altoEncabezado : 'medio',
    logo: img(t.logo), posLogo: ['izquierda', 'centro'].indexOf(t.posLogo) >= 0 ? t.posLogo : 'izquierda',
    alineacion: ['izquierda', 'centro'].indexOf(t.alineacion) >= 0 ? t.alineacion : 'izquierda',
    estiloOpciones: ['lista', 'botones'].indexOf(t.estiloOpciones) >= 0 ? t.estiloOpciones : 'lista',
    txtSiguiente: texto_(t.txtSiguiente, 30), txtAnterior: texto_(t.txtAnterior, 30), txtEnviar: texto_(t.txtEnviar, 30),
    imagenFinal: img(t.imagenFinal)
  };
  const a = def.ajustes || {};
  const fecha = function (v) { return v && !isNaN(new Date(v)) ? String(v) : ''; };
  const ajustes = {
    mostrarProgreso: a.mostrarProgreso !== false, otraRespuesta: a.otraRespuesta !== false,
    numerarPreguntas: !!a.numerarPreguntas,
    mensajeFinal: texto_(a.mensajeFinal, 1000), mensajeCerrado: texto_(a.mensajeCerrado, 500),
    apertura: fecha(a.apertura), cierre: fecha(a.cierre),
    limiteRespuestas: Math.max(0, Math.floor(Number(a.limiteRespuestas) || 0))
  };
  const codigos = {};
  const secciones = opcion(def.secciones).slice(0, 100).map(function (s, si) {
    return {
      id: idSeguro_(s.id, 's' + (si + 1)),
      titulo: texto_(s.titulo, 200), descripcion: texto_(s.descripcion, 3000), imagen: img(s.imagen),
      siguiente: idSeguro_(s.siguiente, 'siguiente'),
      preguntas: opcion(s.preguntas).slice(0, 300).map(function (q, qi) {
        if (TIPOS_VALIDOS.indexOf(q.tipo) < 0) throw new ErrorApp('Tipo de pregunta no válido: ' + q.tipo);
        let codigo = String(q.codigo || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 30) || ('P' + (si + 1) + '_' + (qi + 1));
        while (codigos[codigo]) codigo = codigo + '_b';
        codigos[codigo] = true;
        const c = q.config || {};
        return {
          id: idSeguro_(q.id, 'q' + si + '_' + qi), codigo: codigo, tipo: q.tipo,
          titulo: texto_(q.titulo, 1000), ayuda: texto_(q.ayuda, 2000), obligatoria: !!q.obligatoria, imagen: img(q.imagen),
          opciones: opcion(q.opciones).slice(0, 500).map(function (o, oi) { return { id: idSeguro_(o.id, 'o' + (oi + 1)), texto: texto_(o.texto, 500), irA: idSeguro_(o.irA, '') }; }),
          filas: opcion(q.filas).slice(0, 100).map(function (o, oi) { return { id: idSeguro_(o.id, 'f' + (oi + 1)), texto: texto_(o.texto, 300) }; }),
          columnas: opcion(q.columnas).slice(0, 30).map(function (o, oi) { return { id: idSeguro_(o.id, 'c' + (oi + 1)), texto: texto_(o.texto, 200) }; }),
          config: limpiarConfig_(c),
          puntaje: limpiarPuntaje_(q.puntaje, q.tipo)
        };
      })
    };
  });
  if (!secciones.length) throw new ErrorApp('El formulario necesita al menos una sección.');
  return {
    id: def.id, titulo: texto_(def.titulo, 150) || 'Formulario sin título', descripcion: texto_(def.descripcion, 5000),
    tema: tema, ajustes: ajustes, secciones: secciones, puntuacion: limpiarPuntuacion_(def.puntuacion),
    indicadores: limpiarIndicadores_(def.indicadores)
  };
}

/* ---------- Puntuación: la clave se guarda, pero nunca se entrega al formulario público ---------- */
const PUNTUABLES = ['opcion_unica', 'lista', 'casillas', 'si_no', 'escala_lineal', 'calificacion', 'cuadricula_unica'];

function limpiarPuntaje_(p, tipo) {
  if (!p || typeof p !== 'object' || PUNTUABLES.indexOf(tipo) < 0) return undefined;
  const valores = {};
  if (p.valores && typeof p.valores === 'object') {
    Object.keys(p.valores).slice(0, 600).forEach(function (k) {
      const v = p.valores[k];
      if (/^[A-Za-z0-9_-]{1,40}$/.test(k) && v !== '' && v != null && isFinite(Number(v))) valores[k] = Math.round(Number(v) * 10000) / 10000;
    });
  }
  const peso = p.peso === '' || p.peso == null || !isFinite(Number(p.peso)) ? 1 : Math.max(0, Math.min(1000, Number(p.peso)));
  return { incluir: !!p.incluir, valores: valores, peso: peso, dimension: texto_(p.dimension, 60), invertir: !!p.invertir };
}

function limpiarPuntuacion_(p) {
  p = p && typeof p === 'object' ? p : {};
  const rangos = (Array.isArray(p.rangos) ? p.rangos : []).slice(0, 10)
    .filter(function (r) { return r && r.desde !== '' && r.desde != null && isFinite(Number(r.desde)); })
    .map(function (r) {
      return { desde: Number(r.desde), etiqueta: texto_(r.etiqueta, 40),
        color: ['ok', 'warn', 'bad', 'azul', 'gris'].indexOf(r.color) >= 0 ? r.color : 'gris' };
    });
  return { activo: !!p.activo, metodo: ['promedio', 'suma', 'porcentaje'].indexOf(p.metodo) >= 0 ? p.metodo : 'promedio', rangos: rangos };
}

/* ---------- Indicadores por área: igual que la puntuación, solo los ve el panel ---------- */
const INDICADORES = ['indice', 'confianza', 'primera', 'horas', 'percepcion', 'sistema', 'compromiso', 'disposicion', 'conoce', 'apoyo', 'ninguno'];

function limpiarIndicadores_(p) {
  if (!p || typeof p !== 'object') return undefined;
  const idOk = function (k) { return /^[A-Za-z0-9_-]{1,40}$/.test(String(k)); };
  const ids = function (l) { return (Array.isArray(l) ? l : []).map(String).filter(idOk).slice(0, 100); };
  const preguntas = {}, areas = {};
  Object.keys(p.preguntas && typeof p.preguntas === 'object' ? p.preguntas : {}).slice(0, 1000).forEach(function (k) {
    const c = p.preguntas[k];
    if (!idOk(k) || !c || INDICADORES.indexOf(c.tipo) < 0) return;
    const o = { tipo: c.tipo };
    if (c.inv) o.inv = true;
    if (ids(c.opciones).length) o.opciones = ids(c.opciones);
    if (ids(c.filasInv).length) o.filasInv = ids(c.filasInv);
    preguntas[k] = o;
  });
  Object.keys(p.areas && typeof p.areas === 'object' ? p.areas : {}).slice(0, 100).forEach(function (k) {
    const n = texto_(p.areas[k], 80);
    if (idOk(k) && n) areas[k] = n;
  });
  const minimo = Math.floor(Number(p.minimo));
  return {
    activo: !!p.activo, modo: p.modo === 'pregunta' ? 'pregunta' : 'seccion', pregunta: idOk(p.pregunta || '') ? String(p.pregunta) : '',
    otra: /^f[a-f0-9]{11}$/.test(String(p.otra || '')) ? String(p.otra) : '',
    minimo: minimo >= 1 && minimo <= 100 ? minimo : 5, areas: areas, preguntas: preguntas
  };
}

/** Copia del formulario sin valores, pesos, rangos ni indicadores: es lo único que recibe quien responde. */
function sinClave_(def) {
  const d = JSON.parse(JSON.stringify(def));
  delete d.puntuacion; delete d.indicadores;
  (d.secciones || []).forEach(function (s) { (s.preguntas || []).forEach(function (q) { delete q.puntaje; }); });
  return d;
}

function limpiarConfig_(c) {
  const out = {};
  const num = function (v) { return v === '' || v == null || !isFinite(Number(v)) ? '' : Number(v); };
  ['min', 'max', 'maxLargo', 'maxArchivos', 'maxMB', 'decimales'].forEach(function (k) { if (c[k] !== undefined) out[k] = num(c[k]); });
  ['otro', 'aleatorio', 'saltos', 'soloCamara', 'todasFilas'].forEach(function (k) { if (c[k] !== undefined) out[k] = !!c[k]; });
  ['etiquetaMin', 'etiquetaMax', 'marcador'].forEach(function (k) { if (c[k] !== undefined) out[k] = texto_(c[k], 100); });
  if (c.icono) out.icono = ['estrella', 'corazon', 'pulgar', 'cara'].indexOf(c.icono) >= 0 ? c.icono : 'estrella';
  if (Array.isArray(c.tipos)) out.tipos = c.tipos.filter(function (t) { return GRUPOS_MIME[t]; });
  if (c.video) out.video = /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(String(c.video)) ? String(c.video).slice(0, 300) : '';
  return out;
}

function validarParaPublicar_(def) {
  const errores = [];
  let preguntas = 0;
  def.secciones.forEach(function (s, si) {
    s.preguntas.forEach(function (q) {
      if (q.tipo === 'texto_info') return;
      preguntas++;
      if (!q.titulo) errores.push('Hay una pregunta sin título en la sección ' + (si + 1) + '.');
      if (['opcion_unica', 'casillas', 'lista'].indexOf(q.tipo) >= 0 && !q.opciones.length) errores.push('«' + q.titulo + '» no tiene opciones.');
      if (q.tipo.indexOf('cuadricula') === 0 && (!q.filas.length || !q.columnas.length)) errores.push('«' + q.titulo + '» necesita filas y columnas.');
    });
  });
  if (!preguntas) errores.push('Agrega al menos una pregunta.');
  return errores.slice(0, 5);
}

/** Claves de columna en el orden del formulario. */
function columnasDe_(def) {
  const cols = [];
  def.secciones.forEach(function (s) {
    s.preguntas.forEach(function (q) {
      if (q.tipo === 'texto_info') return;
      if (q.tipo.indexOf('cuadricula') === 0) q.filas.forEach(function (f) { cols.push(q.codigo + '.' + f.id); });
      else cols.push(q.codigo);
    });
  });
  return cols;
}

function asegurarColumnas_(sh, claves) {
  const ultima = Math.max(sh.getLastColumn(), 1);
  const actuales = sh.getRange(1, 1, 1, ultima).getValues()[0].map(String).filter(function (x) { return x; });
  const faltan = claves.filter(function (k) { return actuales.indexOf(k) < 0; });
  if (faltan.length) {
    sh.getRange(1, actuales.length + 1, 1, faltan.length).setValues([faltan]).setFontWeight('bold');
  }
  return actuales.concat(faltan);
}

function escribirDiccionario_(sh, def) {
  sh.clear();
  const filas = [['Columna', 'Pregunta', 'Tipo', 'Sección', 'Opciones o detalle']];
  def.secciones.forEach(function (s, si) {
    s.preguntas.forEach(function (q) {
      if (q.tipo === 'texto_info') return;
      const secc = (si + 1) + (s.titulo ? '. ' + s.titulo : '');
      if (q.tipo.indexOf('cuadricula') === 0) {
        q.filas.forEach(function (f) { filas.push([q.codigo + '.' + f.id, q.titulo + ' › ' + f.texto, q.tipo, secc, q.columnas.map(function (c) { return c.texto; }).join(' | ')]); });
      } else {
        filas.push([q.codigo, q.titulo, q.tipo, secc, q.opciones.map(function (o) { return o.texto; }).join(' | ')]);
      }
    });
  });
  sh.getRange(1, 1, filas.length, 5).setValues(filas.map(function (r) { return r.map(seguroParaHoja_); }));
  sh.getRange(1, 1, 1, 5).setFontWeight('bold');
  sh.setFrozenRows(1);
}

function leerDefinicion_(fila) {
  return JSON.parse(DriveApp.getFileById(String(fila.defId)).getBlob().getDataAsString('UTF-8'));
}

function escribirDefinicion_(fila, doc) {
  DriveApp.getFileById(String(fila.defId)).setContent(JSON.stringify(doc));
}

/* =========================================================================
 * UTILIDADES
 * ========================================================================= */

function prop_(k) {
  const v = PropertiesService.getScriptProperties().getProperty(k);
  if (!v) throw new ErrorApp('El sistema no está instalado. Ejecuta «instalar» en Apps Script.');
  return v;
}

function hoja_(nombre) {
  return SpreadsheetApp.openById(prop_('CONFIG_ID')).getSheetByName(nombre);
}

function tabla_(nombre) {
  const sh = hoja_(nombre);
  const valores = sh.getDataRange().getValues();
  const h = valores.shift().map(String);
  return {
    sh: sh, h: h,
    filas: valores.map(function (r, i) { const o = { _fila: i + 2 }; h.forEach(function (k, j) { o[k] = r[j]; }); return o; })
  };
}

function actualizar_(t, obj, cambios) {
  Object.assign(obj, cambios);
  t.sh.getRange(obj._fila, 1, 1, t.h.length).setValues([t.h.map(function (k) { return obj[k] === undefined ? '' : obj[k]; })]);
}

function agregar_(t, obj) {
  t.sh.appendRow(t.h.map(function (k) { return obj[k] === undefined ? '' : obj[k]; }));
}

function indice_(id, silencioso) {
  const t = tabla_('Formularios');
  const fila = t.filas.find(function (f) { return String(f.id) === String(id); });
  if (!fila) { if (silencioso) return null; throw new ErrorApp('Formulario no encontrado.'); }
  return { t: t, fila: fila };
}

function registrar_(usuario, accion, objeto, detalle) {
  try { hoja_('Bitacora').appendRow([new Date(), usuario, accion, objeto, String(detalle || '').slice(0, 300)]); } catch (e) { console.error('bitácora', e); }
}

function hash_(pass, sal) {
  let entrada = sal + '|' + pass;
  let bytes = null;
  for (let i = 0; i < APP.iteracionesHash; i++) {
    bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, entrada, Utilities.Charset.UTF_8);
    entrada = Utilities.base64Encode(bytes) + sal;
  }
  return 'h$' + bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function contrasenaTemporal_() {
  const letras = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  const numeros = '23456789';
  const u = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  let s = '';
  for (let i = 0; i < 8; i++) s += letras[parseInt(u.substr(i * 2, 2), 16) % letras.length];
  for (let i = 0; i < 3; i++) s += numeros[parseInt(u.substr(20 + i * 2, 2), 16) % numeros.length];
  return s;
}

function texto_(v, max) {
  return v == null ? '' : String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, max);
}

function idSeguro_(v, defecto) {
  const s = String(v || '');
  return /^[A-Za-z0-9_-]{1,40}$/.test(s) ? s : defecto;
}

function fechaLegible_(iso) {
  return Utilities.formatDate(new Date(iso), Session.getScriptTimeZone(), "d/MM/yyyy 'a las' HH:mm");
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
