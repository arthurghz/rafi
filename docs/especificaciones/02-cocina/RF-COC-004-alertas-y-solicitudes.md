# RF-COC-004: Alertas sonoras y aviso de nuevas solicitudes

| Campo | Valor |
|-------|-------|
| **Módulo** | Preparación / Cocina |
| **Estado en origen** | ✅ Real |
| **Origen legado** | KIT `main.py:lista_pedidos` (~398-456: detección de solicitudes, alarma por estación y popup sin bordes con nombres), `main.py:bip` (~386-394: selección de sonido por tipo), `main.py:colocar_solicitudes`/`parpadeo`/`cerrar_solicitud` (~475-519: panel de solicitudes, parpadeo y cierre); KIT `Sonido.py:reproducir_sonido` (reproducción vía `pygame.mixer`); recursos `src/sounds/SD_ALERT_*.mp3`; ruta de disparo en KIT `client.py:change_priority` (~280-284) |
| **Prioridad** | Media |
| **Depende de** | RF-COC-001, RF-COC-003, RF-PED-001, RF-PED-009 |

## 1. Propósito
Avisar de forma inmediata al personal de preparación cuando una o más solicitudes requieren su
atención, mediante una **señal sonora** y un **aviso visual** emergente con los nombres de los
clientes, de modo que ningún pedido pase desapercibido aunque la pantalla no esté siendo observada en
ese momento. Complementa el tablero de comandas (RF-COC-001) dentro de cada estación de preparación
(RF-COC-003).

## 2. Actores
- **Operador de preparación / estación**: recibe las alertas (sonora y visual) y descarta el aviso
  emergente para seguir trabajando.
- **Sistema de pedidos**: origen de las solicitudes; cada pedido (RF-PED-001) y cada cambio de
  prioridad (RF-PED-009) puede disparar una alerta.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-*.)

## 3. Historias de usuario
- **Como** operador de preparación **quiero** escuchar un aviso cuando entra una solicitud para mi
  estación **para** atenderla sin estar mirando la pantalla todo el tiempo.
- **Como** operador **quiero** ver en un panel los nombres de los clientes con solicitudes pendientes
  **para** no perder ninguna en momentos de alta demanda.
- **Como** operador **quiero** que el panel se resalte (parpadee) ante una solicitud **para** notarla
  aun de reojo.

## 4. Comportamiento funcional
1. Llega al cliente de la estación un aviso de solicitud (en el origen, vía el evento
   `change_priority` → `lista_pedidos`, con la lista de `id_pedidos` afectados; ver protocolo en
   `reglas-de-negocio-transversales.md` §8).
2. Por cada pedido afectado que esté presente en la estación, el sistema toma su **nombre de cliente**
   y eleva su **prioridad** (en el origen `prioridad += 1`).
3. El sistema decide si **suena la alerta** según la **etapa de preparación** del pedido y la
   **estación** que mira la pantalla (RF-COC-003): la alarma se activa cuando el pedido está en la
   etapa que esa estación atiende (RN-2). Si corresponde, **reproduce el sonido** de alerta y refresca
   la grilla.
4. El sistema agrega los nombres al **panel lateral de solicitudes** y lo refresca.
5. El sistema muestra un **aviso emergente** (popup): una ventana **sin bordes**, centrada
   horizontalmente y anclada arriba, con un ícono de solicitud y la **lista de nombres de cliente**;
   su alto se adapta a la cantidad de nombres.
6. El **panel** se **resalta/parpadea** durante un ciclo breve para llamar la atención (RN-7).
7. El aviso emergente **permanece** hasta que el operador lo **descarta** (tecla de cierre); al
   cerrarlo, se vacía la lista de solicitudes acumuladas (RN-6).

Variantes:
- **Solicitud que no corresponde a la etapa de la estación**: no suena la alerta, pero igual se
  agregan los nombres al panel y se muestra el aviso.
- **Lista vacía tras el filtrado**: si ningún pedido afectado está presente en la estación, no se
  muestra aviso ni se agregan nombres.

## 5. Reglas de negocio
- **RN-1**: La alerta se compone de **nombres de cliente** de los pedidos afectados; el aviso
  emergente y el panel listan esos nombres.
- **RN-2**: El **sonido** sólo se dispara cuando el pedido afectado está en la **etapa de preparación
  que la estación atiende** (RF-COC-003, RN-EST-2). En el origen esto estaba cableado a la posición de
  etapa según el "modo" de la pantalla; en rafi debe derivarse de la **configuración de etapas por
  estación** (no de números mágicos — RN-CAT-2, RN-EST-2).
- **RN-3**: Cada solicitud recibida **incrementa la prioridad** del pedido afectado (RF-PED-009). La
  prioridad es un atributo del pedido (`prioridad`, RF-PED-001) y **no** se deriva del rubro ni de la
  categoría de producto.
- **RN-4**: El **catálogo de sonidos** admite tipos diferenciados (en el origen `bip(1)`→`SD_ALERT_34`
  y `bip(2)`→`SD_ALERT_3`), de modo que rafi pueda mapear **un recurso de sonido por tipo de alerta**
  (p. ej. normal vs prioritario). Ver hueco en Sección 11.
- **RN-5**: El **aviso emergente** es una ventana sin bordes, centrada arriba, con ícono y la lista de
  nombres; su tamaño se adapta a la cantidad de nombres.
- **RN-6**: El aviso emergente **persiste hasta ser descartado** manualmente por el operador; al
  descartarlo se **limpia** la lista acumulada de solicitudes. (No hay autocierre en el origen.)
- **RN-7**: El **panel de solicitudes** se **resalta/parpadea** ante una solicitud (en el origen,
  alternando color de alerta y color base con un retardo de ~0,2 s por paso). El intervalo y la
  cantidad de ciclos deben ser configurables en rafi.
- **RN-8**: Si el subsistema de audio no está disponible, la funcionalidad **degrada con elegancia**:
  continúan el aviso visual y el panel sin generar errores que interrumpan la pantalla.

## 6. Datos y entidades
Funcionalidad reactiva: mantiene estado en memoria de la estación; no introduce entidades persistentes
nuevas. Lee del **Pedido** (`referencia/modelo-de-dominio.md`): `id_pedidos`, `cliente`,
`estado_cocina`, `prioridad`. Escribe `prioridad` (incremento) sobre los pedidos afectados (RN-3).

Estado local de la estación: **lista de solicitudes acumuladas** (nombres) que se muestra en el panel
y se vacía al descartar el aviso.

Configuración propuesta para rafi (por estación/sucursal): mapeo de **recursos de sonido por tipo de
alerta**, volumen por defecto, intervalo y ciclos de parpadeo, y (nuevo) duración de snooze/silencio.

## 7. Estados y transiciones
No modifica el estado general del pedido ni su etapa de preparación. **Sí** modifica el atributo
`prioridad` (RN-3, RF-PED-009). **Observa** la dimensión de etapa (`estado_cocina`, RN-EST-1..3) para
decidir si suena la alerta según la estación (RN-2). El avance de etapas lo gobiernan
RF-COC-002 / RF-PED-003.

## 8. Casos borde y manejo de errores
- **Audio no disponible / recurso de sonido faltante**: la reproducción se omite; modo sólo visual
  (RN-8).
- **Reproducción bloqueante**: en el origen, reproducir un sonido bloquea ~1 s el hilo (`time.sleep(1)`
  en `Sonido.py`); en ráfaga de solicitudes esto degrada la respuesta de la pantalla (deuda — §11).
- **Pedido afectado no presente en la estación**: se ignora para esa pantalla (filtrado por estación).
- **Aviso previo aún abierto**: en el origen se reemplaza la referencia al popup anterior sin cerrarlo,
  pudiendo quedar ventanas huérfanas (deuda — §11).
- **Solicitudes en ráfaga**: los nombres se acumulan en el panel hasta el próximo descarte (RN-6).

## 9. Criterios de aceptación
- [ ] DADO un pedido afectado presente en la estación, CUANDO llega su solicitud, ENTONCES su
      `prioridad` se incrementa y su nombre de cliente aparece en el aviso y en el panel.
- [ ] DADO un pedido en la etapa que la estación atiende, CUANDO llega su solicitud, ENTONCES se
      reproduce el sonido de alerta.
- [ ] DADO un pedido que no está en la etapa de la estación, CUANDO llega su solicitud, ENTONCES no
      suena pero sí se muestra el aviso visual y se agrega al panel.
- [ ] DADO el aviso emergente, CUANDO el operador lo descarta, ENTONCES se cierra y la lista de
      solicitudes del panel se vacía.
- [ ] DADO el panel de solicitudes, CUANDO llega una solicitud, ENTONCES el panel se resalta/parpadea
      el intervalo configurado.
- [ ] DADO el subsistema de audio no disponible, CUANDO llega una solicitud, ENTONCES la pantalla
      continúa con aviso visual y panel sin errores.
- [ ] DADO un tipo de alerta con recurso de sonido configurado, CUANDO se dispara ese tipo, ENTONCES
      se reproduce el recurso mapeado a ese tipo (RN-4).

## 10. Fuera de alcance
- La cola/tablero de comandas en sí → RF-COC-001.
- El avance por etapas → RF-COC-002.
- Las vistas filtradas por estación → RF-COC-003.
- El cálculo/cambio de la prioridad como acción de negocio → RF-PED-009.
- Avisos al **cliente** (no al personal) → RF-WA-004.

## 11. Notas de migración / diferencias con el origen
- **Snooze y silencio no existen**: el origen **no** implementa posposición (snooze) ni silenciado
  manual de las alertas. Son **funcionalidad nueva** para rafi (controles por estación, con duración
  configurable y reanudación automática), no comportamiento a copiar.
- **Volumen no existe**: tampoco hay control de volumen en el origen; `pygame.mixer` reproduce al
  volumen del sistema. rafi debería ofrecer volumen por estación, persistente.
- **Sólo un sonido en uso**: aunque `bip` admite dos tipos, `lista_pedidos` siempre llama `bip(2)`, por
  lo que el tipo 1 (`SD_ALERT_34.mp3`) nunca suena por esta vía; y `SD_ALERT_27.mp3` no se referencia en
  ningún lado (recurso muerto). rafi debe modelar un **mapeo explícito tipo→recurso** (RN-4) y limpiar
  los recursos no usados.
- **Bug — parpadeo del panel sin arrancar**: en `colocar_solicitudes` el hilo de `parpadeo` se crea
  pero **no se llama `.start()`**, por lo que el panel de solicitudes no parpadea realmente al entrar
  una solicitud (el parpadeo sí se usa, en cambio, desde `colocar_lotes`). Corregir en rafi.
- **Sin autocierre**: el aviso emergente persiste hasta el descarte manual por teclado; el comentario
  con bind de `<space>` está deshabilitado. rafi debería decidir entre autocierre temporizado
  configurable y/o descarte explícito (RN-6).
- **Etapa/estación cableada**: la condición de "suena" estaba atada a `self.modo` ("cocina" vs otra) y
  a valores fijos de `estado_cocina` (==1 / >=2). rafi debe derivarla de la **configuración de etapas
  por estación** (RN-EST-2, RN-CAT-2), sin números mágicos.
- **Reproducción bloqueante**: `Sonido.py` hace `play()` + `time.sleep(1)`, bloqueando el hilo. En rafi
  la reproducción debe ser asíncrona/no bloqueante.
- **Ventanas huérfanas**: cada solicitud crea un nuevo `Toplevel` sin cerrar el anterior; controlar el
  ciclo de vida del aviso (uno solo a la vez, o una cola).
- **Acoplamiento al cliente de escritorio**: reproducción con `pygame` y popup `tkinter`
  (`wm_overrideredirect`). En la migración web, sonido y aviso deben reimplementarse con APIs del
  navegador, contemplando que muchos navegadores **bloquean audio sin interacción previa** (requiere
  un "armado" inicial del audio por gesto del usuario).
