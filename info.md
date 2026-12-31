# Ecowater Card

Tarjeta de Home Assistant para **monitorizar y controlar un descalcificador Ecowater** mediante las entidades de la integración [figorr/homeassistant-ecowater-softener](https://github.com/figorr/homeassistant-ecowater-softener), sus avisos y las alertas gestionadas por Node-RED, con control del **enchufe inteligente** conectado al equipo.

> Diseñada y probada para la integración **[figorr/homeassistant-ecowater-softener](https://github.com/figorr/homeassistant-ecowater-softener)**. La tarjeta detecta automáticamente los dispositivos de esa integración en Home Assistant y resuelve sus entidades por el registro (funciona con `entity_id` con o sin prefijo de área); si hay varios dispositivos, se elige en el desplegable del editor o con `device:`. Con otras integraciones pueden faltar entidades: se pueden sobrescribir con `entities:` o desactivar las secciones que no apliquen.

<img src="https://raw.githubusercontent.com/figorr/ecowater-card/main/docs/preview-light.png" width="360" alt="Ecowater Card en tema claro"> <img src="https://raw.githubusercontent.com/figorr/ecowater-card/main/docs/preview-dark.png" width="360" alt="Ecowater Card en tema oscuro">

<img src="https://raw.githubusercontent.com/figorr/ecowater-card/main/docs/preview-low-salt.png" width="360" alt="Sal baja y alertas superadas"> <img src="https://raw.githubusercontent.com/figorr/ecowater-card/main/docs/preview-recharging.png" width="360" alt="Descalcificador regenerando">

<img src="https://raw.githubusercontent.com/figorr/ecowater-card/main/docs/preview-evolution.png" width="360" alt="Gráfico de evolución del consumo de hoy"> <img src="https://raw.githubusercontent.com/figorr/ecowater-card/main/docs/preview-evolution-tooltip.png" width="360" alt="Evolución con tooltip y umbrales de alerta">

<img src="https://raw.githubusercontent.com/figorr/ecowater-card/main/docs/preview-collapsed.png" width="360" alt="Tarjeta compacta con las secciones plegadas"> <img src="https://raw.githubusercontent.com/figorr/ecowater-card/main/docs/preview-collapsed-dark.png" width="360" alt="Secciones plegadas en tema oscuro">

## Incluye

- Detección automática del dispositivo Ecowater Softener (desplegable en el editor si hay varios) y de sus entidades por `translation_key`, sin `entity_id` ni número de serie escritos en la tarjeta; cualquier entidad se puede sobrescribir con `entities:`.
- Cabecera con título, subtítulo y estado del descalcificador (En línea, Regenerando, Sin conexión o Sin datos).
- Indicador circular de nivel de sal con porcentaje, días restantes y color según el nivel.
- Consumo de hoy frente a la media diaria, agua disponible, días de sal, días desde la recarga y aviso de la próxima recarga (con fecha, hora y cuenta atrás).
- Barra «Consumo de hoy» frente a la media con los umbrales de las alertas de consumo marcados.
- Sección Evolución plegable con el gráfico del consumo acumulado de hoy (00:00 → ahora), media diaria, umbrales de alerta, marcador «AHORA» y tooltip; sustituye a `apexcharts-card` y al `vertical-stack`. El historial solo se consulta al desplegarla.
- Bajo el gráfico, tarjetas con los totales del periodo actual (Semana, Mes, Año y Media diaria), configurables como entidades y pulsables para abrir su historial; sustituyen a la tarjeta de entidades «Consumos agua».
- Banners de avisos de la integración (código de error, sal baja, agotamiento, consumo excesivo, monitor de flujo y mantenimiento) y de equipo sin conexión.
- Sección Equipo: recarga, válvula, próxima recarga, hora de recarga (con máximo de días), flujo actual y última actualización; aviso con la hora de fin durante una regeneración.
- Sección Alimentación: interruptor del enchufe inteligente, potencia y energía total, con aviso si el enchufe está apagado.
- Sección Alertas: cuatro alertas de umbral con deslizador (consumo 1, consumo 2, sal por nivel y sal por días) y los avisos online/offline de Node-RED, con interruptores para silenciarlas durante el mantenimiento.
- Secciones Evolución, Equipo, Alimentación y Alertas plegables pulsando su cabecera, con un resumen en vivo cuando están plegadas (consumo de hoy, estado de la válvula y próxima recarga en dos píldoras, estado del enchufe y potencia, alertas activas y superadas).
- El estado plegado/desplegado se recuerda por usuario y por vista: la misma tarjeta en dos vistas mantiene estados independientes, se mantiene al refrescar y sigue al usuario entre el navegador y la app móvil.
- Opciones para que cada sección empiece plegada y obtener una vista compacta de la tarjeta.
- Entidades pulsables que abren el diálogo de Home Assistant con su historial (la píldora de estado de la cabecera es solo informativa).
- Confirmación optimista, reversión y aviso si una llamada a servicio falla.
- Editor visual, entidades configurables y traducciones en español, inglés y catalán.
- Tema claro/oscuro y diseño adaptable al ancho de la tarjeta.

## Instalación

1. Añade este repositorio como repositorio personalizado en HACS (categoría **Lovelace** / **Dashboard**).
2. Instala **Ecowater Card** y recarga Home Assistant.
3. Añade una tarjeta:

```yaml
type: custom:ecowater-card
```

Las 26 entidades de la integración [figorr/homeassistant-ecowater-softener](https://github.com/figorr/homeassistant-ecowater-softener) se detectan solas en el dispositivo elegido (o en el único que haya). Las otras 17 entidades (contadores de agua, enchufe inteligente y helpers de Node-RED) tienen valores por defecto genéricos; si tus IDs no coinciden (o cambias de enchufe), cámbialos desde el editor visual o con el mapa `entities:` de la configuración.

Consulta el [README completo](https://github.com/figorr/ecowater-card#readme) para ver todas las entidades, opciones y el banco de pruebas de desarrollo.
