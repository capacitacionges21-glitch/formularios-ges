/* Formularios GES · configuración del sitio
 *
 * API_URL: pega aquí la URL de la aplicación web de Apps Script (termina en /exec).
 *          Si se deja vacía, el sitio funciona en MODO DEMOSTRACIÓN: todo se guarda
 *          solo en este navegador y nadie más puede ver las respuestas.
 *
 * MARCA:   nombre que se muestra en el panel y al pie de cada formulario.
 *
 * VERSION: al publicar cambios, súbela aquí y en los «?v=» de index.html y f.html
 *          para que los navegadores descarguen los archivos nuevos.
 *
 * Este archivo es público (GitHub Pages). No pongas aquí contraseñas ni llaves.
 */
window.FG_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbzR1M0aJGlZFp0w0hDAoWTsT6f5xfYqRtdVD5ctD1tHtwEVlq4VKUkxB_XBGVMoxGZsOQ/exec',
  MARCA: 'Formularios GES',
  VERSION: '1.0.6'
};
