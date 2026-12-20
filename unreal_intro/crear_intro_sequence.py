# -*- coding: utf-8 -*-
"""
NOCTURNO - Generador automático de la cinemática de intro (Unreal Engine 5, Python del editor)

Qué hace:
  - Crea el Level Sequence  /Game/Cinematics/SEQ_Intro  (30 fps, ~32 s).
  - Mueve el pickup ("Dios es mi Guía") por la terracería con tirones hasta que se apaga.
  - Crea 8 CineCameraActors colocados ALREDEDOR DEL PICKUP (relativos a su posición y orientación)
    y una pista de cortes de cámara con el guion chapín.
  - Agrega (si existen) el personaje de la intro y los efectos de humo para que sólo tengas que
    poner las animaciones encima.

Antes de ejecutarlo (en tu nivel del camino):
  1. Selecciona el pickup en el nivel -> Details -> Tags -> agrega:  IntroTruck
     (debe estar en el punto EXACTO donde quieres que quede varado; su eje X = hacia adelante)
  2. (Opcional) Coloca el personaje de la intro (Skeletal Mesh Actor) junto a la puerta del conductor
     con el tag  IntroDriver
  3. (Opcional) Pon el Niagara del humo del motor con el tag  IntroSmoke  (desactivado: Auto Activate = off)

Cómo ejecutarlo:
  Edit -> Plugins -> activa "Python Editor Script Plugin" (y "Sequencer Scripting"), reinicia.
  Luego: Tools -> Execute Python Script... -> elige este archivo
  (o en la consola de Output Log, modo Python:  exec(open(r"RUTA\\crear_intro_sequence.py", encoding="utf-8").read()) )

Nota: escrito para la API de Python de UE5. Algunos nombres cambian entre versiones; el script prueba
las variantes conocidas. Si algo falla, copia el error del Output Log y lo ajustamos.
Unidades de Unreal: centímetros.
"""
import unreal

FPS = 30
SEQ_PATH = "/Game/Cinematics"
SEQ_NAME = "SEQ_Intro"

# --------------------------------------------------------------------------------------------------
# Guion: (id, inicio_s, fin_s, cámara local inicio, cámara local fin, objetivo local, lente mm, diálogo)
#   coordenadas locales del pickup en cm: x = adelante, y = derecha, z = arriba
#   (el pickup avanza durante las tomas 1-2; las posiciones locales son respecto al punto final)
# --------------------------------------------------------------------------------------------------
SHOTS = [
    # 1. Plano general: terracería, neblina, volcán al fondo; el pickup viene tosiendo
    ("01_general",   0.0,  6.0, (-4200, 900, 900),  (-3000, 700, 650),  (-1200, 0, 100), 24,
     ""),
    # 2. Interior: el conductor, el tablero se apaga, golpea el timón
    ("02_cabina",    6.0, 10.0, (40, -20, 135),     (35, -25, 132),     (-20, -45, 120), 35,
     "¡Ala gran puta, carro más cerote!"),
    # 3. Exterior bajo: se baja y tira la puerta
    ("03_puerta",   10.0, 13.5, (80, -320, 40),     (60, -300, 55),     (-10, -90, 110), 28,
     ""),
    # 4. Primer plano del motor: abre el capó, sale el humo con las intermitentes
    ("04_motor",    13.5, 17.5, (330, -60, 160),    (300, -50, 175),    (170, 0, 90),    40,
     ""),
    # 5. Plano entero: patea la llanta de cólera y camina hacia la palangana
    ("05_patada",17.5, 21.5, (420, -180, 165),   (400, -170, 165),   (150, -110, 160), 50,
     "Por culpa de esta mierda voy a tener que volar pata."),
    # 6. Atrás: la palangana, saca el machete envuelto en costal
    ("06_palangana",21.5, 26.0, (-480, 160, 190),   (-430, 120, 175),   (-230, -20, 90), 35,
     ""),
    # 7. Primer plano de manos: celular SIN SEÑAL, enciende la linterna
    ("07_celular",  26.0, 29.0, (-150, -170, 150),  (-140, -165, 150),  (-190, -110, 130), 60,
     "Púchica... ni señal hay."),
    # 8. Subjetiva: misma altura que el jugador, mirando el camino -> empieza el juego
    ("08_subjetiva",29.0, 32.0, (-260, -110, 165),  (-275, -110, 165),  (-2500, -110, 150), 18,
     ""),
]

TOTAL = int(SHOTS[-1][2] * FPS)


def F(sec):
    return unreal.FrameNumber(int(round(sec * FPS)))


# ------------------------------------------------------------------ utilidades con variantes de API
def actor_sub():
    return unreal.get_editor_subsystem(unreal.EditorActorSubsystem)


def find_by_tag(tag):
    for a in actor_sub().get_all_level_actors():
        if a.actor_has_tag(tag):
            return a
    return None


def add_root_track(seq, cls):
    for name in ("add_track", "add_master_track"):
        fn = getattr(seq, name, None)
        if fn:
            try:
                return fn(cls)
            except Exception:
                pass
    raise RuntimeError("No pude crear la pista %s en el sequence" % cls)


def binding_id(seq, binding):
    try:
        return unreal.MovieSceneSequenceExtensions.get_portable_binding_id(seq, seq, binding)
    except Exception:
        return seq.get_binding_id(binding)


def channels(section):
    for getter in (lambda s: s.get_all_channels(),
                   lambda s: s.get_channels_by_type(unreal.MovieSceneScriptingDoubleChannel),
                   lambda s: s.get_channels_by_type(unreal.MovieSceneScriptingFloatChannel)):
        try:
            ch = getter(section)
            if ch:
                return list(ch)
        except Exception:
            pass
    raise RuntimeError("No pude leer los canales de la sección de transformación")


def key_transform(binding, keys, start_s, end_s):
    """keys = [(segundo, unreal.Vector, unreal.Rotator)]"""
    track = binding.add_track(unreal.MovieScene3DTransformTrack)
    sec = track.add_section()
    sec.set_range(F(start_s), F(end_s))
    ch = channels(sec)
    for t, loc, rot in keys:
        fr = F(t)
        vals = [loc.x, loc.y, loc.z, rot.roll, rot.pitch, rot.yaw]
        for i, v in enumerate(vals):
            ch[i].add_key(fr, v)
    return sec


# ------------------------------------------------------------------ marco local del pickup
truck = find_by_tag("IntroTruck")
if not truck:
    raise RuntimeError("No encontré ningún actor con el tag 'IntroTruck'. Selecciona tu pickup y agrégale ese tag.")

T_LOC = truck.get_actor_location()
T_ROT = truck.get_actor_rotation()
FWD = truck.get_actor_forward_vector()
RIGHT = truck.get_actor_right_vector()
UP = unreal.Vector(0, 0, 1)


def W(local):
    x, y, z = local
    return T_LOC + FWD * x + RIGHT * y + UP * z


def look(a, b):
    return unreal.MathLibrary.find_look_at_rotation(a, b)


# ------------------------------------------------------------------ crear el Level Sequence
tools = unreal.AssetToolsHelpers.get_asset_tools()
full = SEQ_PATH + "/" + SEQ_NAME
if unreal.EditorAssetLibrary.does_asset_exist(full):
    unreal.EditorAssetLibrary.delete_asset(full)
seq = tools.create_asset(SEQ_NAME, SEQ_PATH, unreal.LevelSequence, unreal.LevelSequenceFactoryNew())
seq.set_display_rate(unreal.FrameRate(FPS, 1))
try:
    seq.set_tick_resolution(unreal.FrameRate(FPS, 1))
except Exception:
    pass
seq.set_playback_start(0)
seq.set_playback_end(TOTAL)

# ------------------------------------------------------------------ el pickup llega dando tirones
tb = seq.add_possessable(truck)
start = T_LOC - FWD * 3200
keys = []
for t, k in [(0.0, 0.0), (2.5, 0.42), (3.4, 0.55), (3.6, 0.56), (4.4, 0.72), (4.8, 0.74),
             (5.6, 0.88), (6.6, 0.97), (7.4, 1.0)]:          # se ahoga, jala, se ahoga... y se apaga
    keys.append((t, start + (T_LOC - start) * k, T_ROT))
key_transform(tb, keys, 0.0, SHOTS[-1][2])

# ------------------------------------------------------------------ cámaras y cortes
cut_track = add_root_track(seq, unreal.MovieSceneCameraCutTrack)
folder_cams = []
for sid, s0, s1, c0, c1, tgt, lens, line in SHOTS:
    p0, p1, pt = W(c0), W(c1), W(tgt)
    cam = actor_sub().spawn_actor_from_class(unreal.CineCameraActor, p0, look(p0, pt))
    cam.set_actor_label("CAM_Intro_" + sid)
    cc = cam.get_cine_camera_component()
    cc.set_editor_property("current_focal_length", float(lens))
    fs = cc.get_editor_property("focus_settings")
    fs.set_editor_property("manual_focus_distance", float((pt - p0).length()))
    cc.set_editor_property("focus_settings", fs)
    fb = cc.get_editor_property("filmback")
    fb.set_editor_property("sensor_width", 36.0)
    fb.set_editor_property("sensor_height", 20.25)        # 16:9
    cc.set_editor_property("filmback", fb)
    folder_cams.append(cam)

    cb = seq.add_possessable(cam)
    # movimiento suave dentro de la toma (dolly lento: sensación de cámara en mano cuidada)
    key_transform(cb, [(s0, p0, look(p0, pt)), (s1, p1, look(p1, pt))], s0, s1)

    cs = cut_track.add_section()
    cs.set_range(F(s0), F(s1))
    cs.set_camera_binding_id(binding_id(seq, cb))

# ------------------------------------------------------------------ subtítulos / diálogo como marcas
for sid, s0, s1, c0, c1, tgt, lens, line in SHOTS:
    if line:
        try:
            seq.add_marked_frame(unreal.MovieSceneMarkedFrame(label=line, frame_number=F(s0 + 0.3)))
        except Exception:
            pass

# ------------------------------------------------------------------ opcionales: conductor y humo
driver = find_by_tag("IntroDriver")
if driver:
    seq.add_possessable(driver)   # aquí agregas las pistas de animación (bajarse, capó, palangana...)
smoke = find_by_tag("IntroSmoke")
if smoke:
    sb = seq.add_possessable(smoke)
    try:
        comp = smoke.get_component_by_class(unreal.NiagaraComponent)
        if comp:
            cbind = seq.add_possessable(comp)
            act = cbind.add_track(unreal.MovieSceneNiagaraSystemTrack)
            sec = act.add_section()
            sec.set_range(F(14.6), F(SHOTS[-1][2]))   # el humo arranca cuando se abre el capó
    except Exception as e:
        unreal.log_warning("Humo: agrégalo a mano en el Sequencer (%s)" % e)

unreal.EditorAssetLibrary.save_loaded_asset(seq)
unreal.log("NOCTURNO: SEQ_Intro creado con %d tomas (%d frames). Ábrelo en el Content Browser." % (len(SHOTS), TOTAL))
