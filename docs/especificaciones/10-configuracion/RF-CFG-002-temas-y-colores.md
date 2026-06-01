# RF-CFG-002: Temas y colores de interfaz

| Campo | Valor |
|-------|-------|
| **Módulo** | Configuración |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SYS `Config/theme.json` (paleta de widgets), `Config/Colores.txt` (tokens de fondo), `libs/parametros.py` (constantes de color + `COLORES_ESTADO_COCINA`); KIT `Config/theme.json`, `libs/parametros.py`; APP `lib/core/theme/colors.dart`, `lib/core/theme/app_theme.dart:AppTheme`, `lib/constants/constants.dart` (`colores_estado`, `hexToColor`) |
| **Prioridad** | Media |
| **Depende de** | RF-CFG-001 (parámetros y entorno), RF-COC-002 (etapas del pipeline), RF-COC-003 (estaciones) |

## 1. Propósito
Centralizar la apariencia y la marca de rafi —paleta de colores, modo claro/oscuro, tipografía, logo y
nombre comercial— y los **colores semánticos por etapa de preparación**, de modo que todos los clientes
(back-office, display de preparación y app móvil) consuman una sola fuente de verdad y la marca del
negocio pueda cambiarse sin recompilar. Para el dueño/administrador del negocio.

## 2. Actores
- **Administrador / Dueño** (`ADMIN`): define la marca, la paleta y los colores por etapa de preparación.
- **Operador** (cajero, preparación): consume la apariencia; opcionalmente elige su modo claro/oscuro si se permite.
- **Sistema**: resuelve la paleta efectiva por cliente y aplica el color de cada etapa en las vistas de estación.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, `RN-ROL-*`.)

## 3. Historias de usuario
- **Como** dueño **quiero** poner mi logo, mi nombre comercial y mis colores **para** que la plataforma se vea como mi marca.
- **Como** encargado de preparación **quiero** que cada etapa del pipeline tenga un color distinto **para** identificar de un vistazo en qué etapa está cada pedido.
- **Como** operador **quiero** trabajar en modo claro u oscuro **para** adaptarme a la iluminación del local.

## 4. Comportamiento funcional
**Lo que existe en el origen (real):**

1. La apariencia se define en tres capas de configuración por subsistema:
   - **Paleta de widgets** (`theme.json`): colores de fondo, superficie, texto, acento, bordes y estados de
     cada control, más la **tipografía por sistema operativo** (familia, tamaño, peso) y los radios/bordes de forma.
   - **Tokens de fondo** (`Colores.txt`): nombres simbólicos para el fondo general, el fondo de la ventana de
     pedidos y el de la ventana de pago.
   - **Constantes de color** (`parametros.py`): colores base (fondo, primario, líneas, selección, etc.) y el
     **mapa de color por etapa de preparación** (`COLORES_ESTADO_COCINA`): para cada etapa, un color de relleno
     (`fg_color`) y un color de texto (`text_color`).
2. Las vistas de estación de preparación pintan cada pedido con el color de relleno de su etapa actual y el
   texto con el color de texto asociado a esa etapa.
3. La app móvil define su propia paleta (constantes en `colors.dart`) y un único tema **claro** (`AppTheme`),
   con el color de fondo y la tipografía de marca **cableados** en el código.

**Lo que rafi debe hacer (generalización y corrección):**

4. La configuración de tema es **una sola fuente de verdad servida por el backend**: paleta semántica
   (primario, secundario, fondo, superficie, texto, acento, error, éxito), tipografía, modo activo y marca
   (logo + nombre comercial).
5. Los colores de etapa se asocian a **etapas configurables del pipeline** (RF-COC-002), no a números fijos:
   por cada etapa definida por el negocio se configura relleno y texto. Las **estaciones** (RF-COC-003) heredan
   estos colores en sus vistas filtradas.
6. El administrador puede ofrecer al menos dos temas (claro/oscuro) y elegir cuál es el activo; los clientes lo
   resuelven al iniciar. Si se permite, cada operador puede sobrescribir su modo.

## 5. Reglas de negocio
- **RN-1:** La configuración de tema define como mínimo: paleta de colores semánticos, tipografía, tema activo y marca (logo + nombre comercial).
- **RN-2:** Por cada **etapa del pipeline configurable** (RF-COC-002) se define un color de **relleno** y un color de **texto**. No se cablean etapas fijas ni números de etapa (`RN-CAT-1/2`). Valores de ejemplo del origen (5 etapas): relleno `#F2E3E4`/texto `#000000`, `#73356E`/`#FFFFFF`, `#A76238`/`#FFFFFF`, `#17814B`/`#FFFFFF`, `#3246a8`/`#000000`. Son sólo ejemplo de carga inicial.
- **RN-3:** Las **estaciones** (RF-COC-003) aplican los colores de etapa de las etapas que atienden; no tienen una paleta paralela.
- **RN-4:** El color de texto sobre un fondo debe garantizar legibilidad: rafi lo determina por contraste/luminancia. En el origen el `text_color` se fija a mano por etapa (fuente de inconsistencias).
- **RN-5:** La marca (logo, nombre comercial), la paleta y la tipografía son una sola fuente de verdad servida desde el backend; los clientes no las cablean.
- **RN-6:** Debe existir siempre una paleta/tema por defecto al que el cliente cae si no hay configuración válida.
- **RN-7:** Si la configuración permite override de usuario, cada operador elige su modo (claro/oscuro/según el sistema); si no lo permite, se fuerza el modo de la marca.
- **RN-8:** Sólo el rol administrador puede editar la marca y la paleta global (`RN-ROL-*`, `RN-SES-*`).

## 6. Datos y entidades
Entidad **ConfiguraciónTema** (nueva en rafi; ver `referencia/modelo-de-dominio.md`):
- `nombre_comercial` (texto), `logo` (recurso), `tema_activo` (`claro`/`oscuro`).
- `paleta`: `{ primario, secundario, fondo, superficie, texto, acento, error, exito }` (hex).
- `tipografia`: familia/tamaño/peso (en el origen, por sistema operativo).
- `permite_override_usuario` (bool).
- `colores_por_etapa`: mapa **etapa-del-pipeline → { relleno, texto }** (configurable).

Preferencia individual **PreferenciaModoUsuario**: `claro` | `oscuro` | `sistema`.

Lee: definición de etapas (RF-COC-002) y estaciones (RF-COC-003). Escribe: la configuración de tema.

## 7. Estados y transiciones
No gobierna estados de pedido. Su único "estado" es la elección del **tema activo**; cambiarlo no muta datos
de negocio, sólo la apariencia que los clientes resuelven al iniciar o al recibir la configuración actualizada.

## 8. Casos borde y manejo de errores
- **Configuración faltante o ilegible:** el cliente cae al tema por defecto (RN-6) en vez de fallar.
- **Color de etapa no definido:** se usa un color/texto por defecto para esa etapa sin romper la vista.
- **Hex inválido en la configuración:** debe rechazarse al guardar (en el origen no hay validación; ver §11).
- **Contraste insuficiente:** rafi recalcula el color de texto por luminancia (RN-4) en vez de confiar en un valor cargado a mano.
- **Override deshabilitado:** una preferencia individual de modo se ignora y se fuerza el modo de la marca (RN-7).
- **Preferencia de modo desconocida:** se resuelve a "según el sistema operativo del dispositivo".

## 9. Criterios de aceptación
- [ ] DADO un administrador autenticado, CUANDO edita la paleta o la marca y guarda, ENTONCES la nueva configuración se persiste y se sirve a todos los clientes sin recompilar.
- [ ] DADO un pedido en una etapa configurada con relleno/texto, CUANDO se muestra en una vista de estación, ENTONCES se pinta con el relleno de esa etapa y un texto legible por contraste.
- [ ] DADO que no hay configuración de tema válida, CUANDO un cliente arranca, ENTONCES aplica el tema por defecto.
- [ ] DADO un hex inválido, CUANDO se intenta guardar la configuración, ENTONCES se rechaza con error.
- [ ] DADO que el override de usuario está deshabilitado, CUANDO un operador fija su modo, ENTONCES se ignora y se fuerza el modo de la marca.
- [ ] DADO el agregado de una nueva etapa al pipeline (RF-COC-002), CUANDO se abre la configuración de colores, ENTONCES aparece la nueva etapa para asignarle relleno y texto.

## 10. Fuera de alcance
- Definición de las etapas del pipeline y de las estaciones → RF-COC-002 / RF-COC-003.
- Parámetros de conexión/entorno y rutas → RF-CFG-001.
- Configuración de impresora → RF-CFG-003.
- Colores/etiquetas de las **zonas de cobertura** (parte del mapa de reparto) → RF-DEL-002.

## 11. Notas de migración / diferencias con SGLG
- **Apariencia triplicada y ya divergente:** la paleta vive copiada en `theme.json` (SYS y KIT, hoy idénticos pero independientes), en constantes y `COLORES_ESTADO_COCINA` de `parametros.py` (SYS y KIT) y en `colors.dart`/`constants.dart` (APP). La divergencia ya ocurrió: el mapa de colores por etapa tiene **5 etapas en el back-office** (`COLORES_ESTADO_COCINA`) pero sólo **4 en la app** (`colores_estado` en `constants.dart`), y el color de relleno de la primera etapa difiere entre subsistemas (`#F2E3E4` en SYS vs `#edccce` en APP). rafi debe servir **una sola configuración** desde el backend (RN-5).
- **Marca y tema cableados en la app móvil:** `app_theme.dart` define un único tema **claro** con color de fondo y tipografía de marca embebidos; el tema oscuro está **comentado** (código muerto). No hay sincronización con la configuración del servidor: cambiar la marca obliga a recompilar. rafi debe bajar paleta y marca del backend y soportar modo oscuro real.
- **Bug de transparencia en `colors.dart`:** varias constantes usan alpha `0x00…` (totalmente transparente), p. ej. el color primario y los fondos claros, por lo que pintan invisible. Corregir el canal alfa al migrar.
- **Acoplamiento al rubro de origen:** `COLORES_ESTADO_COCINA` indexa los colores por un **entero de etapa fijo (1–5)** atado al pipeline de un rubro puntual. En rafi los colores deben asociarse a **etapas configurables del pipeline** (RF-COC-002, `RN-CAT-1/2`) y a **estaciones** (RF-COC-003), nunca a números mágicos.
- **Contraste fijado a mano:** el origen carga un `text_color` por etapa manualmente, lo que produce combinaciones poco legibles. rafi debería **calcular** el color de texto por luminancia del fondo (RN-4).
- **Persistencia frágil y sin validación:** la configuración se reparte entre JSON en disco, un `Colores.txt` parseado por líneas y constantes de Python, sin validación de hex. rafi debe persistir datos estructurados y validados.
- **Acoplamiento a la UI de escritorio:** `theme.json` está modelado para los widgets de customtkinter (Tk); ese formato pertenece al cliente de escritorio y no debe migrar a la capa de configuración del backend, que debe exponer una paleta neutral de tecnología.
- **Sin marca configurable:** el origen no tiene nombre comercial ni logo configurables (la marca está en assets y código). En rafi son datos de configuración (RN-1).
