# Preparación del piloto de NovaLex

## Demostración y servidor local

El archivo NovaLex.html funciona por sí solo. Para probar el servidor local con Node 24 o superior ejecuta `npm start` y abre http://127.0.0.1:4317. Se mantiene el archivo novastack.sqlite para conservar los estudios previos. Esta modalidad y la demostración del navegador son independientes y usan perfiles simulados.

Para generar una nueva edición, ejecuta `npm ci`, `npm run build` y `npm test`. La compilación prepara el archivo autónomo y la carpeta pages. La base activa usa db/0001.sql. El esquema de migrations se conserva únicamente como referencia histórica.

## Acceso compartido en Cloudflare Pages

Antes de publicar la carpeta pages, prepara el enlace D1 `DB` con el esquema activo. Conserva la contraseña general en el secreto `PILOT_PASSWORD`. El usuario común es `nova`. Añade el secreto `PILOT_USERS` con una lista de cuentas. Cada persona necesita un identificador único, un nombre único, y un perfil. La contraseña común permite elegir cualquiera de los perfiles y autorizar informes como Responsable. Sustituye todos los valores de muestra antes de usar el piloto.

```json
[
  {"id":"inv","name":"Nombre investigador","role":"author"},
  {"id":"coord","name":"Nombre coordinador","role":"coordinator"},
  {"id":"rev","name":"Nombre revisor","role":"reviewer"},
  {"id":"resp","name":"Nombre responsable","role":"approver"}
]
```

En `REVIEWER` escribe exactamente el nombre del revisor asignado. Conserva los nombres de quienes tengan revisiones en curso. Los estudios anteriores que aún estén en revisión con el perfil genérico «Revisor» se asignan al revisor configurado. Comprueba el acceso en /pilot y el estado de la base en /health. La ruta /demo utiliza el almacenamiento del navegador.

La modalidad independiente con Cloudflare Access sigue un proceso distinto. Usa wrangler.example.jsonc como guía y configura el emisor, audiencia, colegio, enlace D1 y revisor. El secreto `MEMBERS` asocia cada correo autorizado a su perfil. El correo de revisión debe coincidir con `REVIEWER`. Verifica esta modalidad por separado antes de publicarla.

## Seguimiento en Trello

Para conectar un tablero privado de prueba, configura `TRELLO_KEY`, `TRELLO_TOKEN`, `TRELLO_LIST`, `TRELLO_BOARD` y `TRELLO_MEMBER`. En el servidor local corresponden al archivo .env. En el piloto compartido usa los secretos del entorno. Confirma que la lista pertenezca al tablero y que el miembro corresponda al revisor.

El perfil definido en `REVIEWER` usa `TRELLO_MEMBER`. Cada revisor adicional en `PILOT_USERS` requiere su propio `trelloId`, correspondiente al identificador de su cuenta en el tablero privado. Mantén nombres e identificadores únicos. Dar de alta un perfil en el piloto no invita a la persona al tablero.

La lista inicial se identifica mediante `TRELLO_LIST`. Mantén las listas **Doing** y **Done** en el tablero. El piloto publicado recibe avisos de Trello y comprueba la tarjeta original antes de aplicar cambios. Tras una rotación del token o un cambio de tablero, vuelve a registrar el aviso desde la dirección principal del piloto con el perfil de coordinación y la acción `connect`. El funcionamiento sin conexión es manual.

La tarjeta incluye el código, la versión, el vencimiento en Caracas, la cantidad de hallazgos y las tareas de revisión. El enlace del servidor local solo funciona en el mismo equipo. Si Trello no confirma la creación, usa **Reintentar sincronización**. Si se detectan varias coincidencias, revisa el código en el tablero y vincula la tarjeta correcta. El botón **Actualizar estado** consulta la lista en la que se encuentra la tarjeta.

Usa únicamente datos públicos de prueba. La demostración no sustituye la gestión institucional de identidades ni la firma digital.
