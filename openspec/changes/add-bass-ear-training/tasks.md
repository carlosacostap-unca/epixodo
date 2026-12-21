## 1. Preguntas musicales

- [x] 1.1 Crear generador reproducible para las cinco modalidades. Validar rango de cuatro cuerdas, intervalos, patrones de cuatro pulsos y frases de dos a cinco notas con semillas conocidas.
- [x] 1.2 Construir opciones sin respuestas equivalentes y pistas por nivel. Verificar Mi1 a Si1, tríada de La invertida y una pregunta de ritmo con silencios.
- [x] 1.3 Separar preparación, escucha, respuesta y revisión. Comprobar que ni el diapasón ni las etiquetas accesibles revelen la respuesta durante la escucha.

## 2. Formas de respuesta

- [x] 2.1 Integrar opciones, diapasón, toques y teclado. Completar cinco preguntas sin permiso de micrófono y aceptar La1 en ambas posiciones equivalentes.
- [x] 2.2 Reutilizar la entrada limpia en respuesta instrumental. Probar una frase sintética que siga al ejemplo, ataques sostenidos y silencios sin incluir la referencia en el resultado.
- [x] 2.3 Distinguir errores musicales de lecturas inestables o ritmo sin calibrar. Probar pérdida de cable y cambio a respuesta manual sin fallo añadido.

## 3. Devolución

- [x] 3.1 Mostrar solución, comparación audible y resumen de la ronda. Probar que repetir, recibir pista, revelar y corregir generen un único desenlace por pregunta.
- [x] 3.2 Verificar con teclado y móvil el cierre, cambio de cuenta, audio bloqueado y ocultamiento. Confirmar que no se crean minutos ni informes del curso y documentar la práctica con auriculares.
- [x] 3.3 Actualizar la guía de Bajo y contrastar los escenarios de la especificación con las pruebas. Ejecutar `npm run test:bass`, `npm run lint`, `npm run build` y `openspec validate add-bass-ear-training --strict`. Registrar resultados y pruebas físicas pendientes.

## Verificación de los escenarios

- **Preguntas musicales.** [Las pruebas de Oído](../../../scripts/test-bass-ear.mjs) recorren 900 rondas reproducibles de los cinco modos y tres niveles. Comprueban posiciones en las cuatro cuerdas, rango Mi1–Sol3, opciones únicas, una quinta justa Mi1–Si1, La mayor con Do♯2 en el bajo, corcheas con silencios y frases de dos a cinco notas.
- **Escucha y respuesta.** Se inspeccionó el árbol de accesibilidad de Chromium durante el ejemplo. Las opciones y el diapasón aparecen al terminar. Se completaron cinco preguntas con teclado sin abrir ninguna entrada. En dos intentos de la misma pregunta se aceptaron La al aire y el traste 5 de Mi. Se probaron pantalla táctil emulada a 375 px, movimiento reducido y ataques mediante toque y barra espaciadora.
- **Llamada y respuesta.** Se usó el analizador real con una entrada sintética de tres notas tras el ejemplo. Se verificó que la cola del ejemplo queda fuera y un ataque sostenido se cuenta una sola vez. Ante pérdida de la entrada se pudo continuar manualmente sin registrar un fallo. Se probaron lecturas inestables, silencio y ritmo con y sin ajuste.
- **Ayudas y revisión.** La ronda de teclado produjo dos aciertos sin ayuda, uno asistido, un error y una omisión. La repetición, las pistas, el segundo intento y el repaso desde el resumen mantuvieron cinco resultados. Se probó la comparación audible de la solución con la respuesta.
- **Interrupción y privacidad.** Se probaron cierre de ronda, salida bloqueada, reintento, ocultamiento y cambio de cuenta simulado. La rutina quedó en pausa sin modificar el borrador, sin informes ni escrituras de práctica. La ronda se descartó al salir.
- **Validación.** Pasaron `npm run test:bass`, `npm run build` y `openspec validate add-bass-ear-training --strict`. `npm run lint` terminó sin errores y con nueve advertencias previas en archivos temporales de `output/playwright`.
- **Prueba física pendiente.** Con el bajo de cuatro cuerdas, Rocksmith o micrófono y auriculares, comprobar la claridad de las notas graves, el aislamiento del ejemplo y el ajuste de los ataques al pulso. Probar también en un teléfono real. La [guía de Bajo](../../../README.md#entrenamiento-auditivo) explica la preparación y las alternativas manuales.
