# RF-USR-003: Gestión de sesión (expiración, refresh, inactividad)

| Campo | Valor |
|-------|-------|
| **Módulo** | Usuarios |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py` validación de token y **refresh transparente al expirar** (~L293-320); actualización de `last_activity` por operación y **retiro por inactividad > 1 h**; registro de `host` (IP) del cliente. Entidad `Usuarios` (`token`, `last_activity`, `host`). |
| **Prioridad** | Alta |
| **Depende de** | RF-USR-001 (login / autenticación), RF-USR-002 (roles y permisos), RF-PED-007 (tiempo real) |

## 1. Propósito
Mantener viva y confiable la sesión de cada usuario del sistema: validar el token que acompaña a
toda operación, **renovarlo automáticamente cuando expira** (sin pedir login otra vez) y **retirar de
la sesión** a quien queda inactivo demasiado tiempo, liberando su lugar y conservando trazabilidad de
quién está conectado y desde dónde.

## 2. Actores
- **Cualquier usuario autenticado** (Cajero/Vendedor, Atención al cliente, Repartidor, Bot,
  Administrador): cada operación que realiza viaja con su `user` + `token` y es validada por la sesión.
- **Sistema/Servidor**: valida el token, lo renueva al expirar, actualiza `last_activity`, registra
  `host` (IP) y aplica el barrido por inactividad.
- **Administrador**: puede ver quién está conectado (apoyado en `last_activity` / `host`).

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-*; sesión en RN-SES-1..4.)

## 3. Historias de usuario
- **Como** usuario operativo **quiero** que mi sesión se renueve sola mientras trabajo **para** no
  tener que volver a iniciar sesión en medio de un turno.
- **Como** usuario **quiero** que, si me alejo y dejo de operar, el sistema me retire de la sesión
  **para** no ocupar un lugar ni dejar la cuenta abierta indefinidamente.
- **Como** administrador **quiero** saber qué usuarios están activos y desde qué equipo (IP) **para**
  controlar el acceso y depurar incidencias.

## 4. Comportamiento funcional

### 4.1 Validación en cada operación
Toda operación llega acompañada de `user` + `token` (RN-SES-4, RN-1). Un envoltorio de validación
intercepta cada acción y:

1. Verifica el `token`.
2. Si el token es **válido** y no expiró, ejecuta la operación y luego actualiza la marca de
   actividad del usuario (ver 4.3).
3. Si el token **expiró** pero el usuario sigue activo, aplica refresh transparente (ver 4.2).
4. Si el token es **inválido** (firma/forma incorrecta), rechaza con un error de credenciales y no
   ejecuta la operación.

### 4.2 Refresh transparente al expirar
Si al validar se detecta que el token **expiró** (vencimiento de 1 h, RN-2):

1. El servidor **no rechaza** la operación ni fuerza un nuevo login.
2. Emite **automáticamente un token nuevo** para ese usuario (refresh transparente, RN-3),
   lo persiste en la sesión del usuario (`token`) y lo **devuelve** al cliente en una respuesta
   dedicada de refresco (en el origen, evento `token_refresh` con el nuevo token).
3. El cliente reemplaza su token local por el nuevo y continúa operando sin interrupción.
4. La operación que disparó el refresh se ejecuta igual (no se pierde).

> Esto evita cortes de trabajo por simple antigüedad del token mientras el usuario sigue activo.

### 4.3 Marca de actividad
En cada operación válida (o tras un refresh exitoso) el servidor actualiza, para ese usuario:

- `last_activity` = momento actual (sello de la última operación).
- `host` = dirección IP desde la que llegó la operación (equipo/terminal del usuario).

### 4.4 Retiro por inactividad
Un usuario cuya última actividad sea **anterior a más de 1 h** se considera inactivo y se lo **excluye
del conjunto de usuarios conectados** (RN-4): deja de figurar como presente y de recibir difusiones
de tiempo real. Para volver a operar deberá iniciar sesión nuevamente (RF-USR-001).

El retiro es consecuencia del tiempo transcurrido desde `last_activity`; mientras el usuario opere,
cada operación reinicia ese contador y la sesión se mantiene viva indefinidamente.

> En el origen este filtro de inactividad **sólo se evalúa al construir la lista de conectados
> (al arrancar el servidor)**, no como un barrido continuo (ver §11).

## 5. Reglas de negocio
- **RN-1:** Toda operación viaja con `user` + `token` y es validada por la sesión antes de ejecutarse
  (RN-SES-4).
- **RN-2:** El token tiene una vigencia de **1 hora** desde su emisión (`TOKEN_EXP`, RN-SES-1).
  El umbral de inactividad usa la **misma** constante de 1 hora (`INACTIVITY_THRESHOLD`).
- **RN-3:** Si el token expiró, el servidor **emite uno nuevo automáticamente** (refresh
  transparente) y lo devuelve en la respuesta; la operación se ejecuta igual (RN-SES-2).
- **RN-4:** La inactividad mayor a **1 hora** (medida sobre `last_activity`) **retira** al usuario de
  la sesión activa (RN-SES-3).
- **RN-5:** Cada operación válida actualiza `last_activity` (momento actual) y `host` (IP del cliente).
- **RN-6:** El token vigente se guarda asociado al usuario (`Usuarios.token`); el refresh **reemplaza**
  el token anterior (no coexisten varios para el mismo usuario en el origen — ver §11, multi-dispositivo).
- **RN-7:** El retiro por inactividad **no** borra al usuario ni sus datos: sólo lo quita de la sesión
  activa; su trazabilidad histórica (autoría de pedidos, etc.) se conserva (RN-ROL-3).

## 6. Datos y entidades
Lee y escribe sobre **Usuario** (`Usuarios`): `token` (JWT vigente), `last_activity` (sello de última
operación) y `host` (IP del cliente). Lee `usuario`/`nombre` y `rol` para validar y autorizar.
No crea entidades nuevas. Ver `referencia/modelo-de-dominio.md` (entidad Usuario).

Campos involucrados: `token` (obligatorio en cada operación), `last_activity` (se escribe en cada
operación), `host` (se escribe en cada operación).

## 7. Estados y transiciones
No cambia estados de **pedido**. Gestiona el ciclo de vida de la **sesión** del usuario:

- **Sin sesión** → (login, RF-USR-001) → **Sesión activa** (token vigente, presente en conectados).
- **Sesión activa** + token expirado + operación → **Sesión activa** (token renovado por refresh).
- **Sesión activa** + inactividad > 1 h → **Sin sesión** (retirado; requiere nuevo login).

## 8. Casos borde y manejo de errores
- **Token inválido (firma/forma incorrecta):** la operación se rechaza con un **error de
  credenciales** y el cliente debe reautenticarse (RF-USR-001); no hay refresh.
- **Token ausente o malformado:** se trata como inválido (no hay refresh sin un token reconocible).
- **Token de otro usuario / no coincide con `user`:** se rechaza; no se renueva.
- **Token expirado pero usuario aún activo:** se aplica refresh transparente (RN-3) y la operación
  procede; el cliente debe adoptar el token devuelto para las siguientes operaciones.
- **Operación con token recién renovado por otra pestaña/terminal:** dado que el origen guarda **un**
  token por usuario (RN-6), un refresh invalida el token previo; una segunda terminal del mismo
  usuario puede quedar desincronizada (ver §11, multi-dispositivo).
- **Inactividad exacta en el límite:** el corte aplica al superar 1 h desde `last_activity`.
- **Reconexión tras retiro por inactividad:** el usuario debe volver a iniciar sesión; sus datos y
  autoría histórica se mantienen (RN-7).
- **`host`/IP no disponible o detrás de proxy:** se registra lo que llega; no debe bloquear la
  operación (es dato de trazabilidad, no de autorización).

## 9. Criterios de aceptación
- [ ] DADO un usuario con token vigente, CUANDO realiza una operación, ENTONCES se ejecuta y se
      actualizan `last_activity` y `host`.
- [ ] DADO un usuario con token **expirado** pero activo, CUANDO realiza una operación, ENTONCES el
      servidor emite un **token nuevo**, lo devuelve en la respuesta y ejecuta la operación sin pedir
      login.
- [ ] DADO un refresh exitoso, CUANDO el cliente recibe la respuesta, ENTONCES reemplaza su token y
      las operaciones siguientes usan el token nuevo sin error.
- [ ] DADO un usuario sin operar por **más de 1 hora**, CUANDO el sistema evalúa la sesión, ENTONCES
      lo retira de los usuarios conectados y requiere nuevo login para volver a operar.
- [ ] DADO un usuario retirado por inactividad, ENTONCES su cuenta y su autoría histórica permanecen
      intactas.
- [ ] DADO una operación sin token o con token que no corresponde al `user`, ENTONCES se rechaza y no
      se renueva.
- [ ] DADO cada operación válida, ENTONCES `host` refleja la IP del cliente que la originó.

## 10. Fuera de alcance
- Inicio de sesión, verificación de credenciales y hash de contraseña → RF-USR-001.
- Roles, permisos y qué puede hacer cada usuario → RF-USR-002 (RN-ROL-*).
- **Recuperación de contraseña** (no existe en el origen) → ver §11 (aspiracional).
- **Sesión multi-dispositivo** simultánea por usuario (no soportada en el origen) → ver §11.
- Transporte/protocolo de tiempo real que vehiculiza `user`+`token` → RF-PED-007.

## 11. Notas de migración / diferencias con el origen
- **Refresh transparente conservado:** el comportamiento de renovar el token al expirar y devolverlo
  en la respuesta es deseable y se mantiene en rafi; conviene formalizarlo (un único punto de
  validación + refresh, no esparcido por cada acción como en `Server.py`).
- **Un solo token por usuario (limitación):** el origen guarda `Usuarios.token` único, por lo que un
  refresh o un segundo inicio de sesión **invalida** la sesión previa del mismo usuario. rafi debería
  evaluar **sesiones multi-dispositivo** (varios tokens/refresh tokens por usuario) — hoy es
  **aspiracional**, no existe en el origen.
- **Sin recuperación de contraseña:** el origen no ofrece "olvidé mi contraseña" ni rotación
  asistida; cualquier flujo de recuperación es **funcionalidad nueva** para rafi (aspiracional).
- **Barrido por inactividad sólo al arranque (bug latente):** el origen filtra a los inactivos
  **únicamente** al construir la lista de conectados en el inicio del servidor; un usuario que se
  inactiva con el servidor ya corriendo **permanece** en la lista hasta el próximo reinicio. rafi
  debería implementar un barrido **explícito, periódico y observable**, con umbral **configurable**
  por negocio en lugar de la constante fija de 1 h.
- **Defecto en la validación del token (`check_token`):** la guarda usa `if payload != None`, que es
  verdadera también cuando la verificación devuelve las cadenas `"Token expirado"`/`"Token invalido"`
  (no `None`). En consecuencia, un token **expirado** entra a la rama de "token válido" y ejecuta la
  operación con un payload que en realidad es un string (lookup `payload['id_usuario']` inválido)
  **además** de ejecutarla otra vez en la rama de refresh — riesgo de **doble ejecución** y de error.
  rafi debe distinguir claramente los tres resultados (válido / expirado / inválido) y ejecutar la
  operación **una sola vez**.
- **`host`/IP como trazabilidad, no como seguridad:** el origen lo registra de forma informativa.
  rafi no debería usar la IP para decisiones de autorización; si se quiere seguridad por dispositivo,
  diseñarla aparte.
- **Vencimiento y refresh acoplados a la misma constante (1 h):** conviene desacoplar la vida del
  *access token* del umbral de inactividad y, eventualmente, introducir *refresh tokens* propios en
  vez de reemitir el mismo tipo de token al vencer.
