# NOCTURNO — Operación Réquiem

Juego de terror y supervivencia en 3D para el navegador, con vista en **primera y tercera persona** y misiones de estilo militar en lugares que dan miedo.

## Misiones
1. **Camposanto**: cementerio bajo la tormenta. Recupera las placas del Escuadrón Bravo, llega a la capilla y resiste hasta la extracción.
2. **Pabellón 13**: hospital abandonado sin luz. Activa 3 generadores (hacen ruido), llega al ascensor y defiende la posición.
3. **Osario**: catacumbas bajo la iglesia. Recupera los fragmentos del sello, colócalos en el altar, sobrevive al ritual y escapa.

## Cómo jugar
Los módulos ES necesitan un servidor HTTP (no funciona abriendo el archivo con doble clic):

```bash
cd nocturno
python3 -m http.server 8080      # o: npx serve .
# abre http://localhost:8080
```

Controles: WASD moverse · ratón mirar · clic izq. disparar · clic der. apuntar · Shift correr · Ctrl/C agacharse · Espacio saltar · **V primera/tercera persona** · F linterna · R recargar · 1/2/Q/rueda cambiar arma · E interactuar (mantener en generadores/altar) · Esc pausa.

## Qué lo hace dar miedo
- Iluminación dinámica: linterna con sombras en tiempo real, fluorescentes que parpadean, velas, bengalas, relámpagos, apagones.
- Audio 100 % procedural con sonido 3D (HRTF): gruñidos, gritos, susurros, pasos detrás de ti, latidos que aceleran con el miedo.
- Director de miedo: apariciones que se desvanecen bajo la linterna, criaturas que salen de las tumbas, emboscadas por la espalda, sustos de pantalla.
- Sistema de **cordura**: la oscuridad la drena; con poca cordura la imagen se distorsiona y aumentan las alucinaciones.
- Post-procesado cinematográfico: grano de película, viñeta, aberración cromática, bloom y tono ACES.

Incluye aviso de fotosensibilidad y la opción **“Reducir destellos y sustos visuales”** en Ajustes.

## Técnica
- Three.js r170 incluido localmente en `lib/` (licencia MIT en `lib/THREE_LICENSE`). Sin otras dependencias.
- Texturas PBR (color, normales, rugosidad), modelos y sonidos generados por código: no hay archivos de arte externos.
- `js/textures.js` texturas · `js/audio.js` audio · `js/models.js` modelos · `js/levels.js` escenarios y guion · `js/game.js` motor, IA (campo de flujo BFS), armas, HUD y menús.
