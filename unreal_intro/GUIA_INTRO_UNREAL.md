# NOCTURNO — Cinemática de intro en Unreal (guía paso a paso)

La intro se arma con tu propio nivel: el pickup "Dios es mi Guía", la terracería, los postes y el volcán. Así queda idéntica al juego y pasa sin corte a la primera persona.

---

## 0. Qué incluye esta carpeta

| Archivo | Para qué |
|---|---|
| `crear_intro_sequence.py` | Crea automáticamente el **Level Sequence** `SEQ_Intro` con 8 cámaras alrededor del pickup, el pickup llegando a tirones, los cortes y las marcas de diálogo |
| `GUIA_INTRO_UNREAL.md` | Esta guía: animaciones, humo, voz, reproducción y paso al juego |

## 1. Preparar el nivel (5 min)

1. **Pickup:** colócalo **donde debe quedar varado**, con su frente hacia el pueblo. En *Details → Tags* agrega `IntroTruck`.
   - Si el capó es una pieza aparte, mejor: lo animas al abrirse.
2. **Conductor (opcional, recomendado):** un *Skeletal Mesh Actor* con tu personaje, al lado de la puerta del piloto, con el tag `IntroDriver`.
3. **Humo:** un sistema Niagara de vapor blanco dentro del motor, con *Auto Activate* desactivado y el tag `IntroSmoke`.
4. **Bengala:** déjala apagada al inicio. Se enciende cuando él la tira (opcional) o ya está en el piso como en tus capturas.

## 2. Generar el Sequence

1. *Edit → Plugins*: activa **Python Editor Script Plugin** y **Sequencer Scripting**, y reinicia.
2. *Tools → Execute Python Script…* y elige `crear_intro_sequence.py`.
3. Abre `/Game/Cinematics/SEQ_Intro`. Vas a ver 8 cámaras `CAM_Intro_01…08`, la pista de cortes y el pickup animado.
4. **Ajusta encuadres:** selecciona cada cámara, pilota la vista (*Lock Viewport to Actor*) y corrige la llave. Las posiciones son aproximadas porque se calculan respecto al pickup.

> Si el script da error, copia el mensaje del *Output Log* y lo corregimos. Los nombres de la API cambian un poco entre versiones de Unreal.

## 3. Guion y tomas (32 s)

| # | Tiempo | Toma | Acción | Diálogo / sonido |
|---|---|---|---|---|
| 1 | 0–6 s | General alta, volcán humeante al fondo, neblina | El pickup viene por la terracería, el motor tose y da tirones | Motor ahogándose, grillos, ranchera bajita con estática en el radio |
| 2 | 6–10 s | Cabina, de cerca | Se apaga el tablero, golpea el timón | **"¡Ala gran puta, carro más cerote!"** |
| 3 | 10–13.5 s | Exterior, cámara baja | Se baja y tira la puerta | Portazo, grava |
| 4 | 13.5–17.5 s | Motor | Abre el capó; sale el humo con las intermitentes | Clic del capó, siseo de vapor, los grillos se callan |
| 5 | 17.5–21.5 s | Plano entero | Patea la llanta de cólera y camina hacia la palangana | **"Por culpa de esta mierda voy a tener que volar pata."** — golpe seco de la patada |
| 6 | 21.5–26 s | Atrás, la palangana | Saca el machete envuelto en un costal | Metal raspando, costal |
| 7 | 26–29 s | Manos | Saca el celular: **SIN SEÑAL** | **"Púchica… ni señal hay."** — clic de la linterna |
| 8 | 29–32 s | Subjetiva, a la altura de los ojos | Celular en la izquierda, machete en la derecha, el camino al frente | Viento, aullido lejano → **empieza el juego** |

Alternativas chapinas por si quieres variar: *"¡Chis, qué onda con esta chatarra!"*, *"Ya ni modo, a pata"*, *"Ay no, aquí espantan"*.

## 4. Animaciones del conductor

Con tu personaje en Humanoid (o retargeteado al Mannequin con **IK Retargeter**), descarga de Mixamo o usa las tuyas:

| Momento | Animación (buscar en Mixamo) |
|---|---|
| Manejando | *Driving* |
| Golpe al timón | *Angry* o *Frustrated* (solo parte superior: usa un *Layered blend* o recórtala) |
| Bajarse | *Exit Car* o *Getting Out Of Car* (si no está, *Standing Up* más un ajuste) |
| Abrir el capó | *Opening*, *Lifting* o *Push Up Object* |
| Patear el carro | *Kicking*, *Soccer Kick* o *Angry Kick* |
| Sacar el machete | *Picking Up* o *Pick Up Object* |
| Celular | *Texting* o *Looking At Phone* |

En el Sequencer: binding **IntroDriver → + Track → Animation**, y pones cada clip en su tiempo. Para que el machete y el celular vayan en la mano, usa **Attach** al socket `hand_r` / `hand_l` desde el segundo en que los toma.

## 5. Capó, humo, luces

- **Capó:** si es un componente aparte, agrégalo al Sequencer y anima su rotación de 0° a unos 70° entre 14.0 y 14.6 s.
- **Humo:** el script lo activa a los 14.6 s. Si no, en el binding de `IntroSmoke` agrega *Niagara System Track* (o *Activate*).
- **Intermitentes:** dos *Point Light* ámbar en las calaveras. Anima la intensidad 0 → 8 → 0 cada 0.6 s, o hazlo en un Blueprint con un *Timeline* en bucle.
- **Tablero:** baja la emisión del material del tablero a 0 a los 8 s (*Material Parameter Collection track*).
- **Post-proceso:** en cada CineCamera, viñeta de 0.4, algo de grano (*Film Grain*) y *Chromatic Aberration* bajita para el tono de terror.

## 6. Voz chapina

La voz es lo que más vende lo chapín:

1. Graba tú o un cuate con el celular, en un cuarto sin eco (con ropa colgada alrededor sirve). Varias tomas de cada frase.
2. Limpia el audio en **Audacity**: *Reducción de ruido* y *Normalizar* a −3 dB. Expórtalo en WAV de 48 kHz.
3. Importa los WAV a Unreal. En el Sequencer: **+ Track → Audio**, cada frase en su tiempo.
4. Subtítulos opcionales: crea un widget de texto y muéstralo con *Event Track* o con las marcas que dejó el script.

## 7. Reproducir la intro y pasar al juego

En el **Level Blueprint** (o en el GameMode):

```
Event BeginPlay
 └─ Get Player Controller → Disable Input
 └─ Create Level Sequence Player (Level Sequence = SEQ_Intro,
                                   Settings: Disable Movement Input ✔, Disable Look Input ✔, Hide Player ✔)
 └─ Play
 └─ Bind Event to On Finished  →  Custom Event "IntroTerminada"

Custom Event "IntroTerminada"
 └─ Get Player Controller → Enable Input
 └─ (Si usaste un conductor de intro) Destroy Actor IntroDriver
 └─ Teleport/Set Actor Transform del jugador = transform de CAM_Intro_08
 └─ Set View Target with Blend (Target = Player Pawn, Blend Time = 0.0)
 └─ Iniciar música/ambiente del juego y la misión 1
```

- **Saltar intro:** en el Player Controller, la tecla *Esc* o un toque en pantalla llama a `Sequence Player → Go To End and Stop`, y eso dispara *IntroTerminada*.
- **Corte invisible:** la toma 8 ya está a la altura de los ojos y mirando al camino. Si el jugador aparece exactamente ahí, la intro se funde con la primera persona sin que se note.

## 8. Notas sobre tus capturas

- El nivel se ve muy bien: el volcán humeante, los postes con cableado, la bengala roja y la neblina dan mucha identidad.
- **Machete:** en primera persona parece más un cuchillo o bayoneta. Un machete típico de campo guatemalteco es más **largo (unos 55–60 cm), ancho y con la punta ensanchada o curva**, con cachas de madera o plástico negro. Eso lo hace más reconocible.
- **Pantalla del celular:** en las capturas casi no se lee. Súbele un poco la emisión y agranda "SIN SEÑAL", la hora y la batería.
- **Mano del machete:** está bastante oscura comparada con la del celular. Una luz de relleno tenue que solo afecte al *viewmodel* (Lighting Channel 2) ayuda.
