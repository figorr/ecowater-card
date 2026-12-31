# Ecowater Card

Tarjeta personalizada de Home Assistant para **monitorizar y controlar un descalcificador Ecowater** a partir de las entidades de la integración `ecowater_softener`, sus avisos y las alertas gestionadas por Node-RED, con control del **enchufe inteligente** conectado al equipo.

- Elemento personalizado: `ecowater-card`
- Un único bundle: `dist/ecowater-card.js` (incluye el editor visual, los estilos y las traducciones; los iconos son MDI estándar de Home Assistant)
- Sin dependencias externas en tiempo de ejecución (no requiere Lit, apexcharts-card ni tarjetas auxiliares)
- Idiomas: español, inglés y catalán (detección automática desde Home Assistant)
- Diseño alineado con el resto de tarjetas de figorr (Appliance, Pool Lab, BSV Touch Evo, Oven): mismo sistema de tokens, tarjetas redondeadas y acentos de color

## Integración compatible

Esta tarjeta está diseñada y probada para la integración **[figorr/homeassistant-ecowater-softener](https://github.com/figorr/homeassistant-ecowater-softener)**. No hay ningún `entity_id` ni número de serie escrito en la tarjeta: al cargarse consulta el registro de dispositivos y entidades de Home Assistant, localiza los dispositivos de la integración `ecowater_softener` y resuelve sus entidades por `translation_key` (con el sufijo del `unique_id` como respaldo). Funciona por tanto con `entity_id` con o sin prefijo de área, renombrados o en cualquier idioma.

Si solo hay un dispositivo Ecowater se usa automáticamente; si hay varios se elige en el desplegable **Dispositivo Ecowater** del editor (o con `device:` en YAML). El resto de entidades (enchufe inteligente, contadores de agua y helpers de Node-RED) mantienen valores por defecto genéricos y también se pueden sobrescribir con `entities:`.

Si usas otra integración para tu descalcificador Ecowater no habrá dispositivos `ecowater_softener` que detectar: en ese caso configura las entidades manualmente con `entities:` (o desde el editor visual) o desactiva las secciones que no apliquen (`show_evolution`, `show_equipment`, `show_alerts`, `show_alert_settings`…).

| Claro | Oscuro |
| --- | --- |
| ![Vista clara](docs/preview-light.png) | ![Vista oscura](docs/preview-dark.png) |

| Gráfico Evolución (oscuro) | Evolución con tooltip y umbrales |
| --- | --- |
| ![Evolución del consumo](docs/preview-evolution.png) | ![Evolución con tooltip](docs/preview-evolution-tooltip.png) |

| Sal baja y alertas superadas | Regenerando | Sin conexión |
| --- | --- | --- |
| ![Sal baja](docs/preview-low-salt.png) | ![Regenerando](docs/preview-recharging.png) | ![Sin conexión](docs/preview-offline.png) |

| Avisos de la integración | Enchufe apagado | Mantenimiento (alertas en pausa) |
| --- | --- | --- |
| ![Avisos](docs/preview-alarms.png) | ![Enchufe apagado](docs/preview-power-off.png) | ![Mantenimiento](docs/preview-maintenance.png) |

| Tarjeta ancha (620 px) | Tarjeta estrecha (320 px) | Editor visual |
| --- | --- | --- |
| ![Vista ancha](docs/preview-wide.png) | ![Vista estrecha](docs/preview-narrow.png) | ![Editor](docs/preview-editor.png) |

| Secciones plegadas (claro) | Secciones plegadas (oscuro) |
| --- | --- |
| ![Secciones plegadas, tema claro](docs/preview-collapsed.png) | ![Secciones plegadas, tema oscuro](docs/preview-collapsed-dark.png) |

## Características

- **Detección automática del dispositivo Ecowater**: la tarjeta busca los dispositivos de la integración `ecowater_softener` en Home Assistant y resuelve sus 26 entidades por `translation_key` (respaldo por sufijo del `unique_id`), sin depender del `entity_id` ni del prefijo de área.
  - Si solo hay un dispositivo, se usa automáticamente; con varios, se elige en el editor o con `device: <serial>` en YAML.
  - Si no hay dispositivo, hay varios sin elegir o el serial configurado ya no existe, la tarjeta muestra un aviso claro en lugar de datos incompletos.
  - Cualquier entidad detectada puede sobrescribirse con `entities:` (editor o YAML), que siempre tiene prioridad.
- **Cabecera** con logotipo degradado, título, subtítulo traducido y estado del descalcificador en una píldora de color informativa (no pulsable): En línea, Regenerando, Sin conexión o Sin datos.
- **Indicador circular de nivel de sal** con el porcentaje, los días restantes y el color según el nivel (verde ≥ 40 %, ámbar ≥ 20 %, rojo por debajo).
- **Cuatro métricas principales**: consumo de hoy (con la media diaria como subtítulo), agua disponible (con el % de capacidad restante), días de sal (con la fecha en que se agotará) y días desde la última recarga.
- **Aviso de próxima recarga**: debajo de las métricas se muestra cuándo se espera la próxima regeneración («Hoy», «Mañana» o fecha y hora, con los días que faltan). Se resalta en ámbar cuando queda un día o menos.
- **Barra «Consumo de hoy» vs media**: compara el consumo actual con la media diaria y sitúa los umbrales de las dos alertas de consumo. El porcentaje de diferencia se colorea según la desviación y la barra pasa a naranja/rojo cuando se supera alguna alerta.
- **Sección Evolución (gráfico integrado + totales del periodo)**: curva del consumo acumulado de hoy (00:00 → ahora) a partir del historial de Home Assistant, con la media diaria como línea de referencia, los umbrales de Alerta 1 y 2 cuando caben en la escala, marcador «AHORA» y tooltip al pasar el ratón o el dedo. Sustituye a la tarjeta `apexcharts-card` y evita tener que montar un `vertical-stack`:
  - Debajo del gráfico, cuatro tarjetas pulsables con los totales del periodo actual: **Semana** (`agua_semanal`), **Mes** (`agua_mensual`), **Año** (`agua_anual`) y **Media diaria** (`media_diaria`). El total de hoy es el chip del gráfico.
  - Cada tarjeta usa la unidad y los decimales de su entidad (`L` sin decimales a partir de 100 L; `m³` con 2 decimales), abre el diálogo de entidad al pulsarla y se oculta la fila completa si no existe ninguna de esas entidades.
  - El historial solo se consulta al desplegar la sección y se reutiliza durante 5 minutos; el valor actual del sensor se añade al final de la curva entre refrescos.
  - Usa por defecto `sensor.agua_diaria` (un `utility_meter` diario); si no existe, toma automáticamente `consumo_hoy` de la integración.
- **Banners de avisos de la integración**: errores en rojo (código de error) y avisos en ámbar (sal baja, agotamiento próximo, consumo excesivo, monitor de flujo, mantenimiento), con etiquetas por cada aviso activo. Si el equipo está sin conexión se muestra un banner rojo con la última actualización correcta.
- **Sección Equipo**: estado de recarga (Ninguna / Programada / Regenerando), posición de la válvula (Servicio, Llenado, Salmuera, Lavado, Enjuague), próxima recarga (cuenta atrás y fecha/hora), hora de recarga (con el máximo de días), flujo actual y última actualización (con hora absoluta y tiempo relativo). Durante una regeneración aparece un aviso con la hora de fin.
- **Sección Alimentación (enchufe inteligente)**:
  - Interruptor para encender o apagar el enchufe (`switch.turn_on` / `switch.turn_off`) con confirmación optimista.
  - Aviso cuando el enchufe está apagado recordando que el descalcificador no reporta datos.
  - Potencia instantánea (W) y energía total acumulada (kWh).
  - La tarjeta no depende de ninguna marca: usa las entidades `switch`, `sensor` de potencia y `sensor` de energía que configures (por defecto, las de un Shelly Plug S).
- **Secciones plegables** (Evolución, Equipo, Alimentación y Alertas):
  - Pulsa la cabecera de cualquier sección para plegarla o desplegarla; la preferencia inicial se elige en el editor o con `evolution_collapsed`, `equipment_collapsed`, `power_collapsed` y `alerts_collapsed`.
  - **El estado plegado/desplegado se recuerda por usuario y por vista**: cada tarjeta guarda su propio estado según su entidad de estado y la ruta de la vista actual, así que la misma tarjeta en dos vistas mantiene estados independientes (por ejemplo, una vista compacta con secciones plegadas y otra con todo desplegado). Se guarda en el perfil de Home Assistant (datos de frontend del usuario) con una caché local en el navegador, y se mantiene al refrescar, al cambiar de vista y entre el navegador y la app móvil. Si quieres que varias tarjetas o vistas compartan el mismo estado, dales la misma `storage_key`.
  - Al plegar, la cabecera mantiene un resumen en vivo: consumo de hoy en Evolución, estado del enchufe y potencia en Alimentación, y alertas activas/superadas en Alertas. En Equipo se muestran dos píldoras: el estado de la válvula (Servicio, Salmuera, Lavado…) y, con el icono de recarga, la próxima recarga (`Próx. 14 ene`, en ámbar cuando queda un día o menos) o `Regenerando` durante una regeneración. El estado «Ninguna» no se muestra.
  - Con las cuatro secciones plegadas la tarjeta queda en una vista compacta con cabecera, sal, métricas y barra de consumo.
- **Sección Alertas** con las cuatro alertas de umbral y los dos avisos de conectividad:
  - **Alerta consumo 1 y 2**: se superan cuando el consumo de hoy es **mayor** que el umbral.
  - **Alerta sal (nivel)**: se supera cuando el nivel de sal es **menor** que el umbral (%).
  - **Alerta sal (días)**: se supera cuando quedan **menos** días que el umbral.
  - **Aviso online / offline**: interruptores de notificación de recuperación o pérdida de conexión.
  - Cada alerta de umbral muestra su estado (Vigilando, Superado, En pausa, Sin datos), el valor actual del sensor y un deslizador que solo envía `input_number.set_value` al soltar.
  - Los interruptores (`input_boolean.turn_on` / `turn_off`) silencian la alerta para que Node-RED no notifique durante el mantenimiento; la tarjeta refleja el cambio al instante.
- **Ajustes en tiempo real**: los valores `min`, `max`, `step` y `unit_of_measurement` de los helpers se leen de Home Assistant; si faltan se usan los de la instalación de referencia. La unidad `litros` se muestra como `L` y `m3` como `m³`.
- **Entidades pulsables**: el indicador de sal, las métricas, las tarjetas de Equipo y Alimentación abren el diálogo estándar de entidad de Home Assistant (`hass-more-info`) con su historial. La píldora de estado de la cabecera es solo informativa.
- **Tolerancia a errores**: si una llamada a servicio falla, el estado pendiente se revierte y se muestra un banner rojo descartable con el error. Si una entidad no existe o está `unknown`/`unavailable`, su control se deshabilita y se muestra `—`.
- **Diseño responsive** con *container queries*: se adapta al ancho real de la tarjeta (no al de la ventana), desde ~300 px hasta tarjetas anchas (métricas, tiles y alertas pasan a 4 y 2 columnas).
- **Tema claro y oscuro** usando las variables de Home Assistant (`--primary-text-color`, `--ha-card-background`, etc.).
- **Editor visual** con grupos plegables, desplegable de dispositivo Ecowater, selector de entidades filtrado por dominio con la entidad detectada como ayuda, título/subtítulo, opciones de visibilidad y plegado inicial de secciones, y contador de entidades detectadas.
- **Accesibilidad**: roles ARIA en interruptores, sliders y barras de progreso, foco visible y soporte de `prefers-reduced-motion`.

## Instalación

### HACS (repositorio personalizado)

1. En Home Assistant, abre **HACS → ⋮ → Repositorios personalizados**.
2. Añade `https://github.com/figorr/ecowater-card` como **Lovelace** (Panel / Dashboard).
3. Busca **Ecowater Card**, instálala y recarga la interfaz.
4. Añade la tarjeta a tu dashboard (HACS registra el recurso automáticamente).

### Manual

1. Copia `dist/ecowater-card.js` (generado con `npm run build` o incluido en la carpeta del proyecto) a `/config/www/ecowater-card/`.
2. En **Ajustes → Paneles → Recursos**, añade:
   - URL: `/local/ecowater-card/ecowater-card.js?v=1`
   - Tipo: **JavaScript moderno (módulo)**
3. Recarga la interfaz (Ctrl/Cmd + Mayús + R).
4. Añade la tarjeta con `type: custom:ecowater-card`.

## Uso

Configuración mínima (usa todas las entidades por defecto):

```yaml
type: custom:ecowater-card
```

Ejemplo completo:

```yaml
type: custom:ecowater-card
# device: AC000WDEMO0001   # opcional: vacío = automático si solo hay un dispositivo Ecowater
title: Ecowater
subtitle: Descalcificador
show_subtitle: true
show_alerts: true
show_consumption: true
show_evolution: true
show_equipment: true
show_power: true
show_alert_settings: true
evolution_collapsed: false
equipment_collapsed: false
power_collapsed: false
alerts_collapsed: false
# storage_key: ""   # vacío = automático por tarjeta y vista; mismo valor = compartir estado
# language: auto   # auto | es | en | ca
entities:
  enchufe: switch.descalcificador
  # Opcional: sobrescribe cualquier entidad detectada o genérica (por ejemplo, con otra integración)
  consumo_hoy: sensor.mi_agua_consumida_hoy
  # ...cualquier otra clave de las tablas de entidades
```

### Opciones de configuración

| Clave | Tipo | Por defecto | Descripción |
| --- | --- | --- | --- |
| `language` | `string` | `auto` | Idioma de la tarjeta: `auto` (sigue a Home Assistant), `es`, `en` o `ca`. |
| `device` | `string` | vacío (automático) | Número de serie del dispositivo de la integración Ecowater Softener del que se leen las entidades (el mismo valor que guarda el desplegable del editor). Vacío: se usa el único dispositivo si solo hay uno; con varios hay que elegirlo. |
| `title` | `string` | `Ecowater` | Título de la cabecera. |
| `subtitle` | `string` | traducido (`Descalcificador`) | Subtítulo de la cabecera. |
| `show_subtitle` | `boolean` | `true` | Muestra u oculta el subtítulo. |
| `show_alerts` | `boolean` | `true` | Muestra u oculta los banners de avisos de la integración y de conexión. |
| `show_consumption` | `boolean` | `true` | Muestra u oculta la barra «Consumo de hoy» frente a la media y los umbrales. |
| `show_evolution` | `boolean` | `true` | Muestra u oculta la sección Evolución (gráfico de consumo acumulado de hoy). |
| `evolution_collapsed` | `boolean` | `false` | Si es `true`, la sección Evolución empieza plegada (la cabecera muestra el consumo de hoy). |
| `show_equipment` | `boolean` | `true` | Muestra u oculta la sección Equipo (recarga, válvula, flujo, actualización). |
| `equipment_collapsed` | `boolean` | `false` | Si es `true`, la sección Equipo empieza plegada (la cabecera muestra el estado de recarga). |
| `show_power` | `boolean` | `true` | Muestra u oculta la sección Alimentación (enchufe, potencia y energía). |
| `power_collapsed` | `boolean` | `false` | Si es `true`, la sección Alimentación empieza plegada (la cabecera muestra el estado del enchufe y la potencia). |
| `show_alert_settings` | `boolean` | `true` | Muestra u oculta la sección Alertas de Node-RED. |
| `alerts_collapsed` | `boolean` | `false` | Si es `true`, la sección Alertas empieza plegada (la cabecera muestra las alertas activas y superadas). |
| `storage_key` | `string` | vacío (automático) | Clave del estado recordado de secciones plegadas/desplegadas. Si se deja vacía, cada tarjeta recuerda su plegado según su entidad de estado (`estado`) y la ruta de la vista actual, de modo que la misma tarjeta en dos vistas es independiente. Escribe la misma clave en varias tarjetas o vistas si quieres que compartan el estado. |
| `entities` | `object` | `{}` | Sobrescribe cualquier entidad por su clave (ver tablas siguientes). |

## Entidades

Las **26 entidades de la integración** (secciones Estado y recarga, Sal, Agua —las cinco primeras— y Avisos de la integración) se detectan automáticamente en el dispositivo Ecowater seleccionado: la tarjeta lee los registros de dispositivos y entidades de Home Assistant y las empareja por su `translation_key`, con el sufijo del `unique_id` (`ecowater_<serial>_<clave>`) como respaldo. Por eso no importa cómo se llamen los `entity_id` ni si Home Assistant añade el prefijo del área (`sensor.garaje_agua_consumida_hoy`, `sensor.ecowater_ac000w_agua_consumida_hoy`, etc.). En las tablas siguientes, la columna «Entidad en la integración» indica el dominio y el `translation_key` que se busca.

Las otras **17 entidades** (contadores de agua, enchufe inteligente y helpers de Node-RED) tienen valores por defecto genéricos y editables. Todas las entidades, detectadas o genéricas, pueden sobrescribirse con `entities:` o desde el editor visual; la sobrescritura siempre tiene prioridad. El editor muestra cuántas de las 43 entidades se detectan con la configuración actual.

### Estado y recarga

| Clave | Entidad en la integración | Uso en la tarjeta |
| --- | --- | --- |
| `estado` | `sensor` · `status` | Píldora de estado de la cabecera (`online` / `offline`) |
| `ultima_actualizacion` | `sensor` · `last_api_call_successful` | Tarjeta «Actualizado» y banner sin conexión |
| `estado_recarga` | `sensor` · `recharge_status` | Tarjeta «Recarga» y estado Regenerando (`None` / `Scheduled` / `Recharging`) |
| `hora_recarga` | `sensor` · `recharge_time` | Tarjeta «Hora de recarga» |
| `proxima_recarga` | `sensor` · `next_recharge` | Aviso de próxima recarga, tarjeta «Próxima recarga» y resumen de Equipo |
| `dias_proxima_recarga` | `sensor` · `days_until_next_recharge` | Cuenta atrás de la próxima recarga |
| `max_dias` | `sensor` · `max_days_between_recharges` | Subtítulo «Máx. … días» de la tarjeta «Hora de recarga» |
| `valvula` | `sensor` · `valve_position` | Tarjeta «Válvula» (`service` / `fill` / `brine_slow_rinse` / `backwash` / `fast_rinse`) |
| `recarga_fin` | `sensor` · `recharge_end` | Hora de fin en el aviso de regeneración en curso |
| `recarga_restante` | `sensor` · `recharge_time_remaining` | Reserva para el tiempo restante de recarga |

### Sal

| Clave | Entidad en la integración | Uso en la tarjeta |
| --- | --- | --- |
| `nivel_sal` | `sensor` · `salt_level_percentage` | Indicador circular de sal y alerta de nivel |
| `dias_sal` | `sensor` · `days_until_out_of_salt` | Métrica «Días de sal» y alerta de días |
| `fecha_sal` | `sensor` · `out_of_salt_on` | Subtítulo «Hasta …» de la métrica de días de sal |
| `dias_recarga` | `sensor` · `days_since_recharge` | Métrica «Desde recarga» |
| `ultima_recarga` | `sensor` · `last_recharge_date` | Subtítulo «Última …» de la métrica de días desde la recarga |

En versiones de la integración sin `translation_key` en el registro, el respaldo usa el sufijo del `unique_id`: `out_of_salt_days` para `dias_sal`, `out_of_salt_date` para `fecha_sal`, `last_recharge_days` para `dias_recarga`, `water_use_today` para `consumo_hoy`, `water_use_avg_daily` para `media_diaria` y `capacity_remaining_percentage` para `capacidad_restante`.

### Agua

| Clave | Entidad en la integración / valor por defecto | Uso en la tarjeta |
| --- | --- | --- |
| `consumo_hoy` | `sensor` · `water_usage_today` | Métrica «Consumo hoy», barra vs media y alertas de consumo |
| `media_diaria` | `sensor` · `water_usage_daily_average` | Subtítulo «Media …», referencia de la barra y tarjeta «Media diaria» |
| `agua_disponible` | `sensor` · `water_available` | Métrica «Agua disponible» |
| `capacidad_restante` | `sensor` · `capacity_remaining` | Subtítulo «Capacidad …» de la métrica anterior |
| `flujo` | `sensor` · `current_water_flow` | Tarjeta «Flujo actual» |
| `evolucion` | `sensor.agua_diaria` | Historial del gráfico «Evolución» (sensor acumulado que reinicia cada día; si no existe se usa `consumo_hoy`) |
| `agua_semanal` | `sensor.agua_semanal` | Tarjeta «Semana» bajo el gráfico Evolución (consumo de la semana actual) |
| `agua_mensual` | `sensor.agua_mensual_m3` | Tarjeta «Mes» bajo el gráfico Evolución (consumo del mes actual, normalmente en m³) |
| `agua_anual` | `sensor.agua_anual_m3` | Tarjeta «Año» bajo el gráfico Evolución (consumo del año actual, normalmente en m³) |

### Alimentación (enchufe inteligente)

| Clave | Entidad por defecto | Uso en la tarjeta |
| --- | --- | --- |
| `enchufe` | `switch.descalcificador` | Interruptor del enchufe (`switch.turn_on` / `switch.turn_off`) y aviso de equipo sin alimentación |
| `potencia` | `sensor.descalcificador_power` | Tarjeta «Potencia» (W) |
| `energia` | `sensor.descalcificador_energy` | Tarjeta «Energía total» (kWh) |

### Avisos de la integración

| Clave | Entidad en la integración | Uso en la tarjeta |
| --- | --- | --- |
| `aviso_error` | `binary_sensor` · `error_code_alert` | Banner rojo «Código de error» |
| `aviso_sal_baja` | `binary_sensor` · `low_salt_alert` | Banner ámbar «Sal baja» |
| `aviso_agotamiento` | `binary_sensor` · `depletion_alert` | Banner ámbar «Agotamiento próximo» |
| `aviso_consumo` | `binary_sensor` · `excessive_water_use_alert` | Banner ámbar «Consumo excesivo» |
| `aviso_flujo` | `binary_sensor` · `flow_monitor_alert` | Banner ámbar «Monitor de flujo» |
| `aviso_mantenimiento` | `binary_sensor` · `service_reminder_alert` | Banner ámbar «Mantenimiento» |

### Alertas de Node-RED

Cada alerta de umbral combina un `input_number` (umbral) con un `input_boolean` (interruptor que la activa o la silencia). Los dos avisos de conectividad solo tienen interruptor.

| Clave | Entidad por defecto | Tipo | Uso en la tarjeta |
| --- | --- | --- | --- |
| `alerta_1_umbral` | `input_number.ecowater_alerta_1` | umbral (L) | Umbral de la alerta de consumo 1 (`input_number.set_value`) |
| `alerta_1` | `input_boolean.alerta_1` | interruptor | Activa o silencia la alerta de consumo 1 |
| `alerta_2_umbral` | `input_number.ecowater_alerta_2` | umbral (L) | Umbral de la alerta de consumo 2 (`input_number.set_value`) |
| `alerta_2` | `input_boolean.alerta_2` | interruptor | Activa o silencia la alerta de consumo 2 |
| `sal_nivel_umbral` | `input_number.alerta_sal_nivel` | umbral (%) | Umbral de la alerta de sal (nivel) |
| `sal_nivel_alerta` | `input_boolean.alerta_sal_nivel` | interruptor | Activa o silencia la alerta de sal (nivel) |
| `sal_dias_umbral` | `input_number.alerta_sal_dias` | umbral (días) | Umbral de la alerta de sal (días) |
| `sal_dias_alerta` | `input_boolean.alerta_sal_dias` | interruptor | Activa o silencia la alerta de sal (días) |
| `alerta_online` | `input_boolean.alerta_ecowater_online` | interruptor | Aviso al recuperar la conexión |
| `alerta_offline` | `input_boolean.alerta_ecowater_offline` | interruptor | Aviso al perder la conexión |

Rangos de respaldo si el helper no expone atributos (idénticos a los helpers de la instalación de referencia): alerta 1 y alerta 2 `0–1000 L` (paso `1`), alerta de sal (nivel) `0–50 %` (paso `1`) y alerta de sal (días) `0–90 d` (paso `1`). Si tus helpers usan otros límites, la tarjeta toma automáticamente los atributos `min`, `max` y `step` de Home Assistant.

#### Cómo se calculan las alertas

- **Consumo 1 / Consumo 2**: superada cuando `consumo_hoy` > umbral.
- **Sal (nivel)**: superada cuando `nivel_sal` < umbral.
- **Sal (días)**: superada cuando `dias_sal` < umbral.
- Si el interruptor está en `off`, la alerta queda **En pausa** y se muestra en gris; el umbral sigue siendo editable.
- Si falta el umbral o el sensor, la alerta queda **Sin datos**.
- La tarjeta solo muestra el estado de las alertas y permite cambiarlo; las notificaciones (móvil, Telegram, etc.) las siguen enviando tus flujos de Node-RED.

## Editor visual

El editor va incluido en el mismo `dist/ecowater-card.js`; no hay un fichero de editor aparte ni que registrar un segundo recurso.

- Se abre con el **lápiz de editar tarjeta** o al añadir la tarjeta desde **Añadir tarjeta → Ecowater Card** (el selector de tarjetas abre directamente la configuración visual).
- Si la edición se abre en modo YAML (por ejemplo, al crear una tarjeta manual con `type: custom:ecowater-card`), activa el **editor visual** con el conmutador de la cabecera del diálogo o desde el menú **⋮ → Editar en el editor visual**.
- **General**: idioma, **Dispositivo Ecowater** (desplegable con los dispositivos de la integración detectados en Home Assistant; «Automático» usa el único que haya), título, subtítulo, visibilidad del subtítulo y clave de estado recordado (opcional; vacía = automática por tarjeta y vista).
- **Apariencia**: mostrar avisos, barra de consumo, secciones Evolución, Equipo, Alimentación y Alertas, y una casilla por sección para que empiece plegada al abrir la tarjeta.
- **Estado y recarga**, **Sal**, **Agua**, **Alimentación (enchufe)**, **Avisos de la integración** y **Alertas de Node-RED**: un selector por cada una de las 43 entidades, filtrado por dominio (`sensor`, `switch`, `binary_sensor` o `input_*`). En las entidades de la integración el texto de ayuda muestra la entidad detectada en el dispositivo elegido («Detectada: sensor.…» o «No detectada en el dispositivo seleccionado»); en las genéricas mantiene «Por defecto: …». La entidad del gráfico (`evolucion`) y los totales de periodo (`agua_semanal`, `agua_mensual`, `agua_anual`) están en el grupo **Agua**.
- **Contador de entidades detectadas** con la configuración actual (por ejemplo, «43 de 43 entidades detectadas»).

Cada campo vacío usa la entidad detectada (o el valor por defecto genérico). Al elegir otra entidad se guarda en `entities:`; al vaciar el campo se elimina la sobrescritura y vuelve la detectada.

## Comportamiento

- **Dispositivo y entidades de la integración**: al cargarse, la tarjeta consulta una sola vez `config/device_registry/list`, `config/entity_registry/list` y `config/area_registry/list` (si la cuenta no es administradora recurre a `config/entity_registry/list_for_display` y a `hass.devices`/`hass.entities`). Localiza los dispositivos con identificador `("ecowater_softener", serial)`, elige el dispositivo (`device` en la configuración o el único que haya) y empareja cada entidad por `translation_key`, con el sufijo del `unique_id` como respaldo; el `entity_id` real da igual, tenga o no prefijo de área. Las sobrescrituras de `entities:` tienen prioridad sobre lo detectado. Si no hay dispositivo, hay varios sin elegir o el serial configurado no existe (y no hay sobrescrituras de la integración), la tarjeta muestra un aviso: «No se ha encontrado ningún dispositivo…», «Hay varios dispositivos Ecowater…» o «No se encuentra el dispositivo Ecowater "…"». Las entidades genéricas (enchufe, contadores, helpers) siguen funcionando aunque no se detecte la integración.
- **Estados del descalcificador**: se traducen desde `estado`, `estado_recarga` y `valvula`. `Online` → En línea; `Offline` → Sin conexión; `Recharging` (o una válvula en `fill`, `brine_slow_rinse`, `backwash` o `fast_rinse`) → Regenerando. Cualquier otro valor se muestra como Sin datos.
- **Deslizadores**: mientras arrastras no se llama a ningún servicio ni se vuelve a pintar la tarjeta; la etiqueta y la barra se actualizan directamente. Al soltar se envía un único `input_number.set_value` y el control queda deshabilitado hasta que Home Assistant confirma.
- **Confirmación optimista**: cada cambio (enchufe, interruptores de alerta, umbrales) se muestra de inmediato y se reconcilia cuando llega el nuevo estado. Si en 8 segundos no llega confirmación, la tarjeta vuelve al estado real.
- **Errores**: si el servicio devuelve error, se revierte el cambio pendiente y aparece un banner rojo durante 9 segundos (descartable con la ✕).
- **Enchufe apagado**: con `switch.descalcificador` en `off` la sección Alimentación muestra un aviso ámbar recordando que el descalcificador no reporta datos. El resto de lecturas se siguen mostrando si la integración las conserva.
- **Secciones plegables y estado recordado por vista**: las secciones Evolución, Equipo, Alimentación y Alertas se pliegan o despliegan pulsando cualquier punto de su cabecera (botón con `aria-expanded`). Cada cambio se guarda al instante en el perfil de Home Assistant del usuario (`frontend/set_user_data`) y en una caché de `localStorage` para aplicarlo sin parpadeo al recargar; al abrir la tarjeta se lee primero la caché local y después el perfil de Home Assistant (así el estado sigue al usuario entre el navegador y la app móvil).
  - **Clave automática (por defecto)**: `ecowater-card-sections:<entidad estado>:<ruta de la vista>`, por ejemplo `ecowater-card-sections:sensor.ecowater_ac000wdemo0001_status:/lovelace/descalcificador`. La misma tarjeta en dos vistas recuerda estados independientes y, al navegar entre vistas dentro de Home Assistant (evento `location-changed`), la tarjeta cambia a la clave de la nueva vista.
  - **Clave explícita (`storage_key`)**: `ecowater-card-sections:<storage_key>`; todas las tarjetas o vistas que usen la misma clave comparten el estado.
  - Orden de prioridad: último estado guardado por el usuario → `evolution_collapsed` / `equipment_collapsed` / `power_collapsed` / `alerts_collapsed` de la configuración → desplegadas. Si editas una de esas opciones en el editor o en el YAML, se descarta solo el estado recordado de esa sección y solo en la vista actual, para que el nuevo valor por defecto se aplique de inmediato. Si no hay perfil disponible (por ejemplo, sin conexión), se usa la caché local; si tampoco hay, se aplican los valores de configuración.
  - Evolución, Equipo y Alimentación muestran su resumen en la cabecera solo cuando están plegadas; Alertas muestra siempre los contadores.
- **Evolución (gráfico)**: la sección pide el historial de hoy a Home Assistant (`history/history_during_period`) solo cuando está desplegada; mientras tanto muestra «Cargando historial…». El resultado se cachea 5 minutos y se vuelve a pedir en segundo plano al caducar, sin dejar de mostrar la curva anterior; el valor actual del sensor se añade al final de la curva entre refrescos. La escala Y se ajusta automáticamente con tres marcas e incluye la media diaria; los umbrales de Alerta 1 y 2 se dibujan solo si caben en la escala. El eje X cubre el día completo (00:00–24:00). Si no hay historial para hoy se muestra un aviso discreto; si la consulta falla, un aviso ámbar que se reintenta pasados 5 minutos. El chip del total abre el diálogo de entidad de `evolucion`.
- **Totales del periodo (Evolución)**: debajo del gráfico se muestran las tarjetas Semana, Mes, Año y Media diaria con el valor de sus entidades (`agua_semanal`, `agua_mensual`, `agua_anual` y `media_diaria`), sin depender del historial: siguen visibles aunque el gráfico esté cargando o falle. Los litros se muestran sin decimales a partir de 100 L (y con 1 decimal por debajo) y los m³ con 2 decimales (3 por debajo de 1 m³). Si una entidad falta se muestra `—` deshabilitada; si no existe ninguna de las cuatro, la fila se oculta.
- **Avisos de la integración**: el código de error se muestra siempre por encima de los avisos. Los avisos se muestran aunque los interruptores de Node-RED estén en pausa: son estados del propio equipo, no alertas configuradas.
- **Más información**: las métricas, el indicador de sal y las tarjetas de Equipo y Alimentación emiten el evento `hass-more-info`, por lo que abren el diálogo estándar de entidad de Home Assistant. La píldora de estado de la cabecera es solo informativa: no abre entidad ni historial. Si una entidad no existe en `hass.states`, el botón correspondiente se muestra deshabilitado.
- **Actualización del tiempo relativo**: «hace 3 min» y el aviso de regeneración se refrescan cada 30 segundos.
- **Idioma**: `auto` sigue el idioma de Home Assistant (`hass.language` o `hass.locale.language`); si no es `es`, `en` o `ca`, se usa inglés.

## Desarrollo

Requisitos: Node.js 22.

```bash
npm install
npm run build        # genera dist/ecowater-card.js
npm run lint         # ESLint sobre src/
npm test             # tests unitarios de la lógica (node:test)
npm run watch        # build en modo vigilancia
node scripts/dev-server.mjs   # banco de pruebas en http://127.0.0.1:8765/dev/
```

El *harness* de `dev/` simula Home Assistant (`hass.states`, `callService`, `ha-icon`, `ha-form`, los registros de dispositivos/entidades/áreas con un dispositivo ficticio `AC000WDEMO0001` y sus entidades, el historial de `history/history_during_period` y los datos de usuario de frontend en `sessionStorage`) y carga el bundle de `dist/`, así que ejecuta `npm run build` antes de abrirlo. Parámetros de URL:

| Parámetro | Valores | Descripción |
| --- | --- | --- |
| `scenario` | `normal`, `high_use`, `low_salt`, `recharging`, `offline`, `plug_off`, `alarms`, `maintenance`, `unavailable`, `empty` | Estado simulado del descalcificador |
| `theme` | `light`, `dark` | Tema del harness |
| `lang` | `es`, `en`, `ca` | Idioma de Home Assistant |
| `w` | p. ej. `320`, `420`, `620` | Ancho de la tarjeta en píxeles |
| `collapsed` | `evolution,equipment,power,alerts` (lista separada por comas) | Secciones que empiezan plegadas |
| `history` | `ok`, `empty`, `error` | Simula el historial del gráfico Evolución (vacío o con error de Recorder) |
| `devices` | `0`, `1` (por defecto), `2` | Número de dispositivos Ecowater simulados en el registro (`AC000WDEMO0001`, `AC000WDEMO0002`) |
| `area_prefix` | `1` | Genera los `entity_id` con prefijo de área (`sensor.garaje_…`) en lugar del nombre del dispositivo |
| `device` | p. ej. `AC000WDEMO0002` | Dispositivo que se pasa en la configuración de la tarjeta |
| `view` | `card`, `editor` | Muestra la tarjeta o el editor visual |
| `fail` | `1` | Fuerza errores en las llamadas a servicio para probar el banner de error |

Ejemplos: `http://127.0.0.1:8765/dev/?scenario=low_salt&theme=dark&w=420`, `http://127.0.0.1:8765/dev/?view=editor&lang=en` o `http://127.0.0.1:8765/dev/?devices=2&view=editor`.

Utilidades:

- `node scripts/fetch-dev-icons.mjs` regenera `dev/icons.json` (rutas SVG de MDI usadas por el mock de `ha-icon`).
- `node scripts/dev-server.mjs [puerto]` sirve el proyecto en `127.0.0.1` (puerto 8765 por defecto).

### Estructura

```
src/
  ecowater-card.js              # tarjeta (render, eventos, acciones, registro)
  ecowater-card-editor.js       # editor visual con ha-form
  discovery.js                  # detección de dispositivos/entidades de la integración en los registros de HA
  entities.js                   # entidades por defecto/genéricas, mapa de la integración, alertas y grupos del editor
  logic.js                      # funciones puras (estados, umbrales, escala de consumo, serie del gráfico)
  format.js                     # formato de números, fechas, horas y tiempo relativo
  translations.js               # resolución de idioma y traducción (puro)
  i18n.js                       # carga los JSON y expone resolveLanguage / t
  translations/{es,en,ca}.json
  constants.js                  # versión, tiempos y umbrales de color
  styles.js                     # CSS de la tarjeta
dev/                            # harness de pruebas con Home Assistant simulado
tests/                          # tests unitarios (node:test)
scripts/                        # servidor de desarrollo, iconos, versión
docs/                           # capturas para README / HACS
```

### Integración con Home Assistant

La tarjeta detecta los dispositivos de la integración [figorr/homeassistant-ecowater-softener](https://github.com/figorr/homeassistant-ecowater-softener) en el registro de dispositivos de Home Assistant y resuelve sus entidades desde el registro de entidades; además usa el enchufe inteligente, el `utility_meter` diario `sensor.agua_diaria` y estos helpers de Home Assistant:

- `input_number.ecowater_alerta_1`, `input_number.ecowater_alerta_2`, `input_number.alerta_sal_nivel`, `input_number.alerta_sal_dias`
- `input_boolean.alerta_1`, `input_boolean.alerta_2`, `input_boolean.alerta_sal_nivel`, `input_boolean.alerta_sal_dias`
- `input_boolean.alerta_ecowater_online`, `input_boolean.alerta_ecowater_offline`

El gráfico «Evolución» necesita que el **recorder** de Home Assistant conserve el historial de hoy (es la configuración por defecto). No se necesita ninguna integración personalizada adicional en Home Assistant: todo son entidades estándar (`sensor`, `binary_sensor`, `switch`, `input_number`, `input_boolean`).

## Licencia

Apache-2.0. Consulta [LICENSE](LICENSE).
