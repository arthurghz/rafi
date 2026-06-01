# RF-CFG-003: Configuración de impresora

| Campo | Valor |
|-------|-------|
| **Módulo** | Configuración |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SYS `libs/printer.py` (clase `Printer`: `PRINTER_DIR`, `open_printer`, `print_pedido`, `reset_printer`); SYS `libs/factura_print.py` (clase `FacturaPrinter`: `PRINTER_DIR`, `PRINTER_BAUDRATE`, `open_printer`, `open_printer_retry`, `reset_printer`, `print_factura`); SYS `main.py:300-309` (`PRINTERS_ENABLED`, `self.comanda_printer = Printer()`, `self.factura_printer = FacturaPrinter()`) |
| **Prioridad** | Media |
| **Depende de** | RF-CFG-001 (parámetros de entorno), RF-USR-002 (permisos de configuración) |

## 1. Propósito
Definir cómo cada terminal del negocio conoce y abre las **impresoras físicas** (térmicas ESC/POS)
que usará para emitir comandas y comprobantes: a qué dispositivo/puerto se conectan, con qué
parámetros de comunicación, qué impresora atiende cada función, y cómo se recupera el sistema cuando
una impresora no responde. Es la configuración que hace posible RF-COC-006 (comanda/ticket) y
RF-PAY-004 (comprobante).

## 2. Actores
- **Administrador**: define la configuración de impresoras del negocio/terminal (dispositivo,
  velocidad, perfil ESC/POS) y qué impresora se usa para cada función. Actor principal.
- **Terminal de caja / back-office**: consume la configuración para abrir la impresora al imprimir.
- **Sistema**: abre el dispositivo, detecta fallos de apertura y ejecuta el reintento/reinicio; puede
  operar con impresión **deshabilitada** por configuración.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-4: los permisos de
configuración deben ser administrables, no cableados.)

## 3. Historias de usuario
- **Como** administrador **quiero** indicar a qué dispositivo/puerto está conectada cada impresora
  **para** que la terminal imprima sin tener que editar código.
- **Como** administrador **quiero** ajustar velocidad y perfil de comunicación **para** que distintos
  modelos de impresora térmica funcionen con rafi.
- **Como** administrador **quiero** designar una impresora para la **comanda** y otra para el
  **comprobante** **para** separar tareas en negocios con más de un equipo.
- **Como** administrador **quiero** poder **deshabilitar** la impresión en una terminal **para**
  operar en equipos sin impresora sin que la app falle.
- **Como** operador **quiero** que, si la impresora falla al abrir, el sistema reintente solo **para**
  no perder la impresión por un error transitorio del puerto.

## 4. Comportamiento funcional
**Habilitación (lo que decide el administrador por terminal):**

1. Cada terminal puede tener la impresión **habilitada o deshabilitada**. En el origen es la variable
   `PRINTERS_ENABLED` (`"1"` por defecto); si está deshabilitada, no se crean impresoras y las
   funciones de impresión quedan inertes (`comanda_printer = None`, `factura_printer = None`).

**Configuración (parámetros de cada impresora):**

2. La terminal toma su configuración del entorno/ajustes (RF-CFG-001). El parámetro central es el
   **dispositivo/puerto** de cada impresora (origen: `PRINTER_DIR`).
3. Según el **transporte**, la impresora se abre de dos formas observadas en el origen:
   - Impresora de **comanda**: por **archivo de dispositivo** (`File`), default `/dev/usb/lp0`.
   - Impresora de **comprobante**: por **puerto serie** (`Serial`) con **velocidad** (`baudrate`,
     default `9600`) y **timeout** (`1`), default de puerto `/dev/ttyUSB0`.
4. El **perfil ESC/POS** describe los comandos de control para componer la impresión (texto, corte de
   papel, y según la maqueta, alineación/negrita/tamaño/avance). Es el contrato que RF-COC-006 /
   RF-PAY-004 usan para maquetar; aquí se configura, no se imprime.

**Apertura de la impresora (lo que hace el sistema al imprimir):**

5. Al iniciar la terminal (o al primer uso) el sistema **abre** la conexión con el dispositivo
   configurado (`open_printer`).
6. Si al imprimir la conexión no está abierta, el sistema intenta abrirla en ese momento.
7. Si la apertura **falla**, se ejecuta una **rutina de recuperación** (`reset_printer`): cierra
   cualquier conexión previa y vuelve a intentar abrir. Para el comprobante hay un reintento
   explícito (`open_printer_retry`): si tras `reset_printer` sigue cerrada, intenta **una vez más**.
8. Si tras el reintento la apertura sigue fallando, la operación de impresión se aborta de forma
   controlada (la app sigue operativa; sólo se registra el error). La configuración no se corrompe.
9. Ante un **error durante la escritura** (no sólo al abrir), el sistema invoca `reset_printer` para
   dejar la conexión limpia de cara a la próxima impresión.

**Selección de impresora por función:**

10. Distintas funciones usan impresoras distintas. En el origen existen **dos** instancias separadas:
    `comanda_printer` (función comanda, RF-COC-006) y `factura_printer` (función comprobante,
    RF-PAY-004); cada función imprime en la suya. En rafi esta asociación **función → impresora** debe
    ser un mapa configurable y extensible, no dos instancias cableadas.

## 5. Reglas de negocio
- **RN-1:** Cada terminal tiene una **bandera de habilitación** de impresión. En el origen:
  `PRINTERS_ENABLED` (def. activo). Deshabilitada ⇒ no se instancian impresoras y la impresión es
  inerte (no error).
- **RN-2:** Cada impresora tiene un **dispositivo/puerto** administrable. Los defaults del origen
  (`/dev/usb/lp0` para comanda, `/dev/ttyUSB0` para comprobante) son sólo ejemplos de carga inicial,
  no reglas del producto, y no deben quedar cableados ni atados a un SO.
- **RN-3:** La impresora de **comprobante** usa puerto **serie** con `baudrate` (def. `9600`) y
  `timeout` (def. `1`); la de **comanda** usa **archivo de dispositivo**. rafi generaliza el
  transporte (serie/USB/red) manteniendo el perfil ESC/POS.
- **RN-4:** El perfil de comunicación es **ESC/POS**: como mínimo escritura de texto y **corte de
  papel** (`cut`). La maqueta puede usar alineación/negrita/tamaño/avance (RF-COC-006 / RF-PAY-004).
- **RN-5:** **Apertura con recuperación:** ante fallo de apertura, el sistema ejecuta `reset_printer`
  (cerrar + reabrir). Para el comprobante hay además **un** reintento adicional. Si vuelve a fallar,
  la impresión se aborta sin bloquear la aplicación.
- **RN-6:** Ante error **durante la impresión**, el sistema ejecuta `reset_printer` para dejar la
  conexión en estado conocido.
- **RN-7:** La impresora a usar se determina por **función** (comanda / comprobante / …) mediante la
  configuración (origen: dos instancias separadas; objetivo rafi: mapa `función → impresora`).
- **RN-8:** Sólo roles con permiso de configuración (RN-ROL-4) pueden editar la configuración de
  impresoras.

## 6. Datos y entidades
Esta funcionalidad lee/escribe **configuración de terminal**, no entidades del modelo de pedido.

Configuración por impresora (y, en rafi, por función):
- `habilitada` (bool; def. verdadero). Origen: `PRINTERS_ENABLED`.
- `dispositivo`/`puerto` (texto; obligatorio si habilitada). Origen: `PRINTER_DIR`.
- `transporte` (archivo de dispositivo | serie | …). Origen: comanda=`File`, comprobante=`Serial`.
- `baudrate` (int; def. `9600`, sólo serie). Origen: `PRINTER_BAUDRATE`.
- `timeout` (segundos; def. `1`, sólo serie).
- `perfil` (ESC/POS; comandos soportados).
- `funcion` → impresora (mapa configurable: comanda / comprobante / …) — objetivo rafi.

Relación con el pedido: cuando se imprime un comprobante, el pedido se marca como impreso
(`impreso`, ver `referencia/modelo-de-dominio.md`); ese efecto pertenece a RF-COC-006 / RF-PAY-004,
no a la configuración.

## 7. Estados y transiciones
No cambia el estado del pedido ni la máquina de estados transversal. Gestiona el **estado de la
conexión** con cada dispositivo:

- **Cerrada → Abierta:** `open_printer` exitoso.
- **Abierta → Cerrada:** cierre dentro de `reset_printer` (tras fallo de escritura o como paso previo
  a reabrir).
- **Fallo de apertura → Recuperación → Abierta/Fallo:** `reset_printer` y (para comprobante) un único
  reintento (`open_printer_retry`). Si el reintento falla, la conexión queda **Cerrada** y la
  impresión se aborta.
- **Deshabilitada:** no hay conexión; las funciones de impresión no operan.

## 8. Casos borde y manejo de errores
- **Puerto inexistente o sin permisos:** la apertura falla; se aplica RN-5 (recuperación + reintento
  en comprobante); si persiste, se aborta la impresión y se informa el error. No debe tumbar la
  terminal.
- **Impresora apagada/desconectada en caliente:** mismo manejo que puerto inexistente; el error en
  escritura dispara `reset_printer` (RN-6).
- **Impresión deshabilitada (`PRINTERS_ENABLED=0`):** las funciones de impresión no hacen nada y la
  app opera normalmente (RN-1).
- **Default de puerto inválido para la plataforma:** en el origen los defaults dependen del SO
  (`/dev/...`); en rafi no debe haber default cableado dependiente del SO (RN-2).
- **Caracteres no representables:** la codificación de salida ESC/POS debe manejarlos sin romper la
  impresión (definir codificación por impresora; en el origen depende del driver `escpos`).
- **Concurrencia entre impresiones:** dos impresiones casi simultáneas sobre la misma impresora
  pueden contender por el puerto; rafi debe serializar la cola de impresión por dispositivo (ver
  sección 11).

## 9. Criterios de aceptación
- [ ] DADO un administrador con permiso, CUANDO configura dispositivo/puerto (y, en serie, velocidad
      y timeout) de una impresora, ENTONCES la terminal usa esos valores sin cambios de código.
- [ ] DADO `impresión deshabilitada`, CUANDO una función dispara una impresión, ENTONCES no se
      produce ningún error y la app sigue operativa.
- [ ] DADO un puerto válido, CUANDO se imprime, ENTONCES el sistema abre la impresora, escribe el
      texto y ejecuta el corte de papel.
- [ ] DADO un fallo de apertura del comprobante, CUANDO el sistema intenta abrir, ENTONCES ejecuta
      `reset_printer` y reintenta **una** vez antes de abortar.
- [ ] DADO que tras el reintento la apertura sigue fallando, ENTONCES la impresión se aborta y la
      aplicación no se bloquea ni se cierra.
- [ ] DADO un negocio con dos impresoras, CUANDO se asigna una a "comanda" y otra a "comprobante",
      ENTONCES cada función imprime en el dispositivo asignado.
- [ ] DADO un error durante la escritura, ENTONCES el sistema reinicia la conexión para la siguiente
      impresión.
- [ ] DADO un usuario sin permiso de configuración, ENTONCES no puede modificar la configuración de
      impresoras.

## 10. Fuera de alcance
- Maquetación/contenido de la comanda y el efecto de marcar `impreso` → RF-COC-006.
- Maquetación/contenido del comprobante de venta → RF-PAY-004; emisión fiscal real (timbrado/QR
  fiscal) → Aspiracionales (SIFEN) del catálogo.
- Parámetros generales de conexión y entorno de la terminal → RF-CFG-001.
- Temas/colores de la interfaz → RF-CFG-002.
- Descubrimiento automático de impresoras de red / IP / USB enumerado: no existe en el origen.

## 11. Notas de migración / diferencias con el origen
- **Dos clases casi duplicadas:** `Printer` (comanda, transporte `File`) y `FacturaPrinter`
  (comprobante, transporte `Serial`) repiten `open_printer`/`reset_printer` con diferencias menores.
  rafi debería unificar en **una** abstracción de impresora con transporte y perfil configurables, y
  un mapa `función → impresora` (RN-7).
- **Configuración cableada:** transporte, defaults de puerto (`/dev/usb/lp0`, `/dev/ttyUSB0`),
  `baudrate` y `timeout` están fijos en código o en variables de entorno dispersas; rafi debe
  exponerlos como ajustes editables por terminal y eliminar defaults dependientes del SO (RN-2/RN-3).
- **Recuperación inconsistente:** `Printer.reset_printer` sólo cierra+reabre; `FacturaPrinter`
  agrega un reintento (`open_printer_retry`) y además llama a `reset_printer` **dentro** de
  `open_printer` (recursión indirecta) — comportamiento frágil. rafi debe definir **una** política de
  reintentos clara (con backoff configurable) e idéntica para todas las funciones.
- **Sin cola ni serialización:** cada impresión abre y usa el dispositivo sin coordinar concurrencia;
  rafi debería serializar la impresión por dispositivo y exponer el estado de la impresora (online /
  error / deshabilitada) al operador.
- **Errores sólo por consola:** los fallos se imprimen con `print(...)`; no llegan a la UI. rafi debe
  reportar el estado de impresión al usuario y/o registrar de forma estructurada.
- **Acoplamiento al driver:** depende del paquete `escpos` (`escpos.printer.Serial/File`); rafi puede
  conservar ESC/POS pero debe aislar el driver tras la abstracción de impresora.
