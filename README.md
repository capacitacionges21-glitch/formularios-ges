# Formularios GES

Plataforma interna para crear formularios y encuestas, como Google Forms, con personalización visual completa: colores, tipografía, imagen de encabezado, logo, fondo con imagen o degradado, e imágenes por sección y por pregunta.

- **Sitio (GitHub Pages):** el panel de administración (`index.html`) y la página que ve quien responde (`f.html?id=…`).
- **Servidor (Google Apps Script):** guarda las definiciones en Drive, las respuestas en una hoja de Google por formulario y los archivos subidos en Drive.
- **Quien responde no necesita cuenta de Google**, ni siquiera para subir archivos o fotos.

> Etapa 1 de la propuesta: constructor tipo Google Forms con 18 tipos de pregunta, secciones con saltos, enlace, QR, resultados y Excel. Las ponderaciones y equivalencias quedan para la etapa 2.

---

## Contenido

| Ruta | Qué es |
|---|---|
| `index.html` | Panel de administración: formularios, diseño, compartir, resultados, usuarios y bitácora |
| `f.html` | Página pública para responder (`f.html?id=<id>`) |
| `assets/js/config.js` | **Único archivo que se edita al instalar**: URL del servidor y nombre de la marca |
| `assets/js/motor.js` | Dibuja el formulario, aplica el tema y valida respuestas (lo usan la página pública y la vista previa) |
| `assets/js/admin.js` | Lógica del panel |
| `assets/js/api.js` | Conexión con Apps Script y **modo demostración** |
| `assets/js/plantillas.js` | Plantillas de inicio: encuesta de servicio, encuesta de salida y autoevaluación |
| `assets/js/layout.js` | Lee y genera el layout en Excel para cargar formularios |
| `assets/css/` | Estilos del panel (Design System Corporativo GES) y del formulario (personalizable) |
| `apps-script/Codigo.gs` | **Servidor completo**: se pega tal cual en el proyecto de Apps Script |
| `apps-script/appsscript.json` | Manifiesto opcional (zona horaria y permisos de la aplicación web) |

---

## Instalación (una sola vez, unos 15 minutos)

### 1. Pegar el servidor en Apps Script

1. Abre el proyecto **Formularios GES** en [script.google.com](https://script.google.com) con la cuenta que va a ser dueña de los datos. Todas las respuestas y los archivos se guardan en el Drive de esa cuenta.
2. Abre `Código.gs`, borra lo que tenga (`function myFunction() {}`) y pega **todo** el contenido de [`apps-script/Codigo.gs`](apps-script/Codigo.gs). Guarda con Ctrl + S.
3. Ve a **Configuración del proyecto** (ícono de engrane):
   - **Zona horaria:** `(GMT-06:00) Hora central - Ciudad de México`.
   - Opcional: marca «Mostrar el archivo de manifiesto "appsscript.json"» y pega el contenido de [`apps-script/appsscript.json`](apps-script/appsscript.json).

### 2. Ejecutar la instalación

1. Vuelve al editor. En la barra superior elige la función **`instalar`** y pulsa **Ejecutar**.
2. Google pedirá permisos para Drive y Hojas de cálculo. Como el script es tuyo y no está publicado, aparece «Google no ha verificado esta app»: elige **Configuración avanzada → Ir a Formularios GES (no seguro) → Permitir**.
3. Al terminar, abre el **Registro de ejecución**. Ahí verás:
   - la carpeta creada en Drive (`Formularios GES`);
   - el usuario **`admin`** y su **contraseña temporal**. Cópiala: el sistema pedirá cambiarla en el primer acceso.

`instalar` crea:

```
Formularios GES/                     (carpeta en tu Drive)
├── Formularios GES · Configuración  (hoja: Formularios, Usuarios, Bitacora)
├── Definiciones/                    (un .json por formulario, con sus imágenes)
├── Respuestas/                      (una hoja de Google por formulario)
├── Archivos subidos/                (una subcarpeta por formulario)
└── Respaldos/                       (copia diaria de la configuración, se guardan 14)
```

### 3. Publicar el servidor como aplicación web

1. **Implementar → Nueva implementación**. En «Seleccionar tipo» (engrane) elige **Aplicación web**.
2. Descripción: `v1.0`.
3. **Ejecutar como: Yo**.
4. **Quién tiene acceso: Cualquier usuario**. Es necesario para que respondan personas sin cuenta de Google.
5. Pulsa **Implementar** y copia la **URL de la aplicación web**, la que termina en `/exec`.

### 4. Conectar el sitio con el servidor

En GitHub abre [`assets/js/config.js`](assets/js/config.js), pulsa el lápiz para editar y pega la URL:

```js
window.FG_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfy…/exec',
  MARCA: 'Formularios GES',
  VERSION: '1.0.0'
};
```

Guarda con **Commit changes**. `MARCA` es el nombre que aparece en el panel y al pie de cada formulario; cámbialo aquí si el proyecto adopta otro nombre.

### 5. Activar GitHub Pages

En el repositorio: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**. En uno o dos minutos el sitio queda en:

```
https://capacitacionges21-glitch.github.io/formularios-ges/
```

Entra con `admin` y la contraseña temporal, cámbiala y crea los usuarios del equipo en **Usuarios**.

---

## Actualizar el servidor sin cambiar la URL

Si en el futuro se modifica `Codigo.gs`:

1. Pega la versión nueva en `Código.gs` y guarda.
2. **Implementar → Administrar implementaciones →** lápiz en la implementación activa **→ Versión: Nueva versión → Implementar**.

**No uses «Nueva implementación»**, porque genera otra URL y habría que cambiar `config.js`. Los enlaces y QR ya repartidos no dependen de esa URL, pero el sitio sí.

## Si se pierde la contraseña de `admin`

En el editor de Apps Script ejecuta la función **`restablecerAdmin`** y lee la nueva contraseña temporal en el Registro de ejecución.

## Modo demostración

Si `API_URL` está vacía, todo funciona en el navegador sin servidor: cualquier usuario y contraseña entran y los datos se guardan solo en ese navegador. Sirve para probar el diseño y entrenar al equipo. Las respuestas **no** se comparten con nadie.

---

## Lo que incluye la etapa 1

**Tipos de pregunta (18):** respuesta corta, párrafo, número, correo, teléfono, fecha, hora, opción única (con «Otro»), casillas (con mínimo y máximo), lista desplegable, sí/no, escala lineal (0–10 o 1–10 con etiquetas), calificación con estrellas, corazones, pulgares o caritas, cuadrícula de opción única, cuadrícula de casillas, subir archivo (tipos y tamaño configurables), foto con cámara o galería, y bloque de texto, imagen o video de YouTube.

**Constructor:** secciones, saltos según respuesta («ir a la sección…» o «enviar»), orden aleatorio, preguntas obligatorias, duplicar, mover, pegar opciones desde Excel, código de columna editable, vista previa y plantillas.

**Agregar entre preguntas:** debajo de la pregunta abierta aparecen «+ Agregar pregunta…», «+ Texto, imagen o video» y «+ Sección»; entre las demás, «+ Agregar aquí» despliega los mismos botones. «+ Sección» a media sección la divide: las preguntas de abajo pasan a la nueva, que conserva el destino de la original. La barra del final siempre agrega al final de la sección.

**Copiar y mover secciones:** las flechas de la tarjeta de sección mueven su inicio una pregunta hacia arriba o hacia abajo. «Mover…» la coloca antes o después de cualquier pregunta, o mueve la sección completa con sus preguntas. El ícono de copiar duplica la sección con sus preguntas, que reciben códigos de columna nuevos. El panel avisa si un salto queda apuntando hacia atrás o si nadie llegaría a una sección. La primera sección siempre empieza al inicio.

**Carga por layout:** *Nuevo formulario › Cargar layout (Excel)* crea un formulario completo desde un archivo `.xlsx` o `.csv`. El layout tiene una hoja *Formulario* (título, descripción, mensaje final, tema y ajustes) y una hoja *Preguntas* con una fila por pregunta: `Tipo`, `Código`, `Pregunta`, `Ayuda`, `Obligatoria`, `Opciones`, `Filas`, `Columnas`, `Mínimo`, `Máximo`, `Etiqueta inicial`, `Etiqueta final`, `Incluir Otro`, `Orden aleatorio` y `Detalle`. Una fila con Tipo `Sección` empieza una sección nueva. Las opciones van una por renglón dentro de la celda o separadas con `|`. Antes de crear el formulario el panel muestra el resumen y los errores con su número de fila; el formulario se crea como borrador. El layout en blanco con un ejemplo se descarga desde el mismo modal, y cualquier formulario se puede descargar como layout desde la pestaña *Preguntas* para copiarlo o editarlo en Excel. Las imágenes, los saltos y el logo no viajan en el layout: se agregan en el editor.

**Personalización:** 8 temas listos, colores libres con aviso de contraste, 16 tipografías de Google Fonts para títulos y texto, imagen de encabezado con 3 alturas, logo a la izquierda o centrado, fondo sólido, en degradado o con imagen oscurecible, esquinas rectas, suaves o redondas, 3 anchos, opciones como lista o como botones, textos de botones propios, imagen de agradecimiento, e imágenes por sección y por pregunta. La vista previa muestra la versión para computadora y para celular.

**Compartir:** enlace, QR descargable en PNG (600, 1200 o 2400 px), WhatsApp, correo y código para insertar en una intranet. Estados: publicado, cerrado y archivado. Fechas de apertura y cierre y límite de respuestas.

**Resultados:** resumen por pregunta (barras con conteo y porcentaje, promedio, mediana, mínimo y máximo de escalas, mapa de calor de cuadrículas), tabla con búsqueda, descarga en Excel (hojas *Respuestas* y *Diccionario*) y acceso directo a la hoja de Google.

**Puntuación (ponderaciones, desde 1.0.5 con servidor 1.1.0):** en *Ajustes › Puntuación* se activa el cálculo y se eligen el método y los niveles de interpretación.
- **Métodos:** promedio ponderado, suma ponderada o porcentaje del máximo.
- **Niveles:** por ejemplo, Verde desde 4.2, Amarillo desde 3.5 y Rojo debajo.
- **Por pregunta** (*Cuenta para el puntaje*): un valor por opción o, en cuadrículas, por columna. Las escalas y calificaciones valen el número elegido. Cada pregunta lleva además peso, dimensión e *Invertir*.
- **Opciones sin valor:** una opción vacía, como «No aplica», no suma ni baja el promedio.
- **Qué muestra Respuestas:** el índice general con su nivel, las personas por nivel, el promedio por dimensión, el puntaje promedio por pregunta y por fila de cuadrícula, y el puntaje y nivel de cada respuesta.
- **Excel:** agrega columnas de puntaje y una hoja *Puntuación* con el resumen y la clave usada.
- **En el layout:** columnas `Valores` (`1 | 2 | 3 | 4 | 5 | -`), `Peso`, `Dimensión` e `Invertir`, y en la hoja *Formulario* los campos `Puntuación`, `Método de puntuación` y `Niveles de puntuación` (`4.2 = Verde | 3.5 = Amarillo | 0 = Rojo`).

**Respuesta correcta (exámenes):** en opción única, lista y casillas, cada opción tiene un botón ✓; en Sí/No hay botones «Sí» y «No».
- Marcar la correcta da 1 a esa opción y 0 a las demás. Si la puntuación estaba apagada, la activa como porcentaje de aciertos.
- «Otro», «No lo sé» o cualquier opción sin ✓ cuentan como error.
- En casillas, es acierto solo si se marcan exactamente las correctas, como en Google Forms.
- En Respuestas se ve el % de aciertos por pregunta y la opción correcta en verde. En *Ajustes › Puntuación* hay un nivel listo «Aprobado desde 80 %».
- Quien responde no ve si acertó.

La clave nunca se envía a quien responde: el servidor la quita de la versión pública. La hoja de Google guarda solo las respuestas, y el puntaje se calcula en el panel con la clave vigente. Por eso un cambio de valores se aplica también a las respuestas ya recibidas, sin publicar de nuevo.

Si el servidor instalado es anterior a la 1.1.0, descarta los valores al guardar y el panel lo advierte. Para corregirlo, actualiza el servidor (sección «Actualizar el servidor sin cambiar la URL»).

**Indicadores por área (desde 1.1.0, con servidor 1.2.0):** en *Ajustes › Indicadores por área* se activa un tablero que compara áreas; aparece en *Respuestas*.
- Cada pregunta se asigna a un indicador. Al activarlo, el panel propone la asignación por tipo, texto y código; hay que revisarla.
- El área sale de la sección (cada sección evalúa un área) o de una pregunta donde la persona la elige.
- **Índice de servicio:** promedio de los reactivos entre 5 (5 = 100 %). Cada persona pesa igual y «No aplica» no cuenta.
- **Confianza:** % de 9 y 10 menos % de 0 a 6. **A la primera:** % de la opción elegida. **Horas en riesgo:** suma.
- **Cruce con otra encuesta:** une ambas por el nombre del área, sin distinguir mayúsculas ni acentos. **Brecha** = cómo se califica el área − cómo la califican; más de 1 punto es punto ciego. **Matriz de causa raíz** = Sistema y Compromiso con corte en 3.5.
- **Mínimo de respuestas (5):** oculta áreas solo en el tablero y en la hoja *Indicadores* del Excel, no en el Resumen ni en los datos.
- Se calcula en el panel, también con respuestas ya recibidas, y no se envía a quien responde.

**Seguridad:** contraseñas con sal y hash SHA-256 iterado, nunca en texto; bloqueo de 15 minutos tras 5 intentos fallidos; sesiones de 6 horas; roles Administrador, Editor y Consulta; bitácora de acciones; validación de todas las respuestas en el servidor (tipos, opciones, rangos, tamaño y extensión de archivos); textos que empiezan con `=`, `+`, `-` o `@` se guardan como texto para evitar fórmulas inyectadas; campo trampa contra robots; protección contra envíos duplicados.

---

## Límites y riesgos conocidos

| Tema | Detalle | Qué hacer |
|---|---|---|
| Concurrencia | Apps Script admite unas 30 ejecuciones simultáneas por usuario. Si cientos de personas envían en el mismo minuto, algunas verán «Hay muchas respuestas en este momento» y el formulario reintenta solo hasta 3 veces. | Para aplicaciones masivas, escalona el envío del enlace por área o turno. |
| Cuenta de Google Workspace | Si la cuenta dueña pertenece a un dominio de Workspace, el administrador del dominio puede impedir el acceso «Cualquier usuario». Entonces solo responderían cuentas del dominio. | Verifica la opción en el paso 3 de la instalación. Si no aparece, pide habilitarla o usa otra cuenta. |
| Espacio en Drive | Las fotos y archivos ocupan el Drive de la cuenta dueña (15 GB en una cuenta gratuita, compartidos con Gmail). | Limita el número y el tamaño de archivos por pregunta y archiva formularios terminados. |
| Imágenes de diseño | Se guardan dentro de la definición del formulario. Muchas imágenes grandes hacen más lento el guardado y la carga. | El panel comprime automáticamente; usa pocas imágenes por formulario. |
| Datos personales | La LFPDPPP exige aviso de privacidad, y consentimiento expreso para datos sensibles (salud, por ejemplo). | Incluye el aviso en la descripción del formulario y evita pedir datos sensibles si no son necesarios. |
| URL pública | El repositorio y `config.js` son públicos; la URL del servidor también, por diseño. No contienen contraseñas. Todo lo administrativo exige sesión. | No guardes contraseñas ni llaves en el repositorio. |
| Puntuación retroactiva | Cambiar valores, pesos o niveles recalcula todos los puntajes, también los de respuestas anteriores. Si una opción cambia de texto después de recibir respuestas, esas respuestas viejas ya no encuentran su valor. | Fija la clave antes de abrir la encuesta. Si debes cambiarla a mitad del periodo, descarga antes el Excel como respaldo. |
| Renombrar el repositorio | Cambia la dirección del sitio y rompe los enlaces y QR ya repartidos. | Define el nombre definitivo antes de difundir el primer formulario. |

---

TU ENERGÍA NOS MUEVE · V1.0 · DICIEMBRE 2026 · CREADO 16-DIC-2026 · ROL NO ESPECIFICADO
