# Muestras de bajo

## Repertorio

«Último tren», «Orilla de ámbar» y «Semáforo verde» son composiciones originales creadas para Epixodo. Las partituras están en `app/modules/bass/songs/catalog.ts`. «Vuelta en Mi» es el ejemplo de la [plantilla JSON v1](plantilla.json). La biblioteca sintetiza o reproduce cada nota con el mismo motor que el curso. No incluye grabaciones de canciones ajenas.

## Sonidos del instrumento

Los 21 MP3 provienen de [MIDI.js Soundfonts](https://github.com/gleitz/midi-js-soundfonts#readme), de Benjamin Gleitzman. Son renderizaciones de FluidR3 GM de Frank Wen. El proyecto de origen distribuye el banco Fluid con [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Se incluye también [el aviso MIT del repositorio](LICENSE.txt).

Los archivos conservan los bytes originales. Se acortaron los nombres para indicar el ataque y la nota. Para cada carpeta se tomaron E1, A1, D2, G2, C3, E3 y G3 de [FluidR3_GM](https://github.com/gleitz/midi-js-soundfonts/tree/gh-pages/FluidR3_GM).

| Prefijo local | Carpeta de origen |
| --- | --- |
| finger | electric_bass_finger-mp3 |
| pick | electric_bass_pick-mp3 |
| slap | slap_bass_1-mp3 |

Al reproducir, Epixodo compensa el comienzo del ataque y la desviación de afinación, transpone hasta la nota pedida y da forma a la envolvente. Los sonidos cálido y funk aplican filtros a la muestra de dedos. El clic y la batería se generan localmente.

## Banda virtual

Los arreglos de rock, blues, pop, funk y reggae son originales de Epixodo. Las progresiones y los patrones de cada instrumento están en `app/modules/bass/band.ts`. Web Audio genera la batería, la guitarra rítmica, el teclado y el bajo libre con osciladores, envolventes y ruido filtrado. La banda libre funciona sin grabaciones ni descargas de terceros. Al escuchar un ejercicio se conserva su bajo de referencia con las muestras indicadas arriba.
