"""Rebuild the three homepage studies: blender -b -P render-studies.py -- OUTPUT [--proof].

Requires Blender with Cycles and ffmpeg on PATH. Intermediate frames stay in a
temporary directory. --proof renders the opening and closing poses for review.
"""

import argparse
import math
import subprocess
import sys
import tempfile
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
FRAMES = 48
RAD = math.radians
args = argparse.ArgumentParser(description=__doc__)
args.add_argument("output", type=Path)
mode = args.add_mutually_exclusive_group()
mode.add_argument("--proof", action="store_true")
mode.add_argument(
    "--models",
    action="store_true",
    help="Save editable Blender scenes with packed artwork instead of rendering.",
)
args.add_argument("--only", choices=("camera", "chip", "novel"))
options = args.parse_args(sys.argv[sys.argv.index("--") + 1 :])
options.output.mkdir(exist_ok=True, parents=True)


def material(name, color, metal=0, rough=0.38, grain=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader = nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    if grain:
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = grain
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.24
        bump.inputs["Distance"].default_value = 0.011
        mat.node_tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        mat.node_tree.links.new(bump.outputs[0], shader.inputs["Normal"])
    return mat


def finish(obj, name, mat, bevel=0):
    obj.name = name
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new("Machined edges", "BEVEL")
        mod.width, mod.segments = bevel, 4
        mod = obj.modifiers.new("Face normals", "WEIGHTED_NORMAL")
    return obj


def box(name, pos, size, mat, bevel=0.025):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    for v in obj.data.vertices:
        for i in range(3):
            v.co[i] *= size[i]
    return finish(obj, name, mat, bevel)


def cylinder(name, pos, radius, depth, mat, side=False):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=80,
        radius=radius,
        depth=depth,
        location=pos,
        rotation=(math.pi / 2 if side else 0, 0, 0),
    )
    obj = bpy.context.object
    for face in obj.data.polygons:
        face.use_smooth = len(face.vertices) == 4
    return finish(obj, name, mat, min(0.019, depth * 0.16))


def group(name, pos=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = pos
    return obj


def attach(obj, parent):
    obj.parent = parent
    return obj


def animate(obj, attr, start, end):
    setattr(obj, attr, start)
    obj.keyframe_insert(data_path=attr, frame=1)
    setattr(obj, attr, end)
    obj.keyframe_insert(data_path=attr, frame=FRAMES)


def path(name, coords, radius, mat):
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions, data.resolution_u, data.bevel_depth = "3D", 1, radius
    curve = data.splines.new("POLY")
    curve.points.add(len(coords) - 1)
    for pt, co in zip(curve.points, coords):
        pt.co = (*co, 1)
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(mat)
    return obj


def label(text, pos, size, mat, rot=(0, 0, 0)):
    data = bpy.data.curves.new(text, "FONT")
    data.body, data.size, data.align_x = text, size, "CENTER"
    data.space_character = 1.12
    obj = bpy.data.objects.new(text, data)
    bpy.context.collection.objects.link(obj)
    obj.location, obj.rotation_euler = pos, rot
    data.materials.append(mat)
    return obj


def camera_study():
    black = material("Enamel", (0.023, 0.029, 0.032), 0.64, 0.29)
    grip = material("Pebbled grip", (0.022, 0.025, 0.024), 0.12, 0.56, 190)
    silver = material("Brushed titanium", (0.43, 0.47, 0.46), 0.84, 0.31, 250)
    copper = material("Copper setting", (0.62, 0.23, 0.068), 0.78, 0.29)
    glass = material("Coated optical glass", (0.12, 0.32, 0.32), 0.08, 0.065)
    glass.node_tree.nodes["Principled BSDF"].inputs[
        "Transmission Weight"
    ].default_value = 0.93
    glass.node_tree.nodes["Principled BSDF"].inputs["IOR"].default_value = 1.50
    glass.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 1
    iris = material("Iris", (0.003, 0.011, 0.018), 0.62, 0.13)
    box("Body", (0, 0.06, 0), (3.45, 1.02, 1.91), grip, 0.165)
    box("Top deck", (0, 0.07, 0.85), (3.48, 1.04, 0.32), silver, 0.095)
    box("Bottom plate", (0, 0.08, -0.88), (3.4, 1.01, 0.18), black, 0.062)
    box("Front grip", (-1.39, -0.48, -0.07), (0.58, 0.47, 1.52), grip, 0.19)
    box("Eyepiece", (0.12, 0.09, 1.07), (0.94, 0.83, 0.45), black, 0.12)
    box("Finder glass", (0.12, -0.34, 1.07), (0.56, 0.045, 0.24), glass, 0.04)
    for x in [-1.18, 1.19]:
        cylinder("Control dial", (x, 0.06, 1.06), 0.315, 0.19, black)
        cylinder("Dial crown", (x, 0.06, 1.164), 0.27, 0.03, silver)
        for i in range(20):
            a = math.tau * i / 20
            mark = box(
                "Dial index",
                (x + 0.246 * math.cos(a), 0.06 + 0.246 * math.sin(a), 1.182),
                (0.048, 0.013, 0.006),
                black,
                0.002,
            )
            mark.rotation_euler.z = a
    cylinder("Shutter", (-1.19, -0.27, 1.075), 0.13, 0.12, copper)
    x, z = 0.18, -0.06

    def ring(name, y, r, d, mat):
        return cylinder(name, (x, y, z), r, d, mat, True)

    ring("Bayonet", -0.48, 0.86, 0.18, silver)
    ring("Lens housing", -0.79, 0.82, 0.60, black)
    ring("Copper mount", -0.62, 0.83, 0.047, copper)
    for i in range(10):
        ring("Helicoid", -0.66 - i * 0.043, 0.819, 0.021, black)
    slide = group("Extending lens")
    for y, r, d, m in [
        (-1.08, 0.77, 0.33, black),
        (-1.27, 0.765, 0.135, silver),
        (-1.355, 0.776, 0.065, black),
        (-1.389, 0.698, 0.025, copper),
        (-1.411, 0.67, 0.031, iris),
    ]:
        attach(ring("Optical assembly", y, r, d, m), slide)
    for i in range(80):
        a = math.tau * i / 80
        tooth = box(
            "Focus knurl",
            (x + 0.771 * math.cos(a), -1.047, z + 0.771 * math.sin(a)),
            (0.056, 0.265, 0.023),
            grip,
            0.007,
        )
        tooth.rotation_euler.y = math.pi / 2 - a
        attach(tooth, slide)
    # Optical stack with a shallow convex face and a visible nine-blade iris.
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=80, ring_count=32, location=(x, -1.424, z)
    )
    lens = bpy.context.object
    lens.scale = (0.645, 0.111, 0.645)
    for f in lens.data.polygons:
        f.use_smooth = True
    attach(finish(lens, "Front element", glass), slide)
    # The polished front element sits over a stepped baffle and a dark aperture.
    lens.scale = (0.526, 0.082, 0.526)
    for i in range(4):
        rim = ring(
            "Stepped baffle",
            -1.425 - i * 0.007,
            0.652 - i * 0.038,
            0.010,
            black if i % 2 == 0 else iris,
        )
        attach(rim, slide)
    lens.location.y = -1.468

    # Front-on the coating reveals concentric optical groups and the iris.
    # Follow the convex surface so the metalwork remains visible at both angles.
    def optical_y(radius):
        return -1.470 - 0.082 * math.sqrt(max(0, 1 - (radius / 0.526) ** 2))

    blue = material("Anti-reflective coating", (0.022, 0.070, 0.095), 0.81, 0.155)
    blade = material("Blackened aperture blades", (0.026, 0.032, 0.042), 0.53, 0.31)
    violet = material("Inner element coating", (0.098, 0.066, 0.14), 0.82, 0.20)
    for radius, ink in [
        (0.492, iris),
        (0.456, blue),
        (0.382, iris),
        (0.333, violet),
        (0.294, iris),
    ]:
        coords = [
            (
                x + radius * math.cos(i * math.tau / 96),
                optical_y(radius) - 0.006,
                z + radius * math.sin(i * math.tau / 96),
            )
            for i in range(97)
        ]
        attach(path("Optical group", coords, 0.009, ink), slide)
    for i in range(9):
        angle = i * math.tau / 9
        verts = []
        for radius, offset in [
            (0.293, 0),
            (0.293, math.tau / 9),
            (0.139, 1.05),
            (0.139, 1.05 - math.tau / 9),
        ]:
            verts.append(
                (
                    x + radius * math.cos(angle + offset),
                    optical_y(radius) - 0.009,
                    z + radius * math.sin(angle + offset),
                )
            )
        mesh = bpy.data.meshes.new("Blade surface")
        mesh.from_pydata(verts, [], [(0, 1, 2, 3)])
        obj = bpy.data.objects.new("Iris diaphragm", mesh)
        bpy.context.collection.objects.link(obj)
        mesh.materials.append(blade if i % 3 else blue)
        attach(obj, slide)
    attach(ring("Entrance pupil", optical_y(0) - 0.010, 0.142, 0.010, iris), slide)
    marks = material("Lens engraving", (0.76, 0.72, 0.62), 0.23, 0.41)
    for i in range(26):
        a = RAD(14 + i * 5.6)
        tick = box(
            "Distance scale",
            (x + 0.602 * math.cos(a), -1.455, z + 0.602 * math.sin(a)),
            (0.022 if i % 5 else 0.041, 0.007, 0.008),
            marks,
            0.001,
        )
        tick.rotation_euler.y = -a
        attach(tick, slide)
    attach(
        label("O P T I C S", (x, -1.455, z - 0.584), 0.063, marks, (math.pi / 2, 0, 0)),
        slide,
    )
    for px in (-1.50, 1.48):
        cylinder("Strap lug", (px, -0.48, 0.535), 0.077, 0.045, silver, True)
        cylinder("Lug centre", (px, -0.512, 0.535), 0.037, 0.012, black, True)
    for i in range(6):
        box(
            "Finder grille",
            (-0.95 + 0.048 * i, -0.456, 0.843),
            (0.024, 0.012, 0.105),
            black,
            0.005,
        )
    label("A / S", (1.19, -0.458, 0.79), 0.145, black, (math.pi / 2, 0, 0))
    animate(slide, "location", (0, 0, 0), (0, -0.43, 0))
    return (3.9, -8.5, 3.6), (-2.05, -9.0, 2.7), (0, -0.22, 0.08), 5.15


def chip_study():
    board = material("Solder mask", (0.014, 0.115, 0.091), 0.43, 0.3, 210)
    edge = material("Substrate layers", (0.022, 0.05, 0.044), 0.52, 0.38)
    gold = material("Bond pads", (0.68, 0.37, 0.105), 0.8, 0.26)
    trace = material("Copper routing", (0.38, 0.205, 0.065), 0.77, 0.28)
    die = material("Silicon passivation", (0.026, 0.044, 0.061), 0.75, 0.19)
    colors = [
        material("Die block", c, 0.8, 0.25)
        for c in [
            (0.13, 0.32, 0.38),
            (0.43, 0.23, 0.115),
            (0.16, 0.18, 0.38),
            (0.29, 0.39, 0.32),
        ]
    ]
    box("Laminate", (0, 0, 0), (3.66, 3.66, 0.15), edge, 0.08)
    box("Top solder mask", (0, 0, 0.09), (3.62, 3.62, 0.052), board, 0.045)
    # Fan-out routing turns through 45 degrees on its way to castellated pads.
    for side in range(4):
        a = side * math.pi / 2

        def point(x, y, z, angle=a):
            return (
                x * math.cos(angle) - y * math.sin(angle),
                x * math.sin(angle) + y * math.cos(angle),
                z,
            )

        for i in range(-12, 13):
            v = i * 0.119
            path(
                "Fan-out",
                [
                    point(v * 0.55, 0.63, 0.122),
                    point(v * 0.55, 1.02 - abs(i) * 0.024, 0.122),
                    point(v, 1.02 - abs(i) * 0.024 + abs(v) * 0.45, 0.122),
                    point(v, 1.70, 0.122),
                ],
                0.009,
                trace,
            )
            pad = box(
                "Perimeter pad",
                point(v, 1.72, 0.127),
                (0.071, 0.105, 0.014),
                gold,
                0.009,
            )
            pad.rotation_euler.z = a
    socket = material("Interposer", (0.09, 0.095, 0.10), 0.71, 0.28)
    box("Interposer", (0, 0, 0.15), (2.1, 1.96, 0.12), socket, 0.055)
    stack = group("Die assembly")
    attach(box("Silicon die", (0, 0, 0.285), (1.96, 1.81, 0.17), die, 0.035), stack)
    for col in range(6):
        for row in range(5):
            x, y = (col - 2.5) * 0.303, (row - 2) * 0.329
            attach(
                box(
                    "Functional block",
                    (x, y, 0.38),
                    (0.282, 0.307, 0.012),
                    colors[(col // 2 + row // 2) % 4],
                    0.008,
                ),
                stack,
            )
            for rowline in range(5):
                attach(
                    box(
                        "Metallization",
                        (x, y + (rowline - 2) * 0.052, 0.389),
                        (0.23, 0.008, 0.005),
                        gold,
                        0.001,
                    ),
                    stack,
                )
    for i in range(12):
        x = (i - 5.5) * 0.15
        for y in [-0.79, 0.79]:
            attach(cylinder("Flip chip bump", (x, y, 0.174), 0.038, 0.06, gold), stack)
    for s in [-1, 1]:
        for i in range(6):
            cap = box(
                "Decoupling capacitor",
                (s * 1.29, (i - 2.5) * 0.255, 0.17),
                (0.17, 0.09, 0.09),
                socket,
                0.018,
            )
            for x in [-0.074, 0.074]:
                box(
                    "Termination",
                    (cap.location.x + x, cap.location.y, 0.18),
                    (0.032, 0.094, 0.09),
                    gold,
                    0.008,
                )
    label("A / S     â€¢     SILICON", (0, -1.50, 0.129), 0.105, gold)
    animate(stack, "location", (0, 0, 0.035), (0, 0, 0.86))
    return (4.3, -7.0, 7.3), (1.9, -7.8, 6.3), (0, 0, 0.35), 5.65


def novel_study():
    cloth = material("Oxblood cloth", (0.13, 0.036, 0.026), 0.09, 0.55, 190)
    paper = material("Book paper", (0.80, 0.69, 0.49), 0, 0.67, 170)
    edge = material("Section folds", (0.49, 0.35, 0.21), 0, 0.68)
    foil = material("Foil", (0.68, 0.43, 0.18), 0.75, 0.26)
    width, height = 2.43, 3.46
    box("Back board", (0, 0, -0.24), (width + 0.09, height + 0.08, 0.10), cloth, 0.035)
    box(
        "Sewn signatures", (0, 0, 0), (width - 0.04, height - 0.045, 0.435), paper, 0.05
    )
    for i in range(22):
        z = -0.201 + i * 0.019
        path(
            "Fore-edge",
            [
                (width / 2 - 0.015, -height / 2 + 0.045, z),
                (width / 2 - 0.014, height / 2 - 0.045, z),
            ],
            0.0034,
            edge,
        )
        path(
            "Foot",
            [
                (-width / 2 + 0.04, -height / 2 + 0.02, z),
                (width / 2 - 0.055, -height / 2 + 0.02, z),
            ],
            0.0036,
            edge,
        )
    box(
        "Spine",
        (-width / 2 - 0.01, 0, -0.01),
        (0.13, height + 0.07, 0.55),
        cloth,
        0.045,
    )
    pivot = group("Cover hinge", (-width / 2, 0, 0.24))
    attach(
        box(
            "Front board",
            (width / 2, 0, 0.012),
            (width + 0.04, height + 0.08, 0.074),
            cloth,
            0.025,
        ),
        pivot,
    )
    # A separate UV-mapped plate keeps the author's actual cover upright.
    w, h = width - 0.085, height - 0.049
    pts = [
        ((width - w) / 2, -h / 2, 0.052),
        ((width + w) / 2, -h / 2, 0.052),
        ((width + w) / 2, h / 2, 0.052),
        ((width - w) / 2, h / 2, 0.052),
    ]
    mesh = bpy.data.meshes.new("Jacket")
    mesh.from_pydata(pts, [], [(0, 1, 2, 3)])
    mesh.update()
    uv = mesh.uv_layers.new(name="Cover coordinates")
    for n, coords in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[n].uv = coords
    cover = bpy.data.objects.new("Original cover", mesh)
    bpy.context.collection.objects.link(cover)
    jacket = material("Printed jacket", (1, 1, 1), 0.05, 0.49)
    nodes = jacket.node_tree.nodes
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(
        str(ROOT / "images/the-ledger-of-ash-cover-960.jpg")
    )
    jacket.node_tree.links.new(
        tex.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"]
    )
    cover.data.materials.append(jacket)
    attach(cover, pivot)
    for i in range(4):
        leaf = group("Lifting signature", (-width / 2 + 0.03, 0, 0.216 + i * 0.003))
        attach(
            box(
                "Leaf",
                (width / 2 - 0.035, 0, 0),
                (width - 0.11, height - 0.10, 0.012),
                paper,
                0.006,
            ),
            leaf,
        )
        if i == 3:
            ink = material("Ink", (0.09, 0.076, 0.055), 0, 0.65)
            attach(
                label("The Ledger of Ash", (width / 2 - 0.04, 0.56, 0.009), 0.145, ink),
                leaf,
            )
            attach(
                label("Aleem Siddique", (width / 2 - 0.04, 0.28, 0.009), 0.09, ink),
                leaf,
            )
        animate(
            leaf, "rotation_euler", (0, -RAD(i * 0.2), 0), (0, -RAD(3 + i * 4.8), 0)
        )
    box("Ribbon", (0.63, -1.7, -0.206), (0.104, 0.52, 0.025), cloth, 0.006)
    for y in [-1.4, 1.4]:
        box(
            "Spine band",
            (-width / 2 - 0.078, y, -0.002),
            (0.012, 0.034, 0.37),
            foil,
            0.006,
        )
    animate(pivot, "rotation_euler", (0, -RAD(3), 0), (0, -RAD(57), 0))
    return (2.25, -4.8, 9.2), (3.8, -4.6, 7.5), (0, 0, 0.38), 5.48


def area(name, location, target, power, color, size, shape="DISK"):
    bpy.ops.object.light_add(type="AREA", location=location)
    light = bpy.context.object
    light.name = name
    light.data.energy = power
    light.data.color = color
    light.data.shape = shape
    light.data.size = size
    if shape == "RECTANGLE":
        light.data.size_y = size * 0.24
    light.rotation_euler = (
        (Vector(target) - light.location).to_track_quat("-Z", "Y").to_euler()
    )


def render(name, builder, frames_dir):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 20
    scene.cycles.use_denoising = True
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for backend in ("OPTIX", "CUDA", "METAL", "HIP"):
        try:
            prefs.compute_device_type = backend
            prefs.refresh_devices()
            if any(d.type == backend for d in prefs.devices):
                for device in prefs.devices:
                    device.use = device.type == backend
                scene.cycles.device = "GPU"
                break
        except (TypeError, RuntimeError):
            continue
    world = bpy.data.worlds.new("Studio")
    world.use_nodes = True
    scene.world = world
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.28, 0.33, 0.38, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.36
    start, end, aim, scale = builder()
    floor_z = {"camera": -1.10, "chip": -0.4, "novel": -0.36}[name]
    floor = material("Sweep", (0.022, 0.029, 0.031), 0.19, 0.49)
    box("Studio sweep", (0, 0, floor_z - 0.1), (200, 200, 0.17), floor, 0)
    area("Silk", (-3, -3.8, 6), (0, 0, 0), 790, (1, 0.86, 0.70), 5)
    area("Ice strip", (3.4, 2, 4.0), (0, 0, 0), 1100, (0.53, 0.81, 1), 4, "RECTANGLE")
    area(
        "Front bounce",
        (1.0, -4.3, 2),
        (0, 0, 0),
        290,
        (0.84, 0.94, 1),
        3.5,
        "RECTANGLE",
    )
    area("Warm rim", (-3.4, 2, 2.5), (0, 0, 0.1), 480, (1, 0.55, 0.32), 2.3)
    bpy.ops.object.camera_add(location=start)
    camera = bpy.context.object
    scene.camera = camera
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = scale
    for frame, location in [(1, start), (FRAMES, end)]:
        camera.location = location
        camera.rotation_euler = (
            (Vector(aim) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
        )
        camera.keyframe_insert(data_path="location", frame=frame)
        camera.keyframe_insert(data_path="rotation_euler", frame=frame)
    scene.render.resolution_x, scene.render.resolution_y = 960, 780
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 94
    scene.render.fps = 24
    scene.frame_start, scene.frame_end = 1, FRAMES
    scene.render.filepath = str(frames_dir / f"{name}-")
    scene.render.use_persistent_data = True
    if options.models:
        scene.render.filepath = f"//frames/{name}-"
        scene.frame_set(1)
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(
            filepath=str((options.output / f"{name}.blend").resolve()), compress=True
        )
        return
    if options.proof:
        for frame in [1, FRAMES]:
            scene.frame_set(frame)
            scene.render.filepath = str(options.output / f"{name}-{frame:02}.jpg")
            bpy.ops.render.render(write_still=True)
        return
    bpy.ops.render.render(animation=True)

    def encode(command):
        subprocess.run(
            ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *command], check=True
        )

    first = str(frames_dir / f"{name}-0001.jpg")
    for suffix, width in [("", 960), ("-small", 560)]:
        encode(
            [
                "-i",
                first,
                "-vf",
                f"scale={width}:-2",
                "-frames:v",
                "1",
                "-c:v",
                "libwebp",
                "-quality",
                "83",
                str(options.output / f"{name}{suffix}.webp"),
            ]
        )
    for suffix, width, crf in [("", 960, 24), ("-small", 560, 25)]:
        encode(
            [
                "-framerate",
                "24",
                "-start_number",
                "1",
                "-i",
                str(frames_dir / f"{name}-%04d.jpg"),
                "-vf",
                f"scale={width}:-2",
                "-an",
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                "-preset",
                "slow",
                "-crf",
                str(crf),
                "-g",
                "8",
                "-keyint_min",
                "8",
                "-sc_threshold",
                "0",
                "-bf",
                "0",
                "-movflags",
                "+faststart",
                str(options.output / f"{name}{suffix}.mp4"),
            ]
        )


with tempfile.TemporaryDirectory(prefix="portfolio-studies-") as temp:
    for name, builder in [
        ("camera", camera_study),
        ("chip", chip_study),
        ("novel", novel_study),
    ]:
        if options.only is None or options.only == name:
            render(name, builder, Path(temp))
