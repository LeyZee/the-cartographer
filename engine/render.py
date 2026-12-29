"""The Fine render, inside Blender:

    blender -b --factory-startup -P engine/render.py -- <folder with scene.npz> <cameras.json>

A camera is {"nom", "x", "z", "d", "h", "cap"}: it stands d units south of the point it looks at, h units above the
ground there, turned by cap degrees, as the campaign camera does. Light, haze, water and colours were tuned by eye on
pictures of the game: they are close to it, not the same."""

import json
import math
import os
import sys
import time

import bpy
import numpy as np

HAZE = (0.42, 0.60, 0.70, 1)
SNOW = (0.72, 0.77, 0.84, 1)
WATER = (0.022, 0.038, 0.062, 1)
FIELD_OF_VIEW = 1.2


class Nodes:
    """The nodes of one material, with short words for the ones used here."""

    def __init__(self, name):
        self.material = bpy.data.materials.new(name)
        self.material.use_nodes = True
        self.tree = self.material.node_tree
        self.tree.nodes.clear()
        self.output = self.node("OutputMaterial")

    def node(self, kind, inputs=None, **settings):
        node = self.tree.nodes.new("ShaderNode" + kind)
        for name, value in settings.items():
            setattr(node, name, value)
        for name, value in (inputs or {}).items():
            if isinstance(value, bpy.types.NodeSocket):
                self.tree.links.new(value, node.inputs[name])
            else:
                node.inputs[name].default_value = value
        return node

    def times(self, colour, factors):
        return self.node("VectorMath", {0: colour, 1: factors}, operation="MULTIPLY").outputs[0]

    def between(self, value, low, high):
        inputs = {0: value, 1: low, 2: high}
        return self.node("MapRange", inputs, interpolation_type="SMOOTHSTEP").outputs[0]

    def picture(self, path, place=None):
        node = self.node("TexImage", {0: place} if place else None)
        node.image = bpy.data.images.load(path, check_existing=True)
        return node


def material(name, about, ground, size, snow):
    n = Nodes(name)
    if about.get("eau"):
        surface = n.node("BsdfPrincipled", {"Base Color": WATER, "Roughness": 0.12, "Specular IOR Level": 0.6})
        return finish(n, surface, None)
    surface = n.node("BsdfPrincipled", {"Roughness": 0.95, "Specular IOR Level": 0.2, "Base Color": (0.25, 0.23, 0.2, 1)})
    link, geometry, cut = n.tree.links.new, n.node("NewGeometry"), None
    if about.get("feuille"):  # leaves are lit like a ball of moss, not one by one
        up = n.node("VectorMath", {0: geometry.outputs["Normal"], 1: (0.45,) * 3, 2: (0, 0, 0.8)}, operation="MULTIPLY_ADD")
        link(n.node("VectorMath", {0: up.outputs[0]}, operation="NORMALIZE").outputs[0], surface.inputs["Normal"])
    if about.get("file"):
        texture = n.picture(about["file"])
        colour = n.node("HueSaturation", {"Saturation": about["sat"], "Color": texture.outputs[0]}).outputs[0]
        colour = n.times(n.times(colour, about["teinte"]), about["gain"])
        if about.get("sous"):  # grass takes the colour of the ground it grows on
            scale = (1 / size[0], 1 / size[1], 0)
            place = n.node("VectorMath", {0: geometry.outputs["Position"], 1: scale, 2: (0.5, 0.5, 0)}, operation="MULTIPLY_ADD")
            below = n.picture(ground, place.outputs[0])
            colour = n.node("Mix", {0: 0.8, 6: colour, 7: below.outputs[0]}, data_type="RGBA").outputs[2]
        if about["kind"] == "mont" and snow < 90:  # snow lies high up, where the rock is not too steep
            high = n.node("SeparateXYZ", {0: geometry.outputs["Position"]}).outputs[2]
            flat = n.node("SeparateXYZ", {0: geometry.outputs["Normal"]}).outputs[2]
            inputs = {0: n.between(high, snow, snow + 2.6), 1: n.between(flat, 0.30, 0.62)}
            white = n.node("Math", inputs, operation="MULTIPLY").outputs[0]
            colour = n.node("Mix", {0: white, 6: colour, 7: SNOW}, data_type="RGBA").outputs[2]
        link(colour, surface.inputs["Base Color"])
        if about.get("alpha"):
            cut = n.node("Math", {0: texture.outputs[1], 1: 0.4}, operation="GREATER_THAN").outputs[0]
    return finish(n, surface, cut)


def finish(n, surface, cut):
    """The haze of the distance, then the holes between the leaves: in the other order they would fill with haze."""
    distance = n.node("CameraData").outputs["View Distance"]
    haze = n.node("Emission", {0: HAZE})
    mixed = n.node("MixShader", {0: n.between(distance, 28, 170), 1: surface.outputs[0], 2: haze.outputs[0]})
    if cut:
        mixed = n.node("MixShader", {0: cut, 1: n.node("BsdfTransparent").outputs[0], 2: mixed.outputs[0]})
    n.tree.links.new(mixed.outputs[0], n.output.inputs[0])
    return n.material


def glow(name, colour):
    n = Nodes(name)
    n.tree.links.new(n.node("Emission", {0: colour}).outputs[0], n.output.inputs[0])
    return n.material


def add(name, data):
    item = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(item)
    return item


def mesh(name, points, triangles, uv, surface):
    data = bpy.data.meshes.new(name)
    data.vertices.add(len(points))
    data.vertices.foreach_set("co", points.astype(np.float32).ravel())
    data.loops.add(len(triangles) * 3)
    data.loops.foreach_set("vertex_index", triangles.astype(np.int32).ravel())
    data.polygons.add(len(triangles))
    data.polygons.foreach_set("loop_start", np.arange(0, len(triangles) * 3, 3, dtype=np.int32))
    data.polygons.foreach_set("use_smooth", np.ones(len(triangles), bool))
    data.uv_layers.new().data.foreach_set("uv", uv[triangles.ravel()].astype(np.float32).ravel())
    data.update(calc_edges=True)
    data.materials.append(surface)
    return add(name, data)


def land(heights, width, depth, picture):
    rows, columns = heights.shape
    x, y = np.meshgrid((np.arange(columns) + 0.5) / columns, 1 - (np.arange(rows) + 0.5) / rows)
    i = np.arange(rows * columns).reshape(rows, columns)
    a, b, c, d = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
    points = np.stack([(x.ravel() - 0.5) * width, (y.ravel() - 0.5) * depth, heights.ravel()], 1)
    triangles = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
    about = {"kind": "ground", "file": picture, "sat": 1, "teinte": (1, 1, 1), "gain": (1, 1, 1)}
    surface = material("ground", about, picture, (width, depth), 99)
    return mesh("ground", points, triangles, np.stack([x.ravel(), y.ravel()], 1), surface)


def lights():
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy, sun.angle, sun.color = 5.5, 0.02, (1, 0.87, 0.68)
    add("sun", sun).rotation_euler = (math.radians(47), 0, math.radians(-100))
    world = bpy.data.worlds.new("world")
    world.use_nodes = True
    sky = world.node_tree.nodes.get("Background") or world.node_tree.nodes.new("ShaderNodeBackground")
    sky.inputs[0].default_value, sky.inputs[1].default_value = (0.52, 0.46, 0.42, 1), 0.9
    bpy.context.scene.world = world
    bpy.ops.mesh.primitive_uv_sphere_add(radius=600)  # the sky one sees, which lights nothing
    dome = bpy.context.object
    dome.data.materials.append(glow("sky", HAZE))
    dome.visible_shadow = False


def names(towns, width, depth):
    white, red, texts, poles = glow("text", (1, 0.95, 0.8, 1)), glow("pole", (0.6, 0.02, 0.02, 1)), [], []
    for name, x, z, y in towns:
        x, z = x - width / 2, z - depth / 2
        bpy.ops.mesh.primitive_cylinder_add(radius=0.09, depth=4, location=(x, z, y + 2))
        poles.append(bpy.context.object)
        poles[-1].data.materials.append(red)
        text = bpy.data.curves.new("name", "FONT")
        text.body, text.size, text.align_x, text.extrude = name, 1.25, "CENTER", 0.02
        text.materials.append(white)
        texts.append(add("name", text))
        texts[-1].location = (x, z, y + 4.2)
    return texts, poles


def main():
    start = time.time()
    folder, cameras = sys.argv[sys.argv.index("--") + 1 :]
    with open(cameras, encoding="utf-8") as file:
        cameras = json.load(file)
    data = np.load(os.path.join(folder, "scene.npz"))
    width, depth = data["size"]
    heights, about = data["heights"], json.loads(str(data["about"]))
    ground = os.path.join(folder, "ground.png")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    land(heights, width, depth, ground)
    for i, described in enumerate(about["materials"]):
        points, uv = data[f"p{i}"], data[f"u{i}"].copy()
        uv[:, 1] = 1 - uv[:, 1]
        points = np.stack([points[:, 0] - width / 2, points[:, 2] - depth / 2, points[:, 1]], 1)
        surface = material(f"m{i}", described, ground, (width, depth), about["snow"])
        mesh(f"o{i}", points, data[f"t{i}"], uv, surface)
    lights()
    texts, poles = names(about["towns"], width, depth)

    lens = bpy.data.cameras.new("camera")
    lens.sensor_fit, lens.angle, lens.clip_end = "VERTICAL", FIELD_OF_VIEW, 1000
    eye = scene.camera = add("camera", lens)
    engines = [e.identifier for e in type(scene.render).bl_rna.properties["engine"].enum_items]
    scene.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in engines else "BLENDER_EEVEE_NEXT"
    scene.eevee.taa_render_samples = 16
    scene.render.resolution_x, scene.render.resolution_y = 1600, 900
    scene.render.image_settings.file_format, scene.render.image_settings.quality = "JPEG", 90
    scene.view_settings.view_transform = "Standard"

    rows, columns = heights.shape
    for camera in cameras:
        turn, d, h = math.radians(camera.get("cap", 0)), camera["d"], camera["h"]
        row = min(max(int((1 - camera["z"] / depth) * rows), 0), rows - 1)
        column = min(max(int(camera["x"] / width * columns), 0), columns - 1)
        x, y = camera["x"] - width / 2, camera["z"] - depth / 2
        eye.location = (x - d * math.sin(turn), y - d * math.cos(turn), max(float(heights[row, column]), 0) + h)
        eye.rotation_euler = (math.pi / 2 - math.atan2(h, d), 0, -turn)
        for text in texts:  # the same size on the picture, near or far
            text.rotation_euler = eye.rotation_euler
            text.scale = (max((text.location - eye.location).length, 8) / 55,) * 3
        for pole in poles:
            thin = min((pole.location - eye.location).length / 40, 1)
            pole.scale = (thin, thin, 1)
        scene.render.filepath = os.path.join(folder, f"render_{camera['nom']}.jpg")
        bpy.ops.render.render(write_still=True)
        print("Rendered", camera["nom"], round(time.time() - start, 1), "s", flush=True)


main()
