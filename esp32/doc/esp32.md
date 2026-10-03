Sistema de Riego ESP32 + Homey

ESPHome.md

Objetivo

Este documento describe el diseño hardware y firmware del controlador físico de riego basado en ESP32 y ESPHome.

Debe mantenerse sincronizado con el fichero riego.yaml.

El objetivo es que cualquier desarrollador pueda comprender la arquitectura hardware, modificar el firmware con seguridad y mantener la compatibilidad con Homey.

⸻

1. Arquitectura

El sistema está dividido en dos niveles claramente diferenciados.

Nivel Hardware

Implementado mediante un ESP32 ejecutando ESPHome.

Responsabilidades:

* Controlar las electroválvulas.
* Leer los sensores.
* Publicar entidades mediante la API nativa de ESPHome.

El ESP32 no implementa ninguna lógica de negocio.

⸻

Nivel Software

Implementado mediante Homey.

Responsabilidades:

* Motor de riego.
* Programación.
* Histórico.
* Estado.
* Automatizaciones.
* Interfaz de usuario.

El firmware nunca decide cuándo debe comenzar o finalizar un riego.

⸻

2. Plataforma hardware

Controlador

ESP32 NodeMCU DevKitC V2

Microcontrolador:

ESP32-WROOM

Comunicación utilizada:

* WiFi
* API nativa ESPHome

No se utilizan:

* Bluetooth
* MQTT
* Web Server

⸻

3. Alimentación

El sistema está alimentado mediante una fuente de 5V.

Elementos alimentados:

* ESP32
* Módulo de relés
* Sensores Hall
* DHT20

Los sensores Hall trabajan a 5V.
El DHT20 se alimenta desde 3.3V para mantener el bus I2C en niveles seguros
para el ESP32. La masa es común con la fuente de 5V.

Desde la validacion fisica del 2026-09-05, las senales de caudal pasan por un
modulo optoacoplador de 8 canales en modo NPN para aislar la salida de los
sensores de 5V de las entradas GPIO del ESP32. La entrada del opto usa COM a
+5V y cada senal amarilla de caudalimetro a su canal `IN-0X`. La salida usa VCC
a 3.3V del ESP32, GND comun y `OUT-0X` al GPIO de la linea. Es imprescindible
que el rail de 3.3V del lado de salida este bien conectado; una conexion
deficiente deja los LED debiles y puede producir lecturas intermitentes.

⸻

4. Electroválvulas

Número de sectores:

6

Cada sector dispone de un relé independiente.

El ESP32 permite activar cualquier combinación de relés.

La restricción de mantener un único sector activo simultáneamente pertenece exclusivamente al motor implementado en Homey (Irrigation.js).

⸻

5. Mapa de GPIO

Relés

Sector	Función	GPIO
S1	Relé sector 1	GPIO16
S2	Relé sector 2	GPIO17
S3	Relé sector 3	GPIO18
S4	Relé sector 4	GPIO19
S5	Relé sector 5	GPIO23
S6	Relé sector 6	GPIO13

⸻

Sensores de caudal

Sector	Función	GPIO
S1	Sensor Hall	GPIO14
S2	Sensor Hall	GPIO25
S3	Sensor Hall	GPIO26
S4	Sensor Hall	GPIO27
S5	Sensor Hall	GPIO32
S6	Sensor Hall	GPIO33

⸻

Sensor ambiental

Sensor	Función	GPIO
DHT20	Temperatura y humedad ambiente	I2C: SDA GPIO21, SCL GPIO22

⸻

Recomendaciones

Los GPIO utilizados han sido seleccionados para evitar conflictos con el proceso de arranque del ESP32.

No modificar la asignación salvo necesidad justificada.

Cualquier cambio deberá reflejarse simultáneamente en:

* riego.yaml
* documentación
* scripts Homey que dependan de dichas entidades

⸻

6. Sensores de caudal

Cada sector dispone de un sensor Hall independiente.

Modelo utilizado:

SWAWIS G3/4”

ESPHome utiliza el componente:

pulse_counter

Cada sensor publica:

* Caudal instantáneo (L/min)
* Litros acumulados durante el ciclo de riego

Los litros del ciclo constituyen la fuente de información utilizada posteriormente por IrrigationHistory.js.

Desde firmware `1.0.2`, `pulse_counter` publica cada `1s` para que los ciclos
manuales cortos usados en calibracion no pierdan pulsos por quedar dentro de
una ventana de actualizacion de 10 segundos. Al cerrar una linea, el firmware
espera `1200ms` antes de calcular el volumen final del ciclo, dejando margen
para que el contador publique el ultimo tramo.

Desde firmware `1.0.4`, la barrera local de tiempo máximo de relé activo se
ejecuta mediante un script cancelable/reiniciable por línea. El script se
arranca al encender el relé y se cancela al apagarlo, evitando que una prueba
manual corta deje un temporizador antiguo capaz de cortar una activación
posterior pocos segundos después.

Desde firmware `1.0.5`, la detección de fuga ignora caudal durante `60s`
después del cierre de cualquier relé. Esta ventana absorbe caudal residual,
presión remanente o pequeñas transferencias entre líneas durante pruebas
hidráulicas sin desactivar la detección sostenida de fugas.

Desde firmware `1.0.6`, cada línea ejecuta además un watchdog local de volumen
máximo por ciclo. Mientras el relé está activo, el firmware calcula los litros
desde los pulsos acumulados del caudalímetro y fuerza el cierre si supera
`300 L`. El evento se registra como `irrigation.safety` porque se considera
fuga probable o fallo hidráulico grave.

Nota de diagnostico fisico: al cerrar el agua, un caudalimetro Hall puede
quedar con la salida en nivel bajo si el rotor se detiene en la posicion activa
del iman. En el opto esto puede dejar el LED del canal encendido aunque no haya
flujo. No debe interpretarse como fuga por si solo; la evidencia de flujo es la
conmutacion y el avance de pulsos durante el paso de agua.

⸻

7. Calibración

Calibración utilizada:

Sector	Calibración
S1	990 pulsos/L
S2	990 pulsos/L
S3	990 pulsos/L
S4	990 pulsos/L
S5	990 pulsos/L
S6	990 pulsos/L

Desde firmware `1.0.5`, todos los sectores usan provisionalmente la calibración
medida en S1. La decisión se toma durante la puesta en agua porque las pruebas
de S2 y S4 también apuntan a lecturas excesivas con el factor base
`396 pulsos/L`. El valor `990 pulsos/L` equivale a dividir por 2.5 la lectura
previa basada en `396 pulsos/L`.

Fórmula de ajuste:

factor_nuevo = factor_actual * litros_reportados / litros_reales

Toda modificación del modelo de sensor o de la hidráulica requerirá
recalibración.

⸻

8. Sensor ambiental

El controlador incorpora un DHT20 de AZ-Delivery conectado por I2C.

Publica:

* Temperatura ambiente
* Humedad relativa

La temperatura ambiente se usa además para estimar la temperatura del chip
mediante `Temperatura Riego + temp_box_offset_c`. Esa estimación dispara la
protección térmica local del ESP32. La humedad tiene función informativa.

Conexión:

* VCC a 3.3V.
* GND a masa común.
* SDA a GPIO21.
* SCL a GPIO22.

En ESPHome se integra como `platform: aht10` con `variant: AHT20` y dirección
I2C `0x38`.

⸻

9. Temperatura del ESP32

ESPHome publica la temperatura interna del microcontrolador.

Se utiliza para:

* monitorización
* diagnóstico
* detección de posibles problemas térmicos

No genera ninguna acción automática.

⸻

10. Watchdog y supervisión

ESPHome publica:

* Estado de conexión
* Watchdog
* Estado del firmware
* Versión del firmware
* Contrato hardware publicado

Homey únicamente refleja dicha información.

Las acciones de recuperación pertenecen al motor Irrigation.js.

⸻

11. Recuperación WiFi mesh

Desde firmware `1.0.10`, el ESP32 incluye una mitigacion local para redes
WiFi mesh en las que el equipo puede quedar asociado a un nodo lejano tras un
microcorte electrico o una reconvergencia de la malla.

Configuracion aplicada:

* `power_save_mode: none`;
* `post_connect_roaming: true`;
* umbral de RSSI bajo: `-80 dBm`;
* comprobacion cada `5 min`;
* accion tras `2` comprobaciones consecutivas por debajo del umbral.

Cuando se cumple esa condicion, el firmware registra el evento con tag
`wifi.roaming` y recicla solo la interfaz WiFi mediante `wifi.disable` seguido
de `wifi.enable`. No reinicia el ESP32, no modifica reles, no altera contadores
de riego y no sustituye al mecanismo de recuperacion de Homey.

La intencion es diferenciar dos fallos:

* ESPHome Controller caido o no disponible en Homey, que sigue siendo
  responsabilidad de `RecoveryService`;
* ESP32 vivo pero asociado a un nodo mesh con mala senal, que debe intentar
  recuperar enlace localmente antes de que Homey tenga que intervenir.

Evidencia que motivo el cambio: el ESP32 respondia a API/web pero con RSSI
aproximado de `-91 dBm`, perdida de paquetes y telemetria congelada hacia
Homey. Tras reiniciar el ESP32, el RSSI paso a unos `-53 dBm`, indicando una
asociacion mejor dentro de la misma red.

⸻

12. Detección de fugas

ESPHome detecta flujo cuando ningún relé está activo.

Publica:

Fuga detectada

Desde firmware `1.0.5`, el detector ignora caudal durante `60s` después de
cerrar cualquier relé para evitar falsos positivos por caudal residual o
presión remanente. Pasada esa ventana, una fuga sostenida vuelve a publicarse
como incidencia.

Actualmente Homey informa del evento.

En versiones futuras podrá:

* generar alarmas
* enviar notificaciones
* bloquear nuevos riegos

⸻

13. Límite máximo de volumen por sector

ESPHome aplica una barrera física local independiente de Homey:

* máximo por sector y ciclo: `300 L`;
* comprobación mientras el relé permanece activo;
* cálculo basado en `total_pulses - cycle_start_pulses`;
* cierre forzado del relé si se supera el umbral;
* registro `ERROR` con tag `irrigation.safety`.

Esta protección no decide cuándo regar ni sustituye al motor. Su única función
es cerrar la electroválvula ante una condición física anómala.

⸻

14. Integración con Homey

La comunicación utiliza la integración oficial de ESPHome.

No existe código específico de comunicación.

El dispositivo aparece automáticamente en Homey como:

Riego

Este dispositivo representa exclusivamente el hardware.

⸻

14. Entidades publicadas

El dispositivo ESPHome publica:

Relés

* Sector 1
* Sector 2
* Sector 3
* Sector 4
* Sector 5
* Sector 6

⸻

Sensores de caudal

* Litros ciclo S1
* Litros ciclo S2
* Litros ciclo S3
* Litros ciclo S4
* Litros ciclo S5
* Litros ciclo S6

⸻

Sensores ambientales

* Temperatura ambiente
* Humedad ambiente
* Temperatura ESP32

⸻

Estado

* Conectividad
* Watchdog
* Fuga detectada
* ESP Firmware Version
* ESP Hardware Contract

⸻

14. Utilización desde Homey

Irrigation.js

Puede:

* activar relés
* desactivar relés
* leer litros del ciclo

No debe acceder al resto de sensores.

⸻

IrrigationStatus.js

Lee:

* temperatura
* humedad
* watchdog
* fuga
* estado conexión
* temperatura ESP32

Nunca modifica ninguna entidad del ESP32.

⸻

IrrigationHistory.js

Normalmente trabaja exclusivamente con los eventos persistidos.

Sólo utiliza los litros del ciclo como mecanismo de respaldo cuando un evento histórico no contiene dicha información.

⸻

15. Restricciones de diseño

El firmware ESPHome debe permanecer completamente libre de lógica de negocio.

No implementar:

* programación horaria
* secuencias
* colas
* histórico
* planificación
* decisiones automáticas

Toda la inteligencia del sistema pertenece a Homey.

⸻

16. Compatibilidad

Antes de modificar riego.yaml comprobar siempre:

* que no cambian los nombres de las entidades;
* que las Device Capabilities siguen siendo válidas;
* que Irrigation.js continúa encontrando los relés;
* que IrrigationStatus.js sigue leyendo correctamente los sensores;
* que IrrigationHistory.js continúa encontrando los litros por ciclo.

Si cambia cualquier identificador publicado por ESPHome deberán actualizarse simultáneamente los scripts Homey.

El firmware publica `ESP Hardware Contract` en formato
`irrigation-hw-api@<version>`. La app Homey y los HomeyScripts deben comprobar
ese contrato por rango de compatibilidad. No se debe exigir que la versión del
firmware coincida con la versión de la app o de los scripts.

⸻

17. Principios de diseño

El firmware actúa exclusivamente como controlador de hardware.

Homey actúa como controlador del sistema.

La separación entre ambos niveles constituye una decisión arquitectónica deliberada y no debe romperse.

Nunca trasladar lógica del motor al firmware.

Nunca duplicar decisiones entre ESPHome y Homey.

El firmware debe permanecer simple, determinista y fácilmente sustituible por otro controlador físico sin modificar la lógica de negocio del sistema.
