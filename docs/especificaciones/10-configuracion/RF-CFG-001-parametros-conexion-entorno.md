# RF-CFG-001: Parámetros de conexión y entorno

| Campo | Valor |
|-------|-------|
| **Módulo** | Configuración |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `env/env.json` + `Server.py:enviroment_vars()` (líneas 166-198: `host`, `port`, `redis_host`, `redis_port`, `db_host`, `db_port`, `db`, `username`, `password`) y `libs/parametros.py` (`SECRET_KEY`); SYS `Config/conexion.json` (`host`, `puerto`, `user`, `password`, `rol`); KIT `env/.env` vía `python-dotenv` en `main.py:load_dotenv()` (`USER`, `PASSWORD`, `MODE`, `PRINTER_DIR`) + `env/.env.example`; APP `connectionData` y `sessionData` en `SharedPreferences` (`lib/utils/utils.dart:environmentVars()`, `lib/manager/WebSocketManager.dart`) |
| **Prioridad** | Alta |
| **Depende de** | RF-USR-001 (autenticación contra el servidor configurado), RF-PED-007 (sincronización en tiempo real contra el host/puerto), RF-CFG-003 (impresora) |

## 1. Propósito
Definir, de forma centralizada y por cada componente, los **parámetros de conexión y de entorno** que
el sistema necesita para arrancar: dónde está el servidor de aplicación, dónde están sus dependencias de
datos (base de datos relacional y caché en memoria), en qué **modo** corre (desarrollo/producción) y qué
recursos locales usa cada terminal (p. ej. la impresora). Sin estos parámetros ningún componente puede
iniciar ni comunicarse con los demás.

## 2. Actores
- **Administrador / Instalador**: configura los parámetros al desplegar o reinstalar cada componente.
- **Operador de terminal** (cajero, estación de preparación, repartidor): en la terminal móvil puede
  ajustar la dirección del servidor sin tocar archivos.
- **Sistema (cada componente)**: lee estos parámetros al arrancar para abrir sus conexiones y ajustar su
  comportamiento según el modo.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-*.)

## 3. Historias de usuario
- **Como** instalador **quiero** declarar host, puerto y credenciales de la base de datos y la caché en
  un solo lugar **para** levantar el servidor sin editar el código fuente.
- **Como** administrador **quiero** apuntar cada terminal (back-office, estación de preparación, móvil) al
  servidor correcto **para** que todas trabajen contra la misma instancia.
- **Como** operador de la terminal móvil **quiero** cambiar la dirección y credenciales del servidor desde
  la propia app **para** reconectar tras un cambio de red o de servidor sin reinstalar.
- **Como** administrador **quiero** distinguir entre modo desarrollo y producción **para** que el sistema
  active comportamientos seguros según el entorno.

## 4. Comportamiento funcional
El sistema de origen es **multi-componente**: un servidor central (SRV) y varios clientes (back-office
SYS, estación de preparación KIT, app móvil APP). Cada uno tiene su **propia** fuente de configuración de
entorno, con formato y nombres de clave distintos, cargada **al arrancar**.

**4.1 Servidor de aplicación (SRV)**
1. Al iniciar, el servidor lee su archivo de entorno (`env/env.json`) y carga los parámetros a variables
   globales (`enviroment_vars()`):
   - **Escucha:** `host` (interfaz/IP donde atiende, ejemplo de origen `192.168.100.27`) y `port` (ejemplo
     `8084`) — define en qué dirección/puerto atiende a todos los clientes (RF-PED-007).
   - **Caché en memoria:** `redis_host` y `redis_port` (ejemplo `localhost:6379`) — almacén del estado
     vivo de la jornada (lotes de reparto, tiempos de preparación, pedidos rápidos; ver
     `referencia/modelo-de-dominio.md`, "Estructuras operativas").
   - **Base de datos relacional:** `db_host` (ej. `127.0.0.1`), `db_port` (ej. `5432`), `db` (nombre, ej.
     `sglg`), `username` y `password` (ej. `postgres`/`postgres`) — almacenamiento persistente de pedidos,
     clientes, catálogo y usuarios. El servidor arma con ellos la cadena de conexión y abre la base de datos.
   - **Secreto de firma:** la clave para firmar/verificar el token de sesión (RF-USR-001) está **hardcodeada
     en el código** (`libs/parametros.py: SECRET_KEY`), **no** en el archivo de entorno.
2. Con esos valores abre las conexiones a la base de datos y a la caché y queda escuchando en `host:port`.

**4.2 Back-office (SYS)**
1. Al iniciar, lee su archivo de conexión (`Config/conexion.json`, formato JSON) con:
   - **`host`** y **`puerto`**: dirección del servidor SRV al que se conecta (ejemplo `192.168.100.27:8084`).
   - **`user`** y **`password`**: credenciales con las que la terminal se autentica al servidor
     (RF-USR-001); permiten un arranque ya autenticado.
   - **`rol`**: rol con que opera la terminal (ejemplo `ADMIN`; ver RN-ROL-*).
2. Con `host`/`puerto` establece la conexión en tiempo real al servidor y opera el resto de módulos.

**4.3 Estación de preparación (KIT)**
1. Al iniciar, carga variables de entorno desde su archivo `env/.env` mediante `python-dotenv`:
   - **`USER`** y **`PASSWORD`**: credenciales de autenticación de la estación contra el servidor
     (RF-USR-001).
   - **`MODE`**: modo de entorno (`dev` / `prod`), que condiciona comportamientos de desarrollo vs.
     producción (RN-6).
   - **`PRINTER_DIR`**: ruta del dispositivo de impresión local (ejemplo `/dev/usb/lp0`) usado para abrir
     la impresora serie ESC/POS e imprimir comandas/tickets (RF-CFG-003, RF-COC-006).
2. La dirección del servidor (host/puerto) a la que se suscribe el tablero de preparación se resuelve junto
   con la configuración de la terminal; con ella se conecta al flujo de pedidos en preparación.

**4.4 App móvil (APP)**
1. La app **no** usa archivo de entorno: persiste los datos de conexión (`connectionData`) en el
   almacenamiento local del dispositivo (`SharedPreferences`), con las claves `host`, `puerto`, `user` y
   `password`. Aparte guarda `sessionData` (incluye el `token` de sesión vigente).
2. Al construir la conexión arma la URL del WebSocket como `ws://<host>:<puerto>` (`WebSocketManager`).
3. La pantalla de configuración permite **editar la dirección y credenciales en caliente**; al guardar, el
   valor queda persistido y se reutiliza en cada inicio y reconexión, sin reinstalar.
4. Si no hay datos guardados (primer uso), la lectura devuelve un mapa vacío y la app aplica **valores por
   defecto** (`default_ip`, `default_port`, `default_user`, `default_password`) que **no** conectan; debe
   solicitarse la dirección del servidor antes de operar.

**4.5 Edición de parámetros**
- En SRV/SYS/KIT los parámetros son **editables por archivo** (texto plano: JSON o `.env`) en el
  despliegue; un cambio requiere reiniciar el componente para tomar efecto.
- En APP los parámetros de servidor son **editables en runtime** desde la propia interfaz.

## 5. Reglas de negocio
- **RN-1:** Cada componente carga su configuración de entorno **una sola vez, al arrancar**. Los cambios en
  archivo (SRV/SYS/KIT) requieren reinicio del componente; los de APP toman efecto al guardar.
- **RN-2:** El servidor (SRV) requiere parámetros válidos de **escucha** (`host`, `port`), **caché**
  (`redis_host`, `redis_port`) y **base de datos** (`db_host`, `db_port`, `db`, `username`, `password`). La
  ausencia de cualquiera de ellos impide un arranque correcto.
- **RN-3:** Los clientes (SYS, KIT, APP) requieren, como mínimo, **host** y **puerto** del servidor para
  conectarse. Todos los clientes de un mismo negocio deben apuntar al **mismo** servidor.
- **RN-4:** Las credenciales de autenticación de las terminales (SYS `user`/`password`, KIT
  `USER`/`PASSWORD`, APP `user`/`password`) se rigen por las reglas de sesión y rol (RN-SES-*, RN-ROL-*).
  **No** deben versionarse con valores reales: los archivos de ejemplo llevan valores neutros y nunca
  credenciales de producción (RN-ROL-2).
- **RN-5:** `PRINTER_DIR` (KIT) identifica el dispositivo de impresión local; su uso lo detalla RF-CFG-003.
  Es propio de cada terminal (no global) y puede no existir en terminales sin impresora.
- **RN-6:** `MODE` (KIT) toma `dev` o `prod`. En `prod` no deben quedar habilitados atajos, logs verbosos
  ni comportamientos de prueba propios de `dev`.
- **RN-7:** Cada componente debería versionar un **archivo de ejemplo** (`env.example.json` / `.env.example`)
  con la forma esperada y valores neutros, separado del archivo real en uso.
- **RN-8:** Los valores de ejemplo del origen (`192.168.100.27`, `8084`, `localhost`, `6379`, `127.0.0.1`,
  `5432`, `postgres`, `sglg`, `/dev/usb/lp0`) son **valores de instalación de muestra**, no constantes del
  producto: todos son configurables por negocio/despliegue.
- **RN-9:** El almacenamiento de la app (APP) sólo guarda **datos de conexión y sesión al servidor**; no es
  la fuente de las credenciales de base de datos ni de caché, que son exclusivas del servidor (RN-2).
- **RN-10:** El secreto de firma del token de sesión es un parámetro de seguridad: en el origen está
  cableado en el código; debe tratarse como secreto de entorno, nunca versionado (ver §11 y RN-SES-*).

## 6. Datos y entidades
Esta funcionalidad **no** persiste entidades de dominio (no escribe Pedido, Cliente, etc.). Opera sobre
**configuración de despliegue**:

- **SRV** `env/env.json`: `host` (texto), `port` (int), `redis_host` (texto), `redis_port` (int),
  `db_host` (texto), `db_port` (texto/int), `db` (texto), `username` (texto), `password` (texto, secreto).
  Todos obligatorios para el arranque (RN-2). El secreto de firma del token vive aparte, en código.
- **SYS** `Config/conexion.json`: `host` (texto), `puerto` (texto/int), `user` (texto), `password` (texto,
  secreto), `rol` (texto).
- **KIT** `env/.env`: `USER` (texto), `PASSWORD` (texto, secreto), `MODE` (`dev`|`prod`), `PRINTER_DIR`
  (ruta de dispositivo).
- **APP** `SharedPreferences`: `connectionData` = `{host, puerto, user, password}`; `sessionData` =
  `{token, ...}`. Editable en runtime, persistente entre sesiones del dispositivo.

Los parámetros de caché y base de datos sólo viven en el servidor; los clientes desconocen esas
credenciales (RN-9). Ver `referencia/modelo-de-dominio.md` para las entidades que esos backends almacenan.

## 7. Estados y transiciones
No aplica a la máquina de estados del pedido. El único "estado" relevante es el del componente:
**no configurado** → **configurado** (parámetros presentes) → **conectado** (conexiones abiertas y, en
clientes, sesión válida). Un cambio de configuración en SRV/SYS/KIT exige volver al arranque (reinicio);
en APP la transición ocurre al guardar y reconectar.

## 8. Casos borde y manejo de errores
- **Parámetro faltante o malformado (SRV):** sin escucha, sin caché o sin datos de base de datos, el
  servidor no debe arrancar "a medias"; debe fallar de forma visible indicando el parámetro ausente. En el
  origen, una clave faltante en `env.json` provoca un fallo abrupto (`KeyError`) sin mensaje guiado.
- **Servidor inalcanzable (clientes):** si host/puerto apuntan a un servidor caído o erróneo, el cliente no
  logra conectarse; debe informarlo y permitir corregir (en APP, reabriendo la pantalla de conexión).
- **Caché o base de datos caídas:** afectan al servidor; degradan o impiden la operación. La caché
  (estado vivo) y la base de datos (persistencia) tienen impactos distintos.
- **`PRINTER_DIR` inexistente o sin permisos (KIT):** la apertura de la impresora serie falla; la operación
  de preparación puede continuar sin imprimir (ver RF-CFG-003 / RF-COC-006).
- **`MODE` inválido o ausente:** asumir el modo más restrictivo/seguro (`prod`) ante la duda (RN-6).
- **Datos de conexión vacíos en APP (primer uso):** la lectura devuelve `{}` y se aplican valores
  `default_*` que no conectan; la app debe pedir host/puerto/credenciales antes de operar.
- **Credenciales en el repositorio:** los archivos reales (`env.json`, `Config/conexion.json`, `.env`) y el
  secreto de firma cableado no deben versionarse con secretos reales (RN-4, RN-7, RN-10).

## 9. Criterios de aceptación
- [ ] DADO un servidor con `env.json` completo y válido, CUANDO arranca, ENTONCES abre la conexión a la
      base de datos y a la caché y queda escuchando en `host:port`.
- [ ] DADO un servidor al que le falta un parámetro de base de datos o de caché, CUANDO arranca, ENTONCES
      falla de forma visible indicando el parámetro ausente (no arranca silenciosamente).
- [ ] DADO un cliente (SYS/KIT) con host/puerto válidos, CUANDO inicia, ENTONCES se conecta al servidor
      indicado y comienza a sincronizar (RF-PED-007).
- [ ] DADO `MODE=prod` en la estación de preparación, ENTONCES no quedan habilitados comportamientos de
      desarrollo (logs verbosos, atajos de prueba).
- [ ] DADO un usuario en la app móvil que cambia host/puerto/credenciales y guarda, ENTONCES el nuevo valor
      persiste y se usa en el próximo inicio sin reinstalar la app.
- [ ] DADA la app móvil en primer uso sin `connectionData`, CUANDO se abre, ENTONCES no conecta con valores
      `default_*` y solicita la dirección del servidor antes de operar.
- [ ] DADO el repositorio del proyecto, ENTONCES existe un archivo de ejemplo por componente con la forma
      esperada y valores neutros, y los archivos reales no contienen secretos versionados (incluido el
      secreto de firma del token).
- [ ] DADA una terminal de preparación con `PRINTER_DIR` apuntando a un dispositivo ausente, ENTONCES la
      impresión falla de forma controlada y la operación puede continuar sin imprimir.

## 10. Fuera de alcance
- Uso concreto de la impresora y su formato de ticket → RF-CFG-003, RF-COC-006.
- Mecánica de autenticación, emisión, firma y refresh del token a partir de las credenciales → RF-USR-001,
  RF-USR-003 (RN-SES-*).
- Protocolo y eventos de la conexión en tiempo real que usa host/puerto → RF-PED-007.
- Temas y colores de interfaz → RF-CFG-002.
- Cierre de día / reinicio de jornada → RF-CFG-004.
- Parámetros funcionales del negocio (pipeline de etapas, zonas, categorías, matriz de combinaciones): son
  **configuración de dominio**, no de entorno, y se especifican en sus RF respectivas (RF-COC-002/003,
  RF-DEL-002, RF-MEN-*).

## 11. Notas de migración / diferencias con el origen
- **Configuración fragmentada por componente, formato y nombre de clave:** el origen usa JSON con claves en
  minúscula en SRV (`host`/`port`), otro JSON distinto en SYS (`Config/conexion.json` con `puerto` en vez de
  `port`), `.env` con claves en mayúscula en KIT (`HOST`/`USER`/...) y `SharedPreferences` en APP (con
  `puerto`). Los archivos `env/.env` de SYS/KIT en el repositorio están **vacíos** y la configuración real
  se hace a mano en cada despliegue. rafi debería **unificar el esquema y los nombres** de configuración y
  centralizar la conexión de los clientes de forma coherente, idealmente editable en runtime como ya hace la
  app (no sólo por archivo).
- **Secretos en archivos planos y secreto de firma cableado:** las credenciales de base de datos viven en
  texto plano en `env.json` (`username`/`password` = `postgres`/`postgres` de ejemplo) y las credenciales de
  terminal en `conexion.json`/`.env`; además, el secreto de firma del token (`SECRET_KEY`) está
  **hardcodeado en el código** (`libs/parametros.py`). rafi debe tratar todo esto como **secretos
  gestionados** (gestor de secretos / variables de entorno del orquestador), nunca con credenciales por
  defecto reproducidas del origen (RN-ROL-2) ni secretos versionados.
- **Sin validación de configuración:** el servidor lee claves directamente del JSON sin valores por defecto;
  una clave ausente rompe el arranque sin mensaje claro. rafi debería validar el esquema de configuración al
  inicio y reportar errores accionables.
- **`MODE` poco explotado:** el flag `dev`/`prod` sólo existe en KIT y su efecto está disperso. rafi debería
  definir un único concepto de entorno para todos los componentes, con efectos explícitos y por defecto
  seguros en producción.
- **Sin recarga en caliente (SRV/SYS/KIT):** cualquier cambio obliga a reiniciar el componente. rafi puede
  evaluar recarga de configuración o un panel de administración para parámetros de despliegue no sensibles.
- **Acoplamiento a infraestructura concreta:** los valores de ejemplo asumen una IP de LAN fija
  (`192.168.100.27`), base de datos y caché locales y un dispositivo de impresión USB fijo (`/dev/usb/lp0`).
  En rafi todo esto debe ser configurable por negocio/despliegue (RN-8) para soportar despliegues remotos y
  multi-terminal.
