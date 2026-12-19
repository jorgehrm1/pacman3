# NOCTURNO — Contexto completo para continuar en otra conversación

> **Cómo usar este archivo:** en la nueva conversación (por ejemplo en Claude Code en tu PC), pega este texto o dile a Claude: *"Lee `CONTEXTO_NOCTURNO.md` en la raíz del repo y continúa el proyecto desde ahí"*.

---

## 1. Quién soy y qué busco

- Soy estudiante de maestría en ciberseguridad y supervisor de ISP (planta interna y externa, enlaces, IP y video por fibra). Tengo una empresa de equipo de telecomunicaciones en Guatemala y hago páginas web como freelance.
- Quiero el **mejor juego de terror inmersivo** posible:
  - primera y tercera persona;
  - misiones de supervivencia "estilo Call of Duty" en lugares que dan miedo;
  - que cada escena cause pavor.
- **Prioridad número 1: la calidad de imagen y el realismo.** Los personajes y el carro actuales se ven "como figuras de Roblox". Quiero un nivel parecido a Call of Duty.
- Respóndeme siempre **en español**.

## 2. Estado actual

- **Repositorio:** `https://github.com/jorgehrm1/pacman3`
- **Rama de trabajo:** `claude/busy-fermat-e7sqqi`
- **Último commit:** `45c69aa` — "Manos realistas en primera persona y terreno más definido".
- **Juego web:** carpeta `nocturno/`. Three.js r170 (WebGL) local en `nocturno/lib/`, sin bundler, con import map.
- **App Android:** carpeta `nocturno-android/` (Capacitor). Workflow `.github/workflows/android-apk.yml` que genera el APK.
- La raíz del repo también tiene un proyecto C# antiguo (`Pacman3.csproj`, `Program.cs`…). No tiene que ver con el juego.

### Cómo correrlo en la PC

```powershell
cd pacman3\nocturno
python -m http.server 8765
# abrir http://localhost:8765 en Chrome
```

Co-op LAN: `node nocturno/server/server.js` (WebSocket). Los demás se conectan a la IP de la PC en el mismo Wi-Fi.

### Controles

| Acción | Tecla |
|---|---|
| Moverse | WASD |
| Correr | Shift |
| Agacharse | C/Ctrl |
| Machete | clic |
| Linterna del celular | F |
| Interactuar | E |
| Cambiar 1ª/3ª persona | V |

En el celular hay controles táctiles.

## 3. Diseño del juego (lo que ya está implementado)

### Reglas generales

- **Ambientación:** tonos verde-azulados en las sombras y ámbar cálido en las luces, no blanco y negro. El personaje alumbra con la **linterna del celular**.
- **El celular** muestra "SIN SEÑAL", la hora, la batería y estática cuando algo se acerca.
- **Única arma: un machete.**
  - Solo aturde a los espectros (Llorona, Siguanaba).
  - Hace retroceder al Chupacabras.
  - Para todo lo demás: **correr**.
- **Iglesias y ermitas = refugio** (zona santa donde las criaturas no entran).
- **Los monstruos son leyendas latinoamericanas** con aspecto sombrío. Se mueven **"lento y luego brusco"**: modos acechar → congelarse → embestida.
- **Los grillos se callan** cuando hay una amenaza cerca.
- **Elección de personaje:** Hombre o Mujer. Cambia el destino frente a algunas leyendas.
- **Co-op LAN** por Wi-Fi local.

### Historia principal: "El Camino"

El carro se descompone en el bosque a las 23:12, con luna llena. Caminas por la terracería hacia el pueblo **San Martín** (a unos 3 km).

| Tramo | Lugar | Leyenda | Comportamiento |
|---|---|---|---|
| 1 | Rancho de adobe | **El Sombrerón** | Mata a los hombres y se lleva a las mujeres |
| 2 | Cementerio general (tumbas de piedra) | **La Llorona** | Rapta |
| 3 | Río con puente de tablas | **La Siguanaba** | Se baña de espaldas; si te acercas o la alumbras se voltea. Devora a los hombres y deja ir a las mujeres |
| 4 | Granja (corral, cabras muertas) | **El Chupacabras** (2) | Desangra; el machete lo repele |
| 5 | Entrada del pueblo | **El Cadejo negro** | Solo te sigue. Si huyes de regreso al bosque, te pierdes y **la ruta se reinicia** (bucle) |
| Final | Iglesia colonial del pueblo | — | Llegar = sobrevivir |

Hay dos ermitas en el camino que sirven de refugio. Cada leyenda tiene su propio texto de muerte, según tu género.

### Misiones extra

- **I · Camposanto** (cementerio con tormenta).
- **II · Pabellón 13** (hospital sin electricidad).
- **III · Osario** (catacumbas con un Cadejo gigante).

### GDD "Leyendas del Camino": lo que falta

- [ ] **El Tronchador**: hombre con cabeza de toro en un tramo opcional (barranco o atajo). El machete no lo detiene.
- [ ] Pistas que se acumulan en cada vuelta del bucle.
- [ ] Chat de voz en el co-op LAN.
- [ ] Video de intro: el auto se daña, el personaje se baja, agarra el machete y empieza a caminar. Lo hago yo. El vehículo del juego ya no necesita trabajo.

## 4. Arquitectura del código web (`nocturno/js/`)

| Archivo | Contenido |
|---|---|
| `game.js` | Motor: render y post-proceso, jugador, IA, historia, HUD, menús, celular y viewmodel |
| `camino.js` | Escenario de la historia "El Camino" (terreno, bosque, rancho, cementerio, río, granja, pueblo, iglesia) |
| `levels.js` | Lista de misiones (`MISSIONS`) y las 3 misiones extra |
| `models.js` | Criaturas procedurales, soldado en 3ª persona, manos, machete y celular |
| `textures.js` | Texturas PBR procedurales en canvas (bosque, camino, corteza, adobe, teja, agua, follaje…) |
| `audio.js` | Audio 3D procedural (bosque, grillos, río, sustos) |
| `net.js` + `server/` | Co-op LAN por WebSocket |
| `glb.js` | Carga modelos `.glb` externos desde `nocturno/models/` |

### Datos técnicos clave

- **Post-proceso:**
  - cadena EffectComposer → Bloom → OutputPass → `HorrorShader`;
  - el shader hace el split-tone teal/ámbar, aberración, grano y viñeta;
  - tiene un uniform `sat`: cada nivel define `saturation` y los tonos cálidos conservan su color.
- **Colisiones y navegación:**
  - colisiones AABB con `world.box()`;
  - navegación con flow-field BFS en una rejilla de 1 m.
- **Enemigos:** `new Enemy(type, x, z, opts)` con opciones `home` (zona), `bather` (Siguanaba) y `follower` (Cadejo).
- **Etapas de la historia:**
  - etapas `pass` (avanza al cruzar una z) y `reach`;
  - funciones `updateStory` y `restartLoop`, y la tabla `FATES` con los textos de muerte.
- **Vegetación en camino.js:**
  - instancias por tramos de 30 m (con descarte por distancia) y viento en las puntas;
  - árboles con LOD simple;
  - musgo en la base de troncos y raíces (`mossyBase`);
  - raíces (`rootGeo`), hojarasca (`litterTex`), ramas y sombras de contacto (`aoTex`);
  - camino hundido con bermas;
  - textura del suelo con anti-repetición.
- **Manos en primera persona:** `makeHand('grip')` en la mano derecha y `makeHand('phone', true)` en la izquierda, dentro de `models.js`. Poses y golpe en `updateViewModel()` de `game.js`.
- **Calidad:** en el celular se usa calidad baja automática.
- **Modelos externos:** si pongo `llorona.glb`, `cadejo.glb`, `siguanaba.glb`, `sombreron.glb` o `chupacabras.glb` en `nocturno/models/`, el juego los detecta, los escala y usa sus animaciones.

## 5. Decisión tomada: pasar a Unity

La versión web queda como **prototipo jugable y documento de diseño** (historia, tiempos, sustos). El juego final se hará en **Unity**, para llegar al realismo tipo Call of Duty en PC y en Android.

### Plan acordado

1. Instalar **Unity Hub** y **Unity 6 LTS** con *Android Build Support* (OpenJDK, SDK y NDK) y *Windows Build Support*.
2. Crear un proyecto **Universal 3D (URP)**, por ejemplo `NocturnoUnity`. Sirve para PC y celular a la vez.
3. Claude escribe los scripts en C#. Yo monto las escenas en el editor y le paso capturas y errores. Los scripts:
   - jugador FPS/TPS: caminar, correr, agacharse, resistencia y cordura;
   - celular como linterna, con pantalla SIN SEÑAL, batería y estática;
   - machete: golpe, aturdimiento y empuje según la criatura;
   - IA de las leyendas (acechar → congelarse → embestir, zona "home", Siguanaba bañándose, Cadejo que sigue);
   - bucle de historia con etapas, reinicio por el Cadejo y textos de muerte por leyenda y género;
   - refugios en iglesias y ermitas;
   - grillos que se callan, audio 3D y post-proceso URP con viñeta, grano y split-tone;
   - co-op LAN con Netcode for GameObjects y Unity Transport;
   - después, el Tronchador, las pistas por vuelta y el chat de voz.
4. Mis modelos 3D (los estoy haciendo yo):
   - formato **FBX**, materiales **PBR** (Albedo, Normal y Mask: metallic/AO/roughness);
   - personajes de **50–80 mil triángulos** para PC, con **LOD1 y LOD2** para el celular;
   - texturas de 4K en PC y 2K en el celular;
   - esqueleto **Humanoid** para los que caminan en dos patas (Sombrerón, Llorona, Siguanaba, Tronchador) y **Generic** para el Cadejo y el Chupacabras;
   - animaciones: idle, walk, run, attack, death (y "bañarse" para la Siguanaba);
   - para la dirección de arte de los escenarios, ver la sección 6.

## 6. Dirección de arte (mis notas)

- **Assets modulares PBR.**
  - Corteza con *trim sheets*, y musgo y humedad en la base de los troncos.
  - Follaje con tarjetas *alpha test* y normales transferidas; viento solo en las puntas.
- **Composición del bosque:** alternar árboles altos con arbustos bajos, y poner raíces en el camino.
- **Paleta poco saturada** (verdes apagados, cafés húmedos, grises), para que resalten los **ojos, la sangre, la luz del celular y el machete**.
- **Atmósfera y luces:**
  - niebla de distancia;
  - oclusión ambiental en los contactos (bases de tumbas, raíces, ruedas con lodo);
  - luces puntuales frías y cálidas.
- **Escala:** métrica unificada y densidad de texel coherente.
- **Primera persona:**
  - mano izquierda con el celular (SIN SEÑAL, batería, 2:54 AM);
  - mano derecha con un machete oxidado;
  - las dos realistas y visibles.
- **Referencias:** calle de pueblo con casas de adobe y postes de luz; río con neblina; cementerio guatemalteco; granja con corral; carro varado con humo.

## 7. Reglas de trabajo para Claude

- Respóndeme en español.
- Los juegos deben ser originales. Las leyendas son folclore de dominio público.
- No crear pull requests salvo que yo lo pida.
- Mantener privada mi información personal.
