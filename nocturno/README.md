# NOCTURNO — Leyendas del Camino

Juego de terror y supervivencia en 3D para el navegador y Android, en **primera y tercera persona**, con leyendas de Centroamérica: el Cadejo, la Llorona, la Siguanaba, el Sombrerón y el Chupacabras.
Solo tienes un **machete** y la **linterna del celular**. Las **iglesias y ermitas** son refugios: ahí las criaturas no entran.

## Historia · El Camino (escenario principal)
Tu carro se arruina en medio del monte y hay que caminar hasta el pueblo de San Martín. Antes de empezar eliges **Hombre o Mujer**: las leyendas no tratan igual a unos y a otras.

| Tramo | Leyenda | Regla |
|---|---|---|
| Carro averiado | — | Intermitentes, vapor del capó, bengala. Sin señal. |
| El rancho | El Sombrerón | Al hombre lo mata; a la mujer se la lleva. Solo cuida su rancho. |
| El cementerio | La Llorona | Si te atrapa, te lleva. El machete no la daña: solo la hace retroceder. |
| El río | La Siguanaba | Se baña de espaldas. Si te acercas o la alumbras, se voltea: devora al hombre y deja ir a la mujer. |
| La granja | El Chupacabras | Te deja sin sangre. Un machetazo lo hace retroceder. |
| Entrada del pueblo | El Cadejo | No ataca: te sigue. Si corres de regreso al monte, te pierdes y el recorrido vuelve a empezar junto al carro. |

Hay dos ermitas en el camino y una capilla en el cementerio para descansar. La meta es el atrio de la iglesia de San Martín.

El escenario se genera por código: bosque de pinos y encinos con musgo colgante (instanciado por tramos), pasto y helechos que mueve el viento, camino de tierra con charcos, río con reflejos de la luna, neblina baja, luciérnagas, cielo con luna y nubes, rancho de adobe con milpa, cementerio de piedra, granja con corral y pueblo empedrado con postes, cables y faroles.

Misiones extra: **Camposanto** (cementerio bajo tormenta), **Pabellón 13** (hospital) y **Osario** (catacumbas).

## Cómo jugar
Los módulos ES necesitan un servidor HTTP:

```bash
node nocturno/server/server.js      # sirve el juego y el cooperativo en el puerto 8080
# abre http://localhost:8080  (o la IP que muestra la consola, desde el celular)
```

**Teclado:** WASD moverse · ratón mirar · clic machetazo · Shift correr · Ctrl/C agacharse · Espacio saltar · F linterna del celular · V primera/tercera persona · Esc pausa.
**Táctil:** joystick a la izquierda (al empujarlo a fondo corres), arrastra a la derecha para mirar, y botones de machete, usar, saltar, agacharse, linterna, vista y pausa.

## Cooperativo en la misma Wi-Fi
Un jugador ejecuta `node nocturno/server/server.js` (también funciona en Android con Termux). Los demás abren la IP que muestra la consola y entran en **Cooperativo (Wi-Fi)**. El primero que se conecta es el anfitrión: él simula las criaturas y elige la misión.

## Android
- **APK:** el workflow de GitHub Actions «NOCTURNO · APK Android» compila `Nocturno.apk` (artefacto *Nocturno-APK*). El proyecto Capacitor está en `nocturno-android/`.
- **PWA:** desde el navegador del celular, «Agregar a pantalla de inicio».

## Modelos 3D propios
Si exportas modelos `.glb`, colócalos en `nocturno/models/` con el nombre de la criatura (`llorona.glb`, `cadejo.glb`, `siguanaba.glb`, `sombreron.glb`, `chupacabras.glb`). El juego los detecta, los escala y usa sus animaciones. Ver `models/LEEME.txt`.

## Técnica
- Three.js r170 incluido en `lib/` (licencia MIT). Sin otras dependencias.
- Texturas PBR, modelos y sonido generados por código.
- `js/camino.js` escenario de historia · `js/levels.js` misiones extra · `js/models.js` criaturas y utilería · `js/textures.js` texturas · `js/audio.js` audio 3D procedural · `js/net.js` cooperativo · `js/glb.js` modelos externos · `js/game.js` motor, IA, HUD y menús.
- Calidad gráfica **Baja** (automática en pantallas táctiles): menos vegetación, sin sombras de luna y sin bloom.
