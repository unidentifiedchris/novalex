# NovaStack · Piloto para la defensa

## Abrir sin servidor

Descarga NovaStack.html y ábrelo en Chrome en una ventana normal. Usa siempre la misma ruta y el mismo perfil. El almacenamiento local de archivos depende del navegador. Solo para datos públicos de prueba. No incluye autenticación, sincronización entre equipos ni API de Trello. Los perfiles son simulados. La consulta de Harvey y la creación de la tarjeta se realizan en las herramientas reales por separado.

## Prueba PE-01 · SRSNovaStack.pdf, p. 43

1. Investigador → Preparar caso de la defensa. Confirma la pregunta y agrega dos fuentes públicas con sus enlaces HTTPS. No se incluyen respuestas ni fuentes inventadas.
2. Investigación → Copiar consulta. En Harvey selecciona los originales, ejecuta la consulta y copia la respuesta. Registra una conclusión preliminar, su fuente, el pasaje y el localizador. El piloto vincula un pasaje a cada hallazgo.
3. Cambia de perfil a Coordinador. En Revisión solicita la revisión. En modo manual crea la tarjeta en Trello con el código OBS visible, responsable y vencimiento. Vincula su URL. Si aparece pendiente de confirmación, busca primero la tarjeta por código para evitar duplicados.
4. Revisor → Abrir original → Solicitar cambios. Escribe el motivo. Investigador → Crear versión 2 → Editar hallazgo. Guarda la corrección. Repite la solicitud con otra tarjeta como coordinador.
5. Revisor → Confirmar cotejo en cada pasaje → Aceptar versión. Responsable → Autorizar emisión. Informe e historial → Imprimir / Guardar PDF. Revisa las dos versiones y el tiempo transcurrido en segundos.

## Servidor local con SQLite y Trello opcional

Desde la carpeta novastack con Node 24 o superior ejecuta npm start y abre http://127.0.0.1:4317. No requiere instalar paquetes para el modo local. La base novastack.sqlite es independiente del HTML. Ejecuta npm run build después de editar web o src para regenerar el HTML y npm test para verificarlo.

Para permitir creación y actualización bajo demanda de tarjetas, configura en .env TRELLO_KEY, TRELLO_TOKEN, TRELLO_LIST, TRELLO_BOARD y TRELLO_MEMBER, una variable por línea. Usa exclusivamente un tablero privado de demostración. Los cinco valores deben estar presentes. El enlace a localhost solo funciona en el mismo equipo. El estado de Trello nunca autoriza un informe.

## Cloudflare Pages · piloto desplegado

Con Node 24 o superior, ejecuta `npm run build` y luego `node pages.mjs`. Publica el contenido de `pages/` con `_worker.js` en la raíz. El despliegue es manual. El Worker usa el esquema de `db/0001.sql` y el enlace D1 `DB`.

Configura `PILOT_PASSWORD` como secreto para habilitar el piloto compartido en `/pilot` con el usuario `nova`. Los perfiles son simulados y cualquier participante con la contraseña puede cambiarlos. Usa solo datos públicos de prueba. La ruta `/demo` conserva datos en el navegador. Verifica la conexión en `/health`.

Para Trello, guarda `TRELLO_KEY` y `TRELLO_TOKEN` como secretos y configura `TRELLO_LIST`, `TRELLO_BOARD` y `TRELLO_MEMBER` con los identificadores del tablero privado de prueba. Vuelve a desplegar tras cambiar la configuración. El coordinador solicita la revisión para crear la tarjeta y usa «Actualizar estado» para consultar la lista. La consulta a Harvey se realiza manualmente.

## Worker independiente con Cloudflare Access · pendiente de validación

Instala las dependencias con npm install. Copia wrangler.example.jsonc a wrangler.jsonc, registra el dominio protegido por Access y configura la base D1, emisor, audiencia, colegio y correo del revisor. Usa el directorio db para migraciones. Comprueba primero npx wrangler d1 migrations apply novastack --local. Configura MEMBERS como secreto JSON que asocie cada correo autorizado a un rol author, coordinator, reviewer o approver. El correo del revisor debe coincidir con REVIEWER. Configura los cinco valores de Trello como secretos. Verifica identidad, asignación y denegación de acceso en el entorno de prueba antes de publicar. No se ha desplegado.

## Arquitectura realmente implementada

HTML autónomo → almacenamiento del navegador. Servidor local Node → SQLite. Worker propuesto → D1 y Access. Interfaz JavaScript y CSS sin Vite. El mismo manejador TypeScript procesa GET /api y POST /api con action y revisión esperada. La tabla activa dossiers contiene id, college, revision y body JSON con fuentes, versiones, hallazgos, encargos y eventos. La actualización condicional evita sobrescribir cambios concurrentes en SQL. El esquema relacional en migrations, su prueba inicial y NovaStack-Implementation.md se conservan como antecedentes. No aplicar ese esquema al piloto.

Para la lámina muestra únicamente la modalidad grabada. El PDF ordinario se imprime desde el navegador. La protección de emisión es del flujo de aplicación y no equivale a una firma digital. Este piloto admite un colegio configurado, un revisor por versión y una única tarjeta por revisión. No incluye archivo PDF/A, auditoría inmutable ni aislamiento de producción. Las pruebas usan SQLite en memoria, un entorno JavaScript con almacenamiento simulado y respuestas simuladas de Trello.
