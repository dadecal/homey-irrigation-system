PROJECT_STATUS.md

Sistema de Riego ESP32 + Homey

Estado del proyecto

Última actualización: 3 de octubre de 2026

⸻

Resumen ejecutivo

El proyecto dispone actualmente de un sistema Rama 2 operativo basado en una
app Homey nativa completa y un controlador ESP32 con ESPHome.

La Rama 1 basada en HomeyScripts queda congelada como rollback. La Rama 2 es la
generacion activa y usa ManagerSettings como fuente de verdad interna.

⸻

Estado general

Módulo	Estado
Arquitectura	✅ Finalizada
Firmware ESPHome	✅ Finalizado v1.0.6
Integración ESPHome ↔ Homey	✅ Finalizada
Motor de riego	✅ Finalizado
Cola de riego	✅ Finalizada
Recuperación de estado	✅ Finalizada
Watchdog	✅ Finalizado
Dispositivo “Sistema de Riego”	✅ Finalizado
Dispositivo “Riego Manual”	✅ Finalizado
Histórico de riego	✅ Finalizado
Sincronización sensores	✅ Finalizada
Persistencia	✅ Finalizada
Aplicación Homey nativa Rama 2	✅ Activa v2.0.23-dev
Scheduler	✅ Finalizado
Programador	✅ Finalizado
Rain Delay	✅ Finalizado
Meteorología	📋 Futuro
IA de optimización	📋 Futuro

⸻

Componentes existentes

Actualmente existen los siguientes componentes principales.

Firmware

ESP32 + ESPHome

Responsabilidad:

Hardware.

Estado:

✅ Firmware `1.0.10-dev` instalado por OTA como build de diagnostico. La
release `v2.0.24` publica el mismo cambio como firmware oficial `1.0.10`, sin
hacer OTA automaticamente.

La versión `1.0.1` introduce calibración de caudal por sector. S1 queda
provisionalmente en `990 pulsos/L` tras observar `72.76 L` en 5 minutos con el
factor anterior `396 pulsos/L`. S2-S6 conservan `396 pulsos/L` hasta medición
física propia. El contrato hardware sigue siendo `irrigation-hw-api@1.0.0`.

La versión `1.0.2` reduce la ventana de `pulse_counter` de `10s` a `1s` y
espera `1200ms` al cerrar una linea antes de calcular litros de ciclo. Esto
permite pruebas de calibracion cortas con recipientes pequenos sin perder
pulsos por quedar dentro de una ventana de publicacion demasiado larga.

La versión `1.0.3` calibra S3 a `286 pulsos/L` tras una prueba fisica con
`11 L` reales y `7.952 L` reportados con el factor anterior `396 pulsos/L`.

La versión `1.0.4` corrige la barrera local de tiempo maximo de rele activo:
el temporizador de seguridad pasa a ser un script cancelable/reiniciable por
linea. Asi una prueba manual corta no puede ser interrumpida por un temporizador
antiguo heredado de una activacion previa.

La versión `1.0.5` aplica provisionalmente la calibracion de S1
(`990 pulsos/L`) a los seis sectores y reduce falsos positivos de fuga
ignorando la deteccion durante `60s` despues del cierre de cualquier rele.

La versión `1.0.6` anade una barrera local de volumen maximo por sector: si un
riego supera `300 L` en una misma linea, el ESP32 registra
`irrigation.safety` y fuerza el cierre del rele como fuga probable.

La versión `1.0.7-dev` expone temporalmente en Homey el caudal instantaneo y
los pulsos totales por linea para diagnosticar lecturas `0 L` y posibles cruces
entre sector, caudalimetro y capability. No es release estable.

Prueba controlada del 2026-08-30: S1 activo no genero pulsos; S2 activo genero
pulsos simultaneos en L2, L3 y L6. Tras la mitigacion de fugas durante riego,
S2 siguio generando pulsos cruzados pero no disparo falsa incidencia de fuga.
En la misma prueba el ciclo manual `1 min` no cerro en plazo y se paro desde
Homey, pendiente de diagnostico app/motor.

La versión `1.0.8-dev` intento forzar `use_pcnt: false` para repetir la prueba
con contadores por interrupcion GPIO, pero tras OTA el ESP32 quedo accesible
solo por ping/OTA y no levanto API ni web server. Se descarta como build de
prueba operativo.

La versión `1.0.9-dev` vuelve a PCNT para recuperar API/web y mantener el
diagnostico con contadores visibles.

La versión `1.0.10` anade recuperacion local de conectividad WiFi para
redes mesh. El firmware deja `post_connect_roaming: true` explicito y, si el
RSSI queda por debajo de `-80 dBm` durante dos comprobaciones consecutivas de
5 minutos, recicla solo la interfaz WiFi (`wifi.disable` + `wifi.enable`) para
forzar una nueva asociacion al SSID y buscar un nodo mejor. No reinicia el
ESP32, no abre ni cierra reles y no modifica estado de riego. Este cambio nace
tras observar que, despues de un posible microcorte, el ESP32 podia quedar
asociado a un nodo mesh lejano con RSSI aproximado de `-91 dBm`, perdida de
paquetes y telemetria congelada hacia Homey.

Validacion fisica del 2026-09-05: los caudalimetros se han recableado a traves
de un modulo optoacoplador de 8 canales en modo NPN. La entrada del opto usa
COM a +5V y cada senal amarilla de caudalimetro a su canal `IN-0X`; la salida
del opto usa VCC a 3.3V del ESP32, GND comun y `OUT-0X` hacia el GPIO de cada
linea. Se detecto que el positivo de 3.3V de la salida del opto no estaba bien
conectado; al corregirlo, los LED del modulo se encendieron con intensidad
normal. Tambien se corrigio una polaridad invertida en L3, tras lo cual L3
volvio a generar pulsos.

Con el opto correctamente alimentado, una prueba secuencial corta de S1, S2 y
S4 conto solo en su linea correspondiente, sin reproducir el cruce anterior de
pulsos hacia L3/L6. Prueba posterior de S3/L3: L3 paso de 20 a 621 pulsos
durante una apertura breve. Queda pendiente conectar mangueras y validar L5 y
L6. Observacion importante: al cerrar el agua, los sensores Hall no siempre
vuelven a salida alta; pueden quedar en 0V si el rotor se detiene en posicion
activa. Por tanto, un LED del opto encendido en reposo no implica por si solo
flujo ni fuga; la senal valida es la conmutacion/avance de pulsos durante el
paso de agua.

⸻

Homey Scripts Rama 1

Irrigation.js

Estado:

✅ Estable / rollback

Responsabilidad:

Motor del sistema.

⸻

IrrigationStatus.js

Estado:

✅ Estable

Responsabilidad:

Sincronización de sensores.

⸻

IrrigationHistory.js

Estado:

✅ Estable

Responsabilidad:

Proyección del histórico.

⸻

Aplicación Homey nativa Rama 2

Estado:

✅ Build de diagnostico `2.0.23-dev` instalada sin release formal. Homey exige
manifest numerico y muestra `2.0.23`; `/release.appVersion` y `package.json`
identifican la build instalada como `2.0.23-dev`. La ultima release estable sigue siendo
`homeyAppV2@2.0.18`.

Incidencia operativa del 2026-10-03: durante la depuracion se uso una
instalacion limpia de la app v2, que elimino los devices nativos y los ajustes
internos de la app. Los devices se recrearon mediante sesion de usuario Homey:
`Sistema de Riego v2` `a5a22794-1a8b-4e21-82b1-c8cd09c4f873`,
`Riego Manual v2` `ee48d94f-7704-4dd5-bedc-63ea02f138a7` e
`Historico de Riego v2` `fcf18422-6368-4101-866c-971c9bce976a`. Todos los
servicios Rama 2 quedaron restaurados en `ACTIVE_COMPAT`, motor `IDLE`, sector
`0`, RAW disponible y seis reles apagados. El programador automatico quedo
desactivado con duraciones a `0` porque la configuracion previa no estaba
disponible en documentacion local; debe reconfigurarse desde settings antes de
volver a programar riegos automaticos.

Comprobacion de recuperacion de estadisticas tras la incidencia: los settings
actuales de la app solo conservan `appStateV2`, `migrationControlV2`, `id` y
`uri`; `appStateV2.history.lastProjection=null`, `lastProjectedEventId=null` y
`appStateV2.engine.history` esta vacio. Homey Insights lista logs del nuevo
`Historico de Riego v2`, pero no expone valores antiguos del device eliminado.
No se ha encontrado una fuente local fiable para reconstruir la estadistica
historica destruida por la instalacion limpia.

Release `v2.0.25`: Recovery avisa al recuperar cortes breves observados por
Health y evita duplicar el aviso. Mantiene el firmware compatible `1.0.10`.

La release `v2.0.24` se instalo como actualizacion sin restaurar el backup.
`Historico de Riego v2` deja de tratar
`Duracion acumulada`, `Litros acumulados` y `Numero de riegos` como estadistica
absoluta. El contador se retira. Las dos capabilities numericas se conservan
por compatibilidad interna, pero pasan a mostrarse como `Duracion total ultimo
programa` y `Litros totales ultimo programa`: suman los sectores consecutivos
de la ultima ejecucion programada. `Ultima duracion` y `Ultimos litros` siguen
siendo la ultima ejecucion de sector.

Release activa:

`v2.0.11` mantiene la separacion tecnica de Rama 2 respecto a Rama 1. La app ya
no referencia codigo, artefactos ni Variables Logic V1 como fallback: el motor
nativo, Health, History, Recovery, el device manual v2 y la proyeccion de
sistema usan `appStateV2` y devices nativos. `StatusSyncService` queda retirado.
La release corrige la recuperacion ante perdida de ESPHome Controller/RAW
durante un riego: conserva la cola pendiente, deja el motor en recuperacion
asistida y permite reanudar o cancelar desde la pagina de configuracion.
Tambien envia notificaciones Homey para incidencias accionables de salud,
ademas del trigger `health_transition`. La release incluye de nuevo el binario
ESP32 compatible
`riego-esp32-1.0.0.ota.bin`, sin cambios de firmware. Los devices V1
`Riego manual`, `Sistema de Riego` e `Historico de Riego` ya fueron eliminados
de Homey; los Flows V1/deshabilitados de riego tambien han sido eliminados.
Permanecen solo los tres devices v2 en la zona `Riego` y los cuatro Flows v2
activos de notificacion. Homey Pro confirma `com.dadecal.irrigation.v2`
`version=2.0.11`, `enabled=true`, `state=running`.

`v2.0.12` corrige el caso observado el 25 de agosto de 2026 en el que ESPHome
Controller estaba disponible para lectura pero rechazaba comandos con
`Cannot send command: client not connected` justo al iniciar el programa. El
motor vuelve a `IDLE` sin marcar la fecha como regada, el scheduler aplaza el
arranque, notifica la incidencia y solicita a `RecoveryService` un reinicio
seguro de ESPHome Controller con motor en reposo y reles apagados. Release
generada e instalada desde `dist/releases/v2.0.12`, con artefacto Homey v2.0.12
y binario ESP32 compatible sin cambios. Homey Pro confirma
`com.dadecal.irrigation.v2` `version=2.0.12`, `enabled=true`, `state=running`;
tras la instalacion el motor queda `IDLE`, sector `0`, cola `0`, sin
interrupcion y sin reles activos.

`v2.0.14` corrige la captura de litros al cerrar un sector. ESPHome publica el
total final de `Litros ciclo actual` en `on_turn_off`; por tanto, el motor
nativo apaga primero el rele, espera la publicacion final y solo despues lee
litros, persiste historico y emite el evento de fin de sector. Esta release
repara el caso observado el 26 de agosto de 2026: S1 manual de 5 minutos habia
regado correctamente y el RAW mostraba `72.76 L`, pero el historico se habia
guardado con `0 L` por leer antes del cierre efectivo. Tambien reconcilia las
capacidades acumuladas del historico nativo desde la ultima proyeccion
persistida en `appStateV2`, evitando que una reparacion parcial deje litros,
conteo o duracion acumulada desfasados.

`v2.0.15` es una release de sistema sin cambios de app: mantiene
`homeyAppV2@2.0.14` e instala firmware ESP32 `1.0.1`. La OTA se completa
correctamente contra `192.168.2.7`; Homey confirma el dispositivo RAW `Riego`
disponible, firmware `1.0.1`, contrato `irrigation-hw-api@1.0.0` y seis reles
apagados.

`v2.0.16` instala `homeyAppV2@2.0.15` y firmware ESP32 `1.0.2`. La app solicita
`RecoveryService` tambien ante fallos de arranque manual por
`CONTROLLER_COMMAND_UNAVAILABLE`, siempre con motor en reposo y reles apagados,
y espera `2000ms` tras apagar el rele antes de leer litros finales. El firmware
publica pulsos cada `1s` y espera `1200ms` antes de calcular litros en
`on_turn_off`. Release generada en `dist/releases/v2.0.16`; app instalada desde
artefacto exacto y OTA aplicada desde el binario registrado. ESPHome logs
confirman build `2026-08-27 20:23:46 +0200` y reinicio por `esphome.ota`;
Homey confirma RAW disponible, contrato hardware correcto y seis reles apagados.

`v2.0.17` instala `homeyAppV2@2.0.16` y mantiene firmware ESP32 `1.0.2`. Corrige
la carrera observada en pruebas cortas de calibracion: despues de apagar el
rele, si la primera lectura de litros finales sigue siendo `0`, el motor
reintenta durante una ventana corta antes de persistir historico y emitir el
evento de fin de sector. El firmware ya publicaba correctamente el consumo; la
app podia leer antes de que Homey expusiera la actualizacion recibida desde
ESPHome Controller.

`v2.0.18` mantiene `homeyAppV2@2.0.16` e instala firmware ESP32 `1.0.3`. El
unico cambio funcional es la calibracion de S3 a `286 pulsos/L`, calculada con
la medida fisica `11 L reales / 7.952 L reportados`.

`v2.0.19` mantiene `homeyAppV2@2.0.16` e instala firmware ESP32 `1.0.4`.
Corrige falsos disparos `irrigation.safety` durante pruebas manuales cortas:
la proteccion local de `35 min` se cancela al apagar el rele y se reinicia en
cada nuevo encendido.

`v2.0.20` mantiene `homeyAppV2@2.0.16` e instala firmware ESP32 `1.0.5`.
Aplica `990 pulsos/L` a S1-S6 y anade una ventana de gracia global de `60s`
tras cerrar cualquier rele antes de considerar fuga por caudal residual. Release
generada en `dist/releases/v2.0.20`; OTA instalada y validada en Homey.

`v2.0.21` mantiene `homeyAppV2@2.0.16` e instala firmware ESP32 `1.0.6`.
Anade un watchdog local de volumen por linea: mientras el rele esta activo,
el ESP32 calcula los litros del ciclo desde pulsos acumulados y fuerza el cierre
si se superan `300 L`, registrando una incidencia `irrigation.safety`.

`v2.0.22` instala `homeyAppV2@2.0.17` y mantiene firmware ESP32 `1.0.6`.
Corrige la duplicidad de incidencias en la cronologia de Homey: `HealthService`
ya no crea una notificacion directa si tambien emite `health_transition`; el
Flow `Riego - Aviso de incidencia hardware v2` queda como unico propietario de
la notificacion visible.

`v2.0.23` instala `homeyAppV2@2.0.18` y mantiene firmware ESP32 `1.0.6`.
Mejora el diagnostico de fugas/caudal con reles cerrados: si ESPHome publica
un evento reciente `Flow detected on line X while relay is off`,
`HealthService` usa esa linea explicita para la incidencia y registra tambien
la capability Homey activa, permitiendo detectar cruces entre linea ESPHome,
descriptor Homey y posible cableado/sensor. No resuelve por si solo los
sectores con `0 L`; deja trazabilidad para aislar el origen si se repite.

Cambio dev posterior, instalado en Homey sin release formal: `HealthService` agrupa las
notificaciones por incidencia raiz cuando el motor ya esta en
`ENGINE_STOP_UNCONFIRMED`. Asi una misma parada no confirmada no vuelve a
disparar `health_transition` cada vez que ESPHome Controller alterna entre
conectado y offline; el estado de Health se sigue persistiendo con los cambios
de conectividad para diagnostico.

Cambio dev posterior, instalado en Homey sin release formal: Health lee tambien la
interrupcion del motor nativo y, cuando queda en `READY_TO_RESUME`, sustituye
la incidencia de cierre no confirmado por `ENGINE_READY_TO_RESUME`. Esto
dispara el Flow de incidencia una sola vez con un mensaje accionable para
reanudar o cancelar desde la app si queda cola pendiente.

Responsabilidad:

* ofrecer la interfaz de configuración;
* persistir la configuración del programador;
* calcular el próximo riego;
* aplicar y cancelar Rain Delay;
* ejecutar Scheduler, Health, History, Recovery y motor nativo;
* mantener `StatusSyncService` retirado sin timer ni lecturas duplicadas;
* controlar relés exclusivamente desde `IrrigationEngineService` cuando
  `engine=ACTIVE_COMPAT`;
* registrar diagnostico operativo en `appStateV2`.

Estado activo: todos los servicios Rama 2 estan en `ACTIVE_COMPAT`.

⸻

Estado de la arquitectura

La arquitectura actual se considera cerrada.

No deben realizarse cambios estructurales salvo petición explícita.

Principios ya consolidados:

* Un único propietario del hardware.
* Persistencia antes que interfaz.
* Comunicación mediante eventos.
* Scripts desacoplados.
* Flows sin lógica.
* Variables Logic como compatibilidad/observabilidad legacy.
* ManagerSettings `appStateV2` como fuente de verdad interna de Rama 2.

⸻

Funcionalidades disponibles

Actualmente el sistema permite:

* iniciar un riego manual;
* detener un riego;
* controlar una cola de riego;
* registrar el consumo de agua;
* mantener un histórico persistente;
* monitorizar sensores;
* recuperar el estado del motor;
* detectar inconsistencias mediante watchdog;
* configurar hora, intervalo y duración de seis sectores;
* aplicar Rain Delay de 24, 48 o 72 horas y cancelarlo;
* calcular y mostrar el próximo riego;
* generar solicitudes versionadas de programa;
* ejecutar riegos desde el motor nativo Rama 2;
* bloquear arranques programados inseguros mediante preflight;
* diagnosticar decisiones con `/diagnostics/status`.

⸻

Funcionalidades pendientes

Queda pendiente monitorizar el primer riego programado completo tras la release
Rama 2 v2.0.2.

⸻

Mejoras futuras

No forman parte de la versión actual.

* Integración meteorológica.
* Ajuste automático de duración.
* Optimización estacional.
* IA de planificación.
* Predicción de consumo.
* Dashboard avanzado.
* Exportación de históricos.

⸻

Problemas conocidos

Tick del motor

El motor utiliza un tick periódico de un minuto.

Consecuencia:

Los riegos manuales de un minuto pueden reflejar su finalización en la interfaz con un retraso máximo aproximado de un minuto.

Esta limitación es conocida y aceptada.

No afecta al funcionamiento interno ni a la generación del histórico.

⸻

Device Capabilities

Los identificadores internos de Device Capabilities pueden cambiar al recrear un campo.

No asumir que son permanentes.

⸻

Próximo objetivo

El siguiente objetivo es la estabilización operativa de Rama 2:

* observar las primeras ejecuciones automáticas;
* confirmar próximo riego, histórico y recuperación tras reinicio;
* confirmar que el preflight no bloquea falsos positivos y registra los
  bloqueos reales.

Los programas múltiples y las integraciones meteorológicas permanecen como evoluciones futuras.

⸻

Antes de comenzar cualquier modificación

Leer obligatoriamente:

1. AGENTS.md
2. Architecture.md
3. DeveloperGuide.md
4. DataModel.md

⸻

Criterio de estabilidad

Se considera que el núcleo del sistema está estabilizado.

Las futuras modificaciones deben orientarse a ampliar funcionalidades manteniendo la arquitectura existente.

Cualquier propuesta que implique modificar el modelo de comunicación entre componentes deberá justificarse previamente y ser aprobada antes de su implementación.
