# RF-USR-001: Autenticación (login, JWT, hash de contraseña)

| Campo | Valor |
|-------|-------|
| **Módulo** | Usuarios y Roles |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py`: `connect` (~340-390), `generate_jwt` (~49-55), `verificar_jwt` (~58-64), `sha256_hash_string` (~44-47), validación de token en el *dispatch* (~296-312); `libs/parametros.py:34` (`SECRET_KEY` desde `env/secret.json`); `models.py:179-190` (siembra de usuarios). Clientes: SYS `libs/client.py:17-20,79`, KIT `client.py:21-24,155`, APP `lib/utils/utils.dart`, bot `system/bot/wp.js:16-31` — hashean la contraseña (SHA-256) antes de enviarla y persisten el `token` recibido para acompañar cada operación. |
| **Prioridad** | Alta |
| **Depende de** | RF-USR-002 (roles), RF-USR-003 (gestión de sesión), RF-CFG-001 (parámetros de conexión) |

## 1. Propósito
Permitir que una persona del personal (cajero, administrador, atención, repartidor, bot) inicie
sesión con usuario y contraseña y obtenga una credencial firmada (token) que habilita y trazabiliza
todas sus operaciones posteriores. Es la puerta de entrada de todas las terminales de rafi
(back-office, display de preparación, app móvil) y la base de la trazabilidad de autor de cada pedido.

## 2. Actores
- **Personal del sistema** (cualquier rol): se autentica para operar. Actor principal.
- **Servicio / Bot de mensajería** (`BOT`): cuenta de servicio que también se autentica para emitir
  operaciones en nombre del sistema.
- **Sistema (servidor)**: valida credenciales, emite el token firmado y lo verifica en cada operación.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, sección 2: RN-ROL-1..4.)

## 3. Historias de usuario
- **Como** integrante del personal **quiero** iniciar sesión con mi usuario y contraseña **para**
  acceder a las funciones que mi rol permite.
- **Como** administrador **quiero** que las contraseñas nunca viajen ni se guarden en texto plano
  **para** proteger las cuentas del personal.
- **Como** sistema **quiero** acompañar cada operación con una credencial verificable y con autor
  **para** habilitar permisos y dejar trazabilidad de quién hizo qué.

## 4. Comportamiento funcional
Flujo principal (inicio de sesión):

1. La persona ingresa **usuario** y **contraseña** en cualquiera de las terminales.
2. **El cliente calcula el hash** de la contraseña (SHA-256, RN-1) y envía al servidor la acción de
   conexión con `{usuario, hash}`. La contraseña en claro **nunca** sale del dispositivo.
3. El servidor busca un usuario que coincida **a la vez** en **nombre de usuario** y **hash de
   contraseña** en una **única consulta** (RN-2, RN-3).
   - Si **no hay coincidencia** (usuario inexistente o hash distinto), responde con acceso denegado
     y termina, sin emitir token y sin distinguir el motivo (RN-8).
4. Si hay coincidencia, el servidor verifica además que el **rol** del usuario pertenezca al
   conjunto de roles habilitados para conectarse (RN-11). Si pertenece, **emite un token JWT**
   firmado (RN-4) con el identificador del usuario y una expiración de **1 hora** (RN-5, RN-SES-1),
   persiste `token`, `last_activity` y `host`, y deriva el nivel de permisos del rol (RF-USR-002).
5. El servidor responde con acceso concedido y la metadata de sesión: identificador del usuario,
   nombre de usuario, **nivel de permisos** (derivado del rol) y **token** (RN-6).
6. El cliente **persiste el token** y, a partir de ese momento, acompaña **cada** operación con
   `{user, token}` (RN-7, RN-SES-4).

Flujo de verificación (en cada operación autenticada):

7. Al recibir una operación con token, el servidor **decodifica y valida** la firma y la expiración
   del token y resuelve el usuario a partir del identificador embebido (RN-9).
   - Token **válido** ⇒ la operación procede con el usuario resuelto (sus permisos los gobierna
     RF-USR-002).
   - Token **expirado** o **inválido** ⇒ se rechaza la sesión; la renovación transparente y el
     control de inactividad se especifican en RF-USR-003 (RN-SES-2, RN-SES-3).

## 5. Reglas de negocio
- **RN-1:** La contraseña se transmite y se almacena **siempre como hash SHA-256**; nunca en texto
  plano. El **hasheo lo realiza el cliente** antes de enviar (el servidor recibe y compara hashes).
  Es la regla transversal RN-ROL-1.
- **RN-2:** El usuario se identifica por su **nombre de usuario**; la credencial se valida buscando
  la fila que coincide simultáneamente en usuario y hash.
- **RN-3:** La autenticación es exitosa si y sólo si existe un usuario cuyo **nombre de usuario** y
  **hash almacenado** coinciden **ambos** con lo recibido (igualdad exacta en una sola consulta).
- **RN-4:** Al autenticar con éxito, el servidor emite un **JWT firmado** (en el origen: algoritmo
  **HS256** con una clave secreta del servidor, PyJWT) cuyo *payload* contiene el **identificador del
  usuario** y la marca de expiración.
- **RN-5:** El token expira **1 hora** después de su emisión (RN-SES-1).
- **RN-6:** La respuesta de login incluye: acceso concedido, nombre de usuario, **nivel de permisos**
  derivado del rol y **token**. El rol/permisos determinan las operaciones posteriores (RF-USR-002,
  RN-ROL-1..4).
- **RN-7:** Tras el login, **toda** operación va acompañada de `{user, token}` (RN-SES-4).
- **RN-8:** Ante usuario inexistente **o** contraseña incorrecta, el servidor responde con **acceso
  denegado** sin distinguir el motivo, **no** emite token ni revela datos del usuario.
- **RN-9:** La validación de una operación autenticada **decodifica el token**, verifica firma y
  expiración, y resuelve el usuario por el identificador del *payload*; firma inválida o token
  expirado ⇒ rechazo.
- **RN-10:** No se deben replicar credenciales por defecto del sistema de origen (RN-ROL-2); rafi
  debe forzar contraseñas propias en el alta.
- **RN-11:** El login sólo concede acceso si el **rol** del usuario está habilitado para conectarse.
  En el origen el conjunto habilitado está cableado (ADMIN, CALLE, AT_CLIENTE, BOT) y el nivel de
  permisos se deriva de él (`TOTAL` para ADMIN, `AT_CLIENTE` para atención, `LIMITADO` para el resto).
  En rafi este conjunto y sus permisos deben ser **configurables** (RN-ROL-4), no cableados.

## 6. Datos y entidades
Lee la entidad **Usuario** (`Usuarios`): `id`, `nombre`/`usuario` (login), `contrasena` (hash
SHA-256), `rol`, y opcionalmente `telefono`, `token`, `last_activity`/`host` para control de sesión.
Ver `referencia/modelo-de-dominio.md`.

- **Entrada del login:** `usuario` (texto, obligatorio) + `contraseña` ya hasheada (obligatoria).
- **Salida del login:** `id`, `usuario`, `rol`, `token` (JWT).
- **Persistencia:** esta funcionalidad **lee** credenciales; no crea ni modifica usuarios (eso es
  RF-USR-002 / ABM de usuarios). El registro de `token`/`last_activity` para refresh e inactividad
  se detalla en RF-USR-003.

El *payload* del JWT contiene el identificador del usuario y la marca de expiración; no contiene la
contraseña ni datos sensibles.

## 7. Estados y transiciones
No cambia el estado de un pedido ni de la máquina de estados transversal. Gobierna una **transición
de sesión**: `sin sesión` → (login válido) → `con sesión` (token vigente, 1 h). El paso
`con sesión` → `sin sesión` (expiración, inactividad, refresh) se especifica en RF-USR-003
(RN-SES-2, RN-SES-3).

## 8. Casos borde y manejo de errores
- **Usuario inexistente o contraseña incorrecta:** misma respuesta de acceso denegado, sin token
  (RN-8); el origen no diferencia ambos casos (consulta única usuario+hash).
- **Credenciales válidas pero rol no habilitado para conectarse:** acceso denegado sin token (RN-11).
  En el origen, un usuario con rol fuera del conjunto cableado (p. ej. `DELIVERY`) **no** puede
  iniciar sesión por esta vía, aunque su contraseña sea correcta.
- **Token expirado en una operación:** se rechaza; el refresh transparente lo cubre RF-USR-003
  (RN-SES-2). rafi no debe asumir token perpetuo.
- **Token con firma inválida o manipulado:** se rechaza (RN-9).
- **Operación sin token / sin usuario:** se rechaza por faltar credencial (RN-7).
- **Hash enviado en mayúsculas/minúsculas distintas o con formato distinto al almacenado:** la
  comparación es de igualdad exacta (RN-3); cliente y servidor deben coincidir en la codificación del
  hash (deuda de consistencia, ver sección 11).
- **Concurrencia / múltiples sesiones del mismo usuario:** el origen no controla sesión única ni
  multi-dispositivo; cualquier login válido emite un token nuevo independiente.
- **Desconexión durante el login:** si no llega la respuesta OK con token, el cliente queda sin
  sesión y debe reintentar (no hay estado intermedio persistido).

## 9. Criterios de aceptación
- [ ] DADO un usuario existente con contraseña correcta, CUANDO el cliente envía `{usuario, hash}`,
      ENTONCES el servidor responde OK con `id`, `usuario`, `rol` y un **token JWT** válido por 1 h.
- [ ] DADO un usuario inexistente o una contraseña incorrecta, CUANDO se intenta el login, ENTONCES
      la respuesta es de acceso denegado (idéntica en ambos casos) y **no** se emite token.
- [ ] DADO un login exitoso, ENTONCES la contraseña **nunca** viaja ni se almacena en texto plano
      (sólo el hash SHA-256).
- [ ] DADO un token recién emitido, CUANDO se usa en una operación dentro de la hora, ENTONCES la
      operación se acepta y resuelve al usuario correcto.
- [ ] DADO un token vencido o con firma inválida, CUANDO se usa en una operación, ENTONCES se rechaza.
- [ ] DADO un login exitoso, ENTONCES la respuesta incluye el **nivel de permisos** derivado del rol,
      que habilita las operaciones correspondientes (RF-USR-002).
- [ ] DADO un usuario con credenciales correctas pero rol no habilitado para conectarse, CUANDO
      intenta el login, ENTONCES se le deniega el acceso y **no** se emite token (RN-11).
- [ ] DADO cualquier operación autenticada, ENTONCES viaja acompañada de `{user, token}`.

## 10. Fuera de alcance
- Definición de **roles y permisos** por operación → RF-USR-002.
- **Refresh transparente de token**, control de **inactividad** (`last_activity`) y expiración de
  sesión → RF-USR-003.
- **Alta/edición de usuarios** y asignación de contraseña → ABM de usuarios (RF-USR-002 / módulo de
  configuración).
- **Trazabilidad de autor** del pedido (`tomado_por` / `asignado`) → RF-USR-004.
- **Recuperación de contraseña**, multi-dispositivo y auditoría de acciones → Aspiracionales
  (catálogo de funcionalidades).

## 11. Notas de migración / diferencias con el origen
- **Hasheo en el cliente, comparación en el servidor:** en el origen cada cliente (SYS/KIT/APP)
  calcula el SHA-256 y el servidor sólo compara cadenas. Esto significa que **el hash es, de hecho,
  la credencial que viaja**: quien intercepte el hash puede autenticarse. rafi debería **hashear en
  el servidor** sobre un canal cifrado (TLS) y/o usar un algoritmo con sal y costo (p. ej. bcrypt/
  Argon2) en lugar de SHA-256 plano, que es inadecuado para contraseñas.
- **SHA-256 sin sal:** vulnerable a tablas precomputadas; conservar SHA-256 sólo por compatibilidad
  de migración y planificar el *rehash* de credenciales al primer login exitoso.
- **Clave secreta del JWT:** el origen la carga desde `env/secret.json` (`SECRET_KEY`, HS256). rafi
  debe gestionarla como secreto de entorno (RF-CFG-001) y permitir rotación.
- **Comparación por consulta SQL `usuario == X AND contrasena == hash`:** el origen valida la
  credencial dentro de la consulta a la base, no en memoria con comparación de tiempo constante.
  rafi debería resolver primero el usuario y comparar el hash con una función de verificación segura
  (resistente a *timing*), idealmente con bcrypt/Argon2.
- **Sesión = consulta única usuario+hash:** acertadamente el origen **no** distingue "usuario no
  encontrado" de "contraseña incorrecta" (responde un único acceso denegado); conservar este
  comportamiento en rafi para no facilitar enumeración de usuarios.
- **Contraseñas por defecto sembradas:** la siembra del origen crea usuarios (`admin`, `bot`,
  `calle`, etc.) con contraseña `1234` (SHA-256). rafi **no** debe replicar credenciales por defecto
  (RN-10 / RN-ROL-2) y debe forzar cambio en el primer uso.
- **Roles y permisos cableados en el login:** el origen lleva el conjunto de roles habilitados y la
  derivación de `permisos` (`TOTAL`/`AT_CLIENTE`/`LIMITADO`) escritos en el código de `connect`. rafi
  debe moverlos a configuración (RN-ROL-4, RF-USR-002) para no recompilar al cambiar permisos.
- **Sin sesión única ni revocación:** el origen emite tokens independientes sin lista de revocación;
  un token robado vale hasta su expiración. Evaluar revocación / *logout* real en rafi. Nota: el
  comentario "se le cierra la conexión anterior" en `connect` no tiene implementación que efectúe ese
  cierre (código/intención muerta).
- **Hasheo de contraseña duplicado en cada cliente:** la función `sha256_hash_string` está copiada en
  SRV, SYS, KIT, app móvil y bot; cualquier cambio de algoritmo obliga a tocar 5 lugares. Centralizar
  la verificación en el servidor.
- **Token de 1 h sin refresh explícito en el login:** la renovación transparente vive en el
  *dispatch* de operaciones (RF-USR-003, `verificar_jwt` + reemisión); conviene que rafi diseñe
  login + refresh como un único contrato coherente.
