## 1. Reloj y presentación

- [x] 1.1 Exponer posición, duración, tempo efectivo y vuelta desde el transporte. Probar con reloj simulado que ocho corcheas a 60 BPM ocupan cuatro segundos.
- [x] 1.2 Proyectar cuatro cuerdas, trastes, silencios y próxima posición sobre la línea fija. Comprobar visualmente el primer Mi tras la cuenta y el cambio de cuerda a La.
- [x] 1.3 Integrar vista fija, continua, ampliada y pantalla completa. Verificar teclado, Escape, rechazo del navegador, movimiento reducido y acceso a Silenciar a 320 px.

## 2. Evaluación y repetición

- [x] 2.1 Compartir con el evaluador la resolución de ataques y publicar marcas provisionales. Contrastar nota tardía, altura incorrecta, omisión y dato incierto con el informe definitivo.
- [x] 2.2 Mostrar racha, texto y símbolos de corrección. Probar sin color y sin entrada que no se confunden guía y calificación.
- [x] 2.3 Implementar repaso automático voluntario por compás, límite de vueltas y pasos de 5 BPM. Probar 80 → 75 → 80, el piso de 40 y la conservación del informe y tramo originales.
- [x] 2.4 Cancelar animaciones y repeticiones pendientes ante pausa, cambio de tempo, fin de bloque o desconexión. Verificar que no haya reactivaciones ni tiempo duplicado.

## 3. Comprobación musical

- [x] 3.1 Medir veinte vueltas del ejemplo y simular pérdida de fotogramas y cambios de vista. Comprobar que el cursor vuelve al pulso correcto sin nuevos ataques de audio.
  - Con reloj simulado a 60 BPM se verificaron cuatro pulsos de entrada y veinte vueltas de ocho corcheas. Tras un salto de 0,96 a 12,25 segundos, el transporte mostró el pulso vigente de la cuarta vuelta sin emitir en ráfaga los ataques vencidos.
- [ ] 3.2 Contrastar en escritorio y móvil el ejemplo, la guía y una vuelta evaluada con Rocksmith. Documentar sincronía y alternativa de vista fija en README.
  - Chromium en escritorio y vista móvil de 320 px. Se verificaron Mi, silencio y La tras la cuenta, cambios de vista y velocidad durante el ejemplo, guía sin entrada, movimiento reducido, pausa, Escape, foco recuperado y alternativa ante rechazo de pantalla completa.
  - Con entrada sintética se verificaron calibración, devolución en vivo, silenciado, ocultamiento de la pestaña y recuperación de 80 BPM tras dos vueltas correctas a 75 BPM. El README explica cómo seguir la línea y usar la vista fija.
  - Se difirió la comparación con el cable Rocksmith físico a pedido del usuario.
- [x] 3.3 Actualizar la guía de Bajo y contrastar los escenarios de la especificación con las pruebas. Ejecutar `npm run test:bass`, `npm run lint`, `npm run build` y `openspec validate add-bass-scrolling-tablature --strict`. Registrar resultados y pruebas físicas pendientes.
  - Pasaron la suite de Bajo, la compilación y la validación estricta. ESLint terminó con 0 errores y 8 advertencias preexistentes en scripts locales de Playwright.
  - Las pruebas automatizadas contrastan correcciones provisionales y finales, aíslan el segundo compás sin sobrescribir el informe original y comprueban el piso de 40 BPM, el máximo de cinco vueltas y la cancelación de repeticiones.
