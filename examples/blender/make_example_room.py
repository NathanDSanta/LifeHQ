"""Builds a small LifeHQ room in Blender and exports it as example_room.glb.

How to use: open Blender, go to the Scripting tab, open this file, press Run Script.
The .glb is saved next to your .blend file (or your home folder if unsaved).
Then in LifeHQ: Settings > 3D hub > Import room.

It shows every convention LifeHQ reads:
- a floor tagged lifehq = "floor"
- two walls along -X and +Y (the ones the isometric camera sees)
- furniture grouped under Empties tagged with lifehq = "<action>"
"""

import os

import bpy

SIZE = 8.0
HEIGHT = 3.0


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()


def material(name, color, emission=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*color, 1)
        bsdf.inputs["Emission Strength"].default_value = emission
    return mat


def cube(name, size, location, mat, parent=None):
    """A box of the given size (x, y, z) whose bottom sits at location z."""
    x, y, z = location
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + size[2] / 2))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def furniture(name, action, location, label=None):
    """An Empty that groups parts; the lifehq property makes it usable."""
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=location)
    empty = bpy.context.active_object
    empty.name = name
    empty["lifehq"] = action
    if label:
        empty["lifehq_label"] = label
    return empty


def build():
    clear_scene()
    wood = material("Wood", (0.55, 0.36, 0.24))
    wall = material("Wall", (0.85, 0.83, 0.92))
    blue = material("Sofa", (0.36, 0.42, 0.79))
    glow = material("Glow", (0.31, 0.82, 0.77), emission=3)

    floor = cube("Floor", (SIZE, SIZE, 0.2), (0, 0, -0.2), wood)
    floor["lifehq"] = "floor"
    cube("WallLeft", (0.2, SIZE, HEIGHT), (-SIZE / 2 - 0.1, 0, -0.2), wall)
    cube("WallBack", (SIZE, 0.2, HEIGHT), (0, SIZE / 2 + 0.1, -0.2), wall)

    desk = furniture("Desk", "diary", (-2.5, 2.8, 0), "My desk")
    cube("DeskTop", (1.6, 0.8, 0.08), (0, 0, 0.72), wood, desk)
    cube("Laptop", (0.5, 0.35, 0.3), (0, 0.1, 0.8), glow, desk)

    sofa = furniture("Sofa", "seat", (2, -1.5, 0), "Sofa")
    cube("Seat", (2, 0.9, 0.45), (0, 0, 0), blue, sofa)
    cube("Back", (2, 0.25, 0.6), (0, 0.33, 0.45), blue, sofa)

    speaker = furniture("Speaker", "music", (3, 3.3, 0))
    cube("Box", (0.5, 0.45, 1.1), (0, 0, 0), wood, speaker)
    cube("Light", (0.3, 0.05, 0.3), (0, -0.23, 0.6), glow, speaker)

    shelf = furniture("Shelf", "notes", (-3.7, -1, 0), "Books")
    cube("Shelf", (0.45, 1.4, 2), (0, 0, 0), wood, shelf)


def export():
    folder = os.path.dirname(bpy.data.filepath) or os.path.expanduser("~")
    path = os.path.join(folder, "example_room.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_extras=True,  # "Custom Properties": this is what carries the lifehq tags
        export_yup=True,
        export_apply=True,
    )
    print(f"Saved {path}")


build()
export()
