# RF-USR-002: Roles y permisos

| Campo | Valor |
|-------|-------|
| **Módulo** | Usuarios y Roles |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py` (campo `rol` por usuario y nivel de permiso `TOTAL` / `LIMITADO` / específico; rol de repartidor identificado por teléfono); SYS `main.py` (deshabilita controles de configuración cuando el usuario no tiene permiso) |
| **Prioridad** | Alta |
| **Depende de** | RF-USR-001 (autenticación), RF-USR-003 (sesión), RF-USR-004 (trazabilidad de autor), RF-CFG-001 (parámetros/configuración) |

## 1. Propósito
Definir **qué puede hacer cada usuario** según su rol, de modo que las operaciones sensibles
(configuración, edición/borrado de pedidos, administración del catálogo, gestión de usuarios) queden
restringidas a quien corresponde, y que el personal operativo (toma de pedidos, reparto) sólo acceda
a lo necesario. Es el control de autorización transversal de toda la plataforma.

## 2. Actores
- **Administrador**: rol con permiso **TOTAL**; única figura habilitada para configuración y
  administración.
- **Cajero / Vendedor**: rol con permiso **LIMITADO**; opera la toma de pedidos y cobros.
- **Atención al cliente**: rol con permiso **específico** (acceso acotado a su función).
- **Repartidor**: rol de reparto; identificado por su teléfono para la mensajería y la asignación.
- **Servicio / Bot**: cuenta de la integración de mensajería.
- **Sistema**: al resolver cada operación, verifica el rol y permiso del usuario autenticado y
  autoriza o rechaza; las interfaces (back-office, display, móvil) **ocultan o deshabilitan** lo no
  permitido.

(Tabla completa de roles y su alcance en `referencia/reglas-de-negocio-transversales.md`, sección
2 — **RN-ROL-1..4**; no se reproduce aquí.)

## 3. Historias de usuario
- **Como** administrador **quiero** ser el único que acceda a la configuración y a la gestión de
  usuarios **para** evitar cambios accidentales o no autorizados.
- **Como** cajero **quiero** ver sólo las funciones que me corresponden **para** trabajar sin
  tropezar con opciones que no debo tocar.
- **Como** dueño del negocio **quiero** poder definir roles y qué permite cada uno **para** adaptar
  la herramienta a cómo trabaja mi equipo, sin depender del proveedor.
- **Como** sistema **quiero** rechazar en el servidor toda operación que el rol no autoriza **para**
  que ocultar el botón en la UI no sea la única defensa.

## 4. Comportamiento funcional
Flujo de autorización (aplica a toda operación, no sólo a la pantalla de configuración):

1. El usuario inicia sesión (RF-USR-001) y obtiene su identidad, su **rol** y el **nivel de permiso**
   asociado.
2. Toda operación posterior viaja acompañada de la identidad y el token de sesión (RN-SES-4).
3. Al recibir una operación, el sistema resuelve los **permisos efectivos** del rol y decide:
   - **TOTAL** → autoriza cualquier acción, incluida configuración y administración.
   - **LIMITADO** → autoriza el conjunto operativo (toma de pedidos, cobro, avance de estados según
     corresponda) y **rechaza** configuración, gestión de usuarios y acciones administrativas.
   - **específico** → autoriza únicamente las acciones del conjunto definido para ese rol.
   - **reparto** → autoriza las acciones de logística vinculadas a sus pedidos/lotes (ver
     RF-DEL-003/004); no accede a configuración.
4. En la interfaz, según el permiso del usuario, los controles no autorizados se **deshabilitan u
   ocultan** (p. ej. el back-office bloquea los controles de configuración para quien no tiene
   permiso). Esto es comodidad de UX; la decisión vinculante la toma el **servidor** (defensa en
   profundidad).
5. Si una operación llega al servidor sin permiso suficiente, se **rechaza** y no produce efecto
   (no se persiste ni se difunde).

Variante — **repartidor**: el rol de reparto se reconoce por su teléfono, que permite vincularlo con
los mensajes de la mensajería y con la asignación de pedidos (RF-DEL-004, RF-DEL-005). Su acceso a la
operación general es restringido.

Variante — **rol de servicio / bot**: cuenta no humana usada por la integración de mensajería; sus
permisos se limitan a las acciones que el bot necesita.

> **Generalización respecto del origen:** el sistema de origen traía el conjunto de roles y la
> correspondencia rol → permiso **cableados** (en código del servidor y en la UI del back-office). En
> rafi los roles y sus permisos son **datos de configuración** administrables (**RN-ROL-4**), de modo
> que cada negocio modela su propia estructura de equipo sin tocar código.

## 5. Reglas de negocio
- **RN-1:** Cada usuario tiene exactamente un **rol** (`rol`) tomado de un conjunto válido (en el
  origen, una lista fija de roles del sistema), y cada rol determina un **nivel de permiso** (TOTAL /
  LIMITADO / específico / reparto / servicio). Ver tabla transversal **RN-ROL**.
- **RN-2:** Sólo el permiso **TOTAL** (Administrador) habilita la **configuración** y la
  **administración de usuarios/catálogo/zonas**. Cualquier otro rol queda excluido de esas áreas.
- **RN-3:** El permiso **LIMITADO** habilita la operación cotidiana (toma de pedidos y cobro) pero
  **no** las acciones administrativas ni la configuración.
- **RN-4:** La autorización se evalúa en el **servidor** en cada operación; la UI sólo refleja el
  resultado deshabilitando/ocultando controles. Una operación no autorizada se rechaza aunque la UI
  la hubiera permitido.
- **RN-5:** El **repartidor** se identifica por su `telefono` para vincularlo con la mensajería y con
  la asignación de pedidos/lotes (**RN-ROL-3**). Su rol no concede acceso a configuración.
- **RN-6:** Roles y permisos son **configurables**, no cableados (**RN-ROL-4**). Agregar un rol o
  ajustar qué permite no debe requerir cambios de código ni de la UI.
- **RN-7:** Las credenciales se guardan con hash **SHA-256** (**RN-ROL-1**) y **no** se replican las
  credenciales por defecto del origen (**RN-ROL-2**).
- **RN-8:** Toda acción con efecto registra a su autor (`tomado_por`) y, en reparto, al asignado
  (`asignado`) — base de la trazabilidad (**RN-ROL-3**, ver RF-USR-004).

## 6. Datos y entidades
Lee principalmente la entidad **Usuario** (`Usuarios`): `rol`, `usuario`/`nombre`, `telefono`,
`token`, `last_activity`. El campo **`rol`** es el determinante de autorización. Ver
`referencia/modelo-de-dominio.md`.

Modelo destino sugerido (rafi): **Rol** (nombre + conjunto de permisos) ↔ **Usuario** (referencia al
rol). El conjunto de permisos por rol es **dato editable** (RN-6), no constantes en el código.

Campos obligatorios para autorizar una operación: identidad del usuario autenticado + token vigente
(RN-SES-4). No se modifica ninguna entidad de pedido por esta funcionalidad: sólo **gobierna** qué
operaciones de otras RF se permiten.

## 7. Estados y transiciones
No aplica una máquina de estados propia. Esta funcionalidad **condiciona** las transiciones de otras
(p. ej. correcciones manuales de estado fuera del flujo normal requieren permiso — ver **RN-EST-6**).

## 8. Casos borde y manejo de errores
- **Operación sin permiso suficiente:** se rechaza en el servidor; sin efecto ni difusión. La UI
  debería haberla impedido, pero el servidor es la barrera real (RN-4).
- **Usuario sin rol o con rol desconocido:** tratar como sin permisos; denegar todo salvo lo mínimo
  de sesión.
- **Sólo se oculta el botón pero la acción sigue expuesta:** el origen confiaba en deshabilitar
  controles en la UI; en rafi eso **no** basta: validar siempre en el servidor (deuda del origen, ver
  sección 11).
- **Token expirado durante una operación administrativa:** se renueva de forma transparente
  (RF-USR-003 / **RN-SES-2**) sin perder la verificación de permiso.
- **Repartidor sin teléfono cargado:** no puede vincularse con la mensajería ni recibir asignación
  por ese canal (RN-5); advertir al dar de alta el usuario.
- **Cambio de rol de un usuario con sesión activa:** los permisos efectivos deben recalcularse; no
  arrastrar permisos de la sesión previa.

## 9. Criterios de aceptación
- [ ] DADO un usuario con permiso **LIMITADO**, CUANDO intenta abrir o aplicar una acción de
      configuración, ENTONCES la UI la deshabilita **y** el servidor la rechaza si llega igual.
- [ ] DADO un usuario con permiso **TOTAL**, CUANDO accede a configuración y administración de
      usuarios, ENTONCES se le permite.
- [ ] DADO un rol **específico**, CUANDO intenta una acción fuera de su conjunto autorizado, ENTONCES
      se deniega sin efecto.
- [ ] DADO un repartidor con su teléfono cargado, ENTONCES queda vinculable con la mensajería y con
      la asignación de pedidos/lotes.
- [ ] DADO un administrador que crea un **nuevo rol** y le define permisos, ENTONCES esos permisos
      rigen sin necesidad de cambios de código (RN-6).
- [ ] DADO un usuario al que se le **cambia el rol**, CUANDO ejecuta su siguiente operación, ENTONCES
      se aplican los permisos del nuevo rol.
- [ ] DADO cualquier operación con efecto, ENTONCES queda registrado su autor (`tomado_por`).

## 10. Fuera de alcance
- Login, emisión de token y hash de contraseña → RF-USR-001.
- Expiración, refresh e inactividad de sesión → RF-USR-003 (**RN-SES-1..4**).
- Registro del autor/asignado por pedido → RF-USR-004.
- Asignación de repartidor a pedido/lote → RF-DEL-004 (esta RF sólo define el **rol**).
- Recuperación de contraseña, auditoría detallada de acciones y multi-dispositivo → Aspiracionales
  del catálogo.

## 11. Notas de migración / diferencias con el origen
- **Roles y permisos cableados → configurables.** El origen fijaba el conjunto de roles válidos en una
  lista en el servidor y **derivaba** el nivel de permiso con condicionales por nombre de rol (p. ej.
  por defecto `TOTAL`; si el rol no es el administrador, `LIMITADO`; un rol concreto recibe un permiso
  específico). La correspondencia rol → acción estaba dispersa entre servidor y la UI del back-office.
  rafi debe modelarlos como **datos administrables** (**RN-ROL-4**): un modelo Rol con conjunto de
  permisos editable, sin condicionales por nombre de rol en el código.
- **Autorización sólo en la UI → autorización en el servidor.** El origen, en buena medida, se
  apoyaba en **mostrar/ocultar** controles del back-office según el permiso (p. ej. el botón de
  configuración sólo se construía para los permisos habilitados; ciertas acciones sobre pedidos de
  entrega a domicilio se vetaban al permiso LIMITADO). Eso es UX, no seguridad: rafi debe **validar
  cada operación en el servidor** y rechazar lo no autorizado, aunque el cliente lo envíe (defensa en
  profundidad).
- **Credenciales por defecto.** No replicar usuarios/contraseñas por defecto del origen
  (**RN-ROL-2**); mantener hash **SHA-256** o más fuerte (**RN-ROL-1**).
- **Repartidor identificado por teléfono.** Es un acoplamiento del origen útil para la mensajería,
  pero frágil como única clave; conviene mantener el teléfono como atributo de contacto y no como
  identificador de autorización.
- **Granularidad.** El origen tenía pocos niveles gruesos; rafi puede ofrecer permisos por acción/área
  (pedidos, catálogo, zonas, usuarios, reportes, configuración) para soportar gastronomía general sin
  forzar la estructura de equipo de un único negocio.
