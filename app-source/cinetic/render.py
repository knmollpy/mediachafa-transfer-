#!/usr/bin/env python3
"""MediaChafa Cinetic renderer.

The model produces a constrained JSON timeline. This program renders it with
Cinetic's original, MIT-licensed frame-compositing, motion and stage modules.
No model-generated Python, shell or JavaScript is executed.
"""
from __future__ import annotations

import argparse
import json
from functools import lru_cache
from io import BytesIO
import math
import os
import random
import subprocess
import sys
import wave
from pathlib import Path

import cv2
import numpy as np
import skia
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "engine"))
import fx
import kinetic
import motion
import stage
import tempo
import review

MAX_SCENES = 6
MOTIFS = {"orb", "rings", "grid", "bars", "waves", "cards", "particles",
          "orbit", "planet", "portal", "data", "phone", "globe"}
TRANSITIONS = {"cut", "fade", "resolution_cut", "bands", "seam", "ink_transfer"}
ENTERS = {"rise", "fade", "pop", "focus", "wipe", "type", "tracking", "scale"}
FORMATS = {
    "16:9": (1920, 1080),
    "9:16": (1080, 1920),
    "1:1": (1080, 1080),
    "4:5": (1080, 1350),
}
FONT_REGULAR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def text(value, limit=160):
    return " ".join(str(value or "").replace("<", "").replace(">", "").split())[:limit]


def color(value, fallback):
    value = str(value or "")
    if len(value) == 7 and value.startswith("#"):
        try:
            int(value[1:], 16)
            return value
        except ValueError:
            pass
    return fallback


def rgb(hex_color):
    h = hex_color.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def clamp(value, low, high, fallback):
    try:
        value = float(value)
    except (TypeError, ValueError):
        return fallback
    return min(high, max(low, value)) if math.isfinite(value) else fallback


def sanitize_project(raw):
    if not isinstance(raw, dict):
        raise ValueError("El proyecto debe ser un objeto JSON.")
    settings = raw.get("settings") if isinstance(raw.get("settings"), dict) else {}
    aspect = str(settings.get("aspectRatio") or raw.get("aspectRatio") or "16:9")
    if aspect not in FORMATS:
        aspect = "16:9"
    width, height = FORMATS[aspect]
    fps = int(clamp(settings.get("fps", raw.get("fps", 60)), 24, 60, 60))
    duration = clamp(raw.get("durationSeconds", 18), 8, 26, 18)
    palette_raw = raw.get("palette") if isinstance(raw.get("palette"), dict) else {}
    palette = {
        "background": color(palette_raw.get("background"), "#06152D"),
        "accent": color(palette_raw.get("accent"), "#43CAFF"),
        "secondary": color(palette_raw.get("secondary"), "#8C7BFF"),
        "text": color(palette_raw.get("text"), "#F3F8FF"),
        "muted": color(palette_raw.get("muted"), "#B8CBE4"),
    }
    source = raw.get("scenes") or raw.get("shots") or []
    if not isinstance(source, list) or not source:
        source = [{
            "kicker": "UNA IDEA EN MOVIMIENTO",
            "heading": text(raw.get("title") or "Tu idea cobra vida", 70),
            "body": text(raw.get("subtitle") or "Diseñado para destacar.", 100),
            "motif": "orb",
            "transition": "fade",
        }]
    source = source[:MAX_SCENES]
    count = len(source)
    shot_duration = duration / count
    scenes = []
    for i, item in enumerate(source):
        if not isinstance(item, dict):
            item = {}
        motif = str(item.get("motif") or "orb").lower()
        if motif not in MOTIFS:
            motif = "orb"
        transition = str(item.get("transition") or ("fade" if i == 0 else "resolution_cut")).lower()
        if transition not in TRANSITIONS:
            transition = "fade"
        layers = []
        for layer in (item.get("layers") or [])[:10]:
            if not isinstance(layer, dict):
                continue
            kind = str(layer.get("kind") or layer.get("type") or "text").lower()
            if kind not in {"text", "shape", "card", "metric", "line"}:
                continue
            layers.append({
                "kind": kind,
                "text": text(layer.get("text") or layer.get("label"), 100),
                "shape": str(layer.get("shape") or "orb")[:24],
                "x": clamp(layer.get("x", .5), .05, .95, .5),
                "y": clamp(layer.get("y", .5), .05, .95, .5),
                "size": clamp(layer.get("size", 1), .1, 2.2, 1),
                "color": color(layer.get("color"), palette["accent"]),
                "enter": str(layer.get("enter") or "rise") if layer.get("enter") in ENTERS else "rise",
                "start": clamp(layer.get("start", .2), 0, 8, .2),
            })
        scenes.append({
            "kicker": text(item.get("kicker") or ("IDEA " + str(i + 1)), 48),
            "heading": text(item.get("heading") or item.get("title") or "Una nueva idea", 76),
            "body": text(item.get("body") or item.get("description"), 130),
            "motif": motif,
            "transition": transition,
            "layout": str(item.get("layout") or "center")[:20],
            "layers": layers,
            "duration": shot_duration,
        })
    return {
        "title": text(raw.get("title") or raw.get("name") or "Cinetic Studio", 72),
        "subtitle": text(raw.get("subtitle") or raw.get("story") or "", 180),
        "durationSeconds": duration,
        "settings": {"aspectRatio": aspect, "width": width, "height": height, "fps": fps},
        "palette": palette,
        "audio": raw.get("audio") if isinstance(raw.get("audio"), dict) else {},
        "scenes": scenes,
    }


def font(size, bold=False):
    path = FONT_BOLD if bold else FONT_REGULAR
    try:
        return ImageFont.truetype(path, int(size))
    except OSError:
        return ImageFont.load_default()


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def enter_progress(t, start, duration=.72):
    # Cinetic's motion.sweep gives a quick, continuous attack and a controlled settle.
    return float(motion.sweep(t, [start + duration], [duration])[0])


@lru_cache(maxsize=384)
def vector_text_layer(value, width, height, size, center_x, center_y, fill_rgb):
    """Shape and cache actual Cinetic/HarfBuzz glyph outlines as a transparent Skia layer."""
    try:
        run = kinetic.title(
            FONT_REGULAR, value, size=size,
            frame=(width, height), center=(center_x, center_y), margin=.055
        )
        left, top, right, bottom = run.ink
        x0, y0 = math.floor(left), math.floor(top)
        layer_w = max(1, math.ceil(right) - x0 + 2)
        layer_h = max(1, math.ceil(bottom) - y0 + 2)
        surface = skia.Surface(layer_w, layer_h)
        canvas = surface.getCanvas()
        canvas.clear(0)
        canvas.translate(-x0, -y0)
        r, g, b = fill_rgb
        paint = skia.Paint(AntiAlias=True, Color=0xFF000000 | (r << 16) | (g << 8) | b)
        canvas.drawPath(run.path, paint)
        encoded = surface.makeImageSnapshot().encodeToData(skia.kPNG, 100)
        if not encoded:
            return None
        layer = Image.open(BytesIO(bytes(encoded))).convert("RGBA")
        layer.load()
        return (x0, y0, layer)
    except Exception:
        return None


def draw_vector_line(image, value, center_y, size_px, scale, center_x, fill_rgb, alpha, shift=0):
    """Place real shaped glyph outlines; keep an optical center while text enters."""
    size_ref = max(1, round(size_px / scale))
    cached = vector_text_layer(value, image.width, image.height, size_ref,
                               round(center_x, 4), round(center_y / image.height, 5),
                               tuple(fill_rgb))
    if not cached:
        return False
    left, top, original = cached
    layer = original
    if alpha < 255:
        layer = original.copy()
        layer.putalpha(original.getchannel("A").point(lambda p: p * alpha // 255))
    image.alpha_composite(layer, (left, top - round(shift)))
    return True


def fit_lines(draw, value, face, max_width, max_lines=3):
    words = str(value or "").split()
    lines, current = [], ""
    for word in words:
        test = (current + " " + word).strip()
        box = draw.textbbox((0, 0), test, font=face)
        if box[2] - box[0] <= max_width or not current:
            current = test
        else:
            lines.append(current)
            current = word
            if len(lines) >= max_lines:
                break
    if current and len(lines) < max_lines:
        lines.append(current)
    if words and len(" ".join(lines)) < len(" ".join(words)):
        if lines:
            last = lines[-1]
            while last and draw.textbbox((0, 0), last + "…", font=face)[2] > max_width:
                last = last[:-1].rstrip()
            lines[-1] = last.rstrip() + "…"
    return lines


def gradient_background(width, height, palette, time_s, scene_index):
    top = np.asarray(rgb(palette["background"]), dtype=np.float32)
    bottom = np.asarray(rgb("#081B39"), dtype=np.float32)
    v = np.linspace(0, 1, height, dtype=np.float32)[:, None, None]
    arr = np.broadcast_to(top[None, None, :] * (1 - v) + bottom[None, None, :] * v,
                          (height, width, 3)).copy()
    yy, xx = np.mgrid[0:height:4, 0:width:4]
    cx = width * (.76 + .035 * math.sin(time_s * .35 + scene_index))
    cy = height * (.23 + .025 * math.cos(time_s * .28))
    radius = np.sqrt(((xx - cx) / (width * .52)) ** 2 + ((yy - cy) / (height * .68)) ** 2)
    glow = np.clip(1 - radius, 0, 1) ** 2 * .21
    accent = np.asarray(rgb(palette["secondary"]), dtype=np.float32)
    small = arr[::4, ::4]
    small[:] = np.clip(small * (1 - glow[..., None]) + accent * glow[..., None], 0, 255)
    return cv2.resize(arr, (width, height), interpolation=cv2.INTER_LINEAR).astype(np.uint8)


def draw_motif(image, motif, t, palette, scene_index, safe_box):
    w, h = image.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    accent, second = rgb(palette["accent"]), rgb(palette["secondary"])
    cx, cy = w * .5, h * .49
    scale = min(w, h) / 1080
    alpha = 125
    if motif in {"rings", "orb", "orbit", "portal", "planet", "globe"}:
        for n in range(8):
            rx = (105 + n * 31) * scale
            ry = (48 + n * 23) * scale
            offset = t * (.14 if n % 2 else -.11) + n * .15
            box = (cx - rx, cy - ry, cx + rx, cy + ry)
            d.ellipse(box, outline=(* (second if n % 2 else accent), 55 + (n % 3) * 16),
                      width=max(1, int(2 * scale)))
            px = cx + math.cos(offset) * rx
            py = cy + math.sin(offset) * ry * .42
            r = max(3, int(5 * scale))
            d.ellipse((px - r, py - r, px + r, py + r), fill=(*accent, 220))
        if motif in {"planet", "globe"}:
            r = min(w, h) * .13
            d.ellipse((cx-r, cy-r, cx+r, cy+r), fill=(*second, 60), outline=(*accent, 190), width=max(2, int(3*scale)))
            for j in range(5):
                y = cy-r*.7+j*r*.35
                d.arc((cx-r*.92, y-r*.38, cx+r*.92, y+r*.38), 0, 360, fill=(*accent, 90), width=max(1,int(scale)))
    elif motif == "grid":
        step = max(32, int(54 * scale))
        for x in range(0, w, step):
            d.line((x, 0, x, h), fill=(*accent, 24), width=1)
        for y in range(0, h, step):
            d.line((0, y, w, y), fill=(*accent, 24), width=1)
    elif motif in {"bars", "data", "waves"}:
        count = 36
        for i in range(count):
            x = w * (.12 + .76 * i / count)
            phase = t * 2.1 + i * .53
            if motif == "waves":
                pts = []
                for j in range(96):
                    px = w * j / 95
                    py = cy + math.sin(j * .11 + phase) * h * .045 + math.sin(j * .035 - phase) * h * .03 + (i - 2) * h * .012
                    pts.append((px, py))
                d.line(pts, fill=(* (accent if i % 2 else second), 54), width=max(1,int(2*scale)))
            else:
                bar_h = (0.07 + abs(math.sin(phase)) * .22) * h
                d.rounded_rectangle((x, cy + h*.22 - bar_h, x + max(3, w*.008), cy+h*.22),
                                    radius=max(2,int(4*scale)), fill=(*accent, 60 + (i%4)*14))
    elif motif == "cards":
        for i in range(4):
            x = w * (.22 + i * .18)
            y = cy + math.sin(t * .8 + i * .7) * h * .022
            rw, rh = w * .105, h * .21
            d.rounded_rectangle((x-rw/2, y-rh/2, x+rw/2, y+rh/2),
                                radius=int(18*scale), fill=(*accent, 18),
                                outline=(*(second if i%2 else accent), 110), width=max(1,int(2*scale)))
            d.rounded_rectangle((x-rw*.31, y-rh*.28, x+rw*.31, y-rh*.18),
                                radius=5, fill=(*accent, 115))
            d.rounded_rectangle((x-rw*.31, y-rh*.05, x+rw*.2, y+rh*.02),
                                radius=4, fill=(*second, 95))
    else:  # particles
        seed = 7301 + scene_index * 997
        rng = random.Random(seed)
        for i in range(130):
            x0, y0 = rng.random() * w, rng.random() * h
            x = (x0 + math.sin(t * .7 + i) * 18 * scale) % w
            y = (y0 + math.cos(t * .8 + i * .7) * 14 * scale) % h
            r = rng.uniform(1.0, 3.4) * scale
            d.ellipse((x-r, y-r, x+r, y+r), fill=(*(accent if i%4 else second), rng.randint(45, 145)))
    image.alpha_composite(overlay)


def draw_card(d, x, y, w, h, accent, second, scale):
    d.rounded_rectangle((x, y, x+w, y+h), radius=int(24*scale),
                        fill=(11, 31, 58, 235), outline=(*accent, 160), width=max(1,int(2*scale)))
    d.rounded_rectangle((x+w*.08, y+h*.12, x+w*.92, y+h*.2),
                        radius=int(6*scale), fill=(*accent, 105))
    d.rounded_rectangle((x+w*.08, y+h*.33, x+w*.7, y+h*.4),
                        radius=int(5*scale), fill=(*second, 115))
    d.rounded_rectangle((x+w*.08, y+h*.52, x+w*.84, y+h*.58),
                        radius=int(5*scale), fill=(180, 205, 235, 80))
    d.rounded_rectangle((x+w*.08, y+h*.77, x+w*.46, y+h*.9),
                        radius=int(8*scale), fill=(*accent, 155))


def render_shot(project, scene, scene_index, local_t, width, height):
    palette = project["palette"]
    scale = min(width, height) / 1080
    rgb_bg = gradient_background(width, height, palette, local_t, scene_index)
    image = Image.fromarray(rgb_bg, "RGB").convert("RGBA")
    safe_box = (width*.08, height*.08, width*.92, height*.92)
    draw_motif(image, scene["motif"], local_t, palette, scene_index, safe_box)
    d = ImageDraw.Draw(image, "RGBA")
    accent, second = rgb(palette["accent"]), rgb(palette["secondary"])
    # Scene-specific visual evidence: a central glass panel or a technical frame.
    layout = scene.get("layout", "center")
    if layout in {"product", "demo", "showcase"} or scene["motif"] in {"phone", "cards"}:
        card_w, card_h = width*.30, height*.42
        card_x, card_y = width*.58, height*.31
        card_x += math.sin(local_t * 1.2 + scene_index) * width*.006
        draw_card(d, card_x, card_y, card_w, card_h, accent, second, scale)
    # Text hierarchy uses real glyph metrics rather than a fixed text box.
    progress = enter_progress(local_t, .10, .66)
    fade = min(1.0, progress, max(0.0, (scene["duration"] - local_t) / .34))
    alpha = int(255 * ease(fade))
    shift = (1-progress) * height*.075
    is_right = layout in {"product", "demo", "showcase"}
    text_cx = width*(.35 if is_right else .5)
    max_text = width*(.58 if is_right else .84)
    kicker_size = int(20*scale)
    heading_size = int((70 if height > width else 86)*scale)
    body_size = int(27*scale)
    kicker_font = font(kicker_size, True)
    headline_font = font(heading_size, True)
    body_font = font(body_size, False)
    def center_text(value, y, face, fill, max_width, line_gap=1.13, max_lines=2, stroke=0):
        lines = fit_lines(d, value, face, max_width, max_lines=max_lines)
        metrics = [d.textbbox((0,0), line, font=face) for line in lines]
        heights = [box[3] - box[1] for box in metrics]
        total_h = sum(heights) + max(0, len(lines)-1) * (face.size * (line_gap-1))
        yy = y - total_h/2
        for line, box, line_height in zip(lines, metrics, heights):
            line_center = yy + line_height/2
            fill_rgb = tuple(fill[:3])
            drawn = draw_vector_line(
                image, line, line_center, face.size, scale,
                text_cx/width, fill_rgb, alpha, shift=shift
            )
            if not drawn:
                tw = box[2]-box[0]
                d.text((text_cx - tw/2, yy - box[1]), line, font=face, fill=fill,
                       stroke_width=stroke, stroke_fill=(3, 12, 27, alpha))
            yy += line_height * line_gap
    y_top = height*(.35 if is_right else .39) + shift
    d.text((text_cx, y_top - height*.105), scene["kicker"].upper(), font=kicker_font,
           anchor="mm", fill=(*accent, alpha))
    center_text(scene["heading"], y_top, headline_font, (*rgb(palette["text"]), alpha),
                max_text, line_gap=1.08, max_lines=3, stroke=max(0, int(1.0*scale)))
    if scene["body"]:
        center_text(scene["body"], y_top + height*.17, body_font,
                    (*rgb(palette["muted"]), alpha), max_text*.96, line_gap=1.18, max_lines=3)
    # A short baseline lock-up gives the eye a stable landmark.
    d.rounded_rectangle((width*.08, height*.91, width*.92, height*.915),
                        radius=max(1,int(2*scale)), fill=(255,255,255,55))
    d.rounded_rectangle((width*.08, height*.91, width*(.08+.84*progress), height*.915),
                        radius=max(1,int(2*scale)), fill=(*accent, 205))
    # Structured extra layers, safe and deliberately limited.
    for layer in scene.get("layers", []):
        lx, ly = width*layer["x"], height*layer["y"]
        enter = layer["enter"]
        progress = ease(enter_progress(local_t, layer["start"], .7))
        layer_alpha = int(alpha * progress)
        layer_color = rgb(layer["color"])
        size_factor = .62 + .38*progress if enter in {"pop","scale","focus"} else 1.0
        travel = (1-progress) * height*.055 if enter == "rise" else 0
        tracking_offset = (1-progress) * width*.045 if enter == "tracking" else 0
        if enter == "type" and layer["text"]:
            visible = max(1, min(len(layer["text"]), math.ceil(len(layer["text"])*progress)))
            layer_text = layer["text"][:visible]
        else:
            layer_text = layer["text"]
        radius = int(36*scale*layer["size"]*size_factor)
        if layer["kind"] == "text" and layer_text:
            draw_vector_line(image, layer_text, ly+travel, int(30*scale*layer["size"]*size_factor),
                             scale, (lx+tracking_offset)/width, layer_color, layer_alpha)
        elif layer["kind"] in {"shape","line"}:
            shape = layer["shape"]
            if shape in {"ring","rings","circle","orb"}:
                d.ellipse((lx-radius,ly+travel-radius,lx+radius,ly+travel+radius),
                          outline=(*layer_color,layer_alpha),width=max(2,int(3*scale)))
            elif shape in {"rect","card"}:
                d.rounded_rectangle((lx-radius*1.35,ly+travel-radius,lx+radius*1.35,ly+travel+radius),
                                    radius=int(12*scale),fill=(*layer_color,layer_alpha//8),
                                    outline=(*layer_color,layer_alpha),width=max(2,int(2*scale)))
            else:
                d.line((lx-radius,ly+travel,lx+radius,ly+travel),fill=(*layer_color,layer_alpha),width=max(2,int(3*scale)))
        elif layer["kind"] in {"card","metric"} and layer_text:
            w2,h2=width*.13*size_factor,height*.12*size_factor
            d.rounded_rectangle((lx-w2,ly+travel-h2,lx+w2,ly+travel+h2),radius=int(14*scale),
                                fill=(8,27,52,220),outline=(*layer_color,layer_alpha),width=max(1,int(2*scale)))
            draw_vector_line(image, layer_text, ly+travel, int(24*scale*size_factor),
                             scale, lx/width, rgb(palette["text"]), layer_alpha)
    return np.asarray(image.convert("RGB"), dtype=np.uint8)


def scene_for_time(project, t, width, height):
    scenes = project["scenes"]
    duration = project["durationSeconds"]
    shot_duration = duration / len(scenes)
    index = min(len(scenes)-1, max(0, int(t / shot_duration)))
    local = t - index * shot_duration
    current = render_shot(project, scenes[index], index, local, width, height)
    transition = scenes[index]["transition"]
    transition_len = min(.78, shot_duration*.22)
    if index < len(scenes)-1 and transition_len > 0 and local >= shot_duration-transition_len:
        next_scene = scenes[index+1]
        next_plate = render_shot(project, next_scene, index+1, max(0,local-(shot_duration-transition_len)), width, height)
        u = min(1,max(0,(local-(shot_duration-transition_len))/transition_len))
        if transition == "cut":
            return next_plate if u >= .5 else current
        if transition == "fade":
            return cv2.addWeighted(current, 1-u, next_plate, u, 0)
        if transition == "resolution_cut":
            return fx.coarse_cut(current, next_plate, u, cell=max(8,int(min(width,height)*.08)),
                                 origin=(width//2,height//2), peak=.47)
        if transition == "bands":
            h = height
            return fx.bands(current,next_plate,u,cuts=[h//4,h//2,3*h//4],
                            order=[.5,0,1,.35],lag=.48,direction=[1,-1,1,-1],
                            axis="x",blur=min(32,width*.018))
        if transition == "seam":
            return fx.split(current,next_plate,u,axis="x",pivot=.5,bend=.3,roll=.65)
        if transition == "ink_transfer":
            a=cv2.cvtColor(current,cv2.COLOR_RGB2GRAY).astype(np.float32)/255
            b=cv2.cvtColor(next_plate,cv2.COLOR_RGB2GRAY).astype(np.float32)/255
            mover=fx.Transfer(a,b,count=min(70000,max(12000,width*height//30)),
                              seed=31+index,stagger=.28,bend=(0,-height*.05),spread=width*.003)
            mask=mover.at(u,sigma=1.1,gain=1.25)
            return fx.matte(current,next_plate,mask)
        return cv2.addWeighted(current,1-u,next_plate,u,0)
    return current


def soundtrack(project, width, seconds, fps):
    sr=48000
    n=round(seconds*sr)
    t=np.arange(n,dtype=np.float32)/sr
    mood=str(project.get("audio",{}).get("mood") or "cinematic").lower()
    base={"calm":110.0,"energetic":146.83,"dark":82.41,"cinematic":98.0}.get(mood,98.0)
    progression=[1.0,1.25,1.5,1.12]
    left=np.zeros(n,dtype=np.float32); right=np.zeros(n,dtype=np.float32)
    bar_len=4.0
    for bar,offset in enumerate(np.arange(0,seconds,bar_len)):
        length=min(bar_len,seconds-offset)
        start=max(0,int(offset*sr)); end=min(n,int((offset+length)*sr))
        if end<=start:continue
        tt=t[start:end]-offset
        envelope=np.minimum(1,tt/.65)*np.minimum(1,(length-tt)/.8)
        root=base*progression[bar%len(progression)]
        chord=[root,root*1.2599,root*1.4983]
        pad=sum(np.sin(2*np.pi*f*tt + bar*.2)/3 for f in chord)
        shimmer=np.sin(2*np.pi*root*2.01*tt + .35)*.07
        bass=np.sin(2*np.pi*(root/2)*tt)*.16
        pulse=(np.sin(2*np.pi*(root*4)*tt)*np.exp(-np.mod(tt,.5)*8))*.045
        bed=(pad*.16+shimmer+bass+pulse)*envelope
        left[start:end]+=bed*.99
        right[start:end]+=bed*(.88+.12*np.sin(tt*.31))
    # Original, synthesised transition accents; no unlicensed recordings.
    rng=np.random.default_rng(4401)
    shot_len=seconds/max(1,len(project["scenes"]))
    for i in range(1,len(project["scenes"])):
        center=round((shot_len*i)*sr)
        length=round(.42*sr)
        a=max(0,center-length//2); b=min(n,a+length)
        if b<=a:continue
        m=b-a; tt=np.arange(m,dtype=np.float32)/sr
        noise=rng.normal(0,1,m).astype(np.float32)
        sweep=noise*np.exp(-tt*7)*np.sin(np.pi*np.clip(tt/.42,0,1))
        thump=np.sin(2*np.pi*(68-36*np.clip(tt/.3,0,1))*tt)*np.exp(-tt*13)
        accent=(sweep*.035+thump*.16)
        pan=(-1 if i%2 else 1)*.28
        left[a:b]+=accent*np.sqrt(1-pan)
        right[a:b]+=accent*np.sqrt(1+pan)
    fade=np.minimum(1,t/.75)*np.minimum(1,(seconds-t)/1.15)
    stereo=np.column_stack((left*fade,right*fade))
    peak=np.max(np.abs(stereo)) or 1
    stereo*=min(1,.82/peak)
    return stereo.astype(np.float32)


def make_contact_sheet(movie, path, count=8):
    cap=cv2.VideoCapture(str(movie))
    if not cap.isOpened():raise RuntimeError("No se pudo abrir el MP4 terminado.")
    fps=cap.get(cv2.CAP_PROP_FPS) or 60
    frames=int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 1)
    thumbs=[]
    for i in range(count):
        frame_no=min(frames-1,round((frames-1)*i/max(1,count-1)))
        cap.set(cv2.CAP_PROP_POS_FRAMES,frame_no)
        ok,frame=cap.read()
        if not ok:continue
        frame=cv2.cvtColor(frame,cv2.COLOR_BGR2RGB)
        img=Image.fromarray(frame);img.thumbnail((480,270),Image.Resampling.LANCZOS)
        thumbs.append(img.copy())
    cap.release()
    if not thumbs:raise RuntimeError("No se pudieron extraer fotogramas de revisión.")
    width,height=thumbs[0].size
    cols=2;rows=math.ceil(len(thumbs)/cols)
    sheet=Image.new("RGB",(cols*width,rows*height),(5,13,27))
    for i,img in enumerate(thumbs):sheet.paste(img,((i%cols)*width,(i//cols)*height))
    sheet.save(path,"PNG",optimize=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("project",type=Path)
    parser.add_argument("--out",type=Path,required=True)
    parser.add_argument("--smoke",action="store_true",help="Run a short lower-resolution CI smoke render.")
    args=parser.parse_args()
    project=sanitize_project(json.loads(args.project.read_text(encoding="utf-8")))
    if args.smoke:
        project["settings"]={"aspectRatio":"16:9","width":960,"height":540,"fps":24}
        project["durationSeconds"]=8
        for scene in project["scenes"]:
            scene["duration"]=8/len(project["scenes"])
    out=args.out.resolve()
    out.mkdir(parents=True,exist_ok=True)
    width=project["settings"]["width"];height=project["settings"]["height"];fps=project["settings"]["fps"]
    seconds=project["durationSeconds"]
    picture=out/"picture.mp4"; movie=out/"cinetic.mp4"
    contact=out/"storyboard.png"; poster=out/"poster.png"
    project_file=out/"project.json"; report_file=out/"review.json"
    project_file.write_text(json.dumps(project,ensure_ascii=False,indent=2),encoding="utf-8")
    cut_frames=[round(seconds/len(project["scenes"])*i*fps) for i in range(1,len(project["scenes"]))]
    def scene(t,frame_no):return scene_for_time(project,t,width,height)
    # Two temporal samples give the Cinetic shutter compositor real motion exposure.
    stage.render(scene,picture,seconds,width=width,height=height,fps=fps,
                 samples=1 if args.smoke else 2,shutter=.42,crf=20 if args.smoke else 16,cuts=cut_frames,threads=4,linear=True)
    bed=soundtrack(project,width,seconds,fps)
    stage.finish(picture,movie,seconds,fps,bed,fade=1.0,lufs=-14.5)
    if not movie.exists() or movie.stat().st_size<100000:
        raise RuntimeError("El motor no produjo un video MP4 válido.")
    cap=cv2.VideoCapture(str(movie))
    ok,frame=cap.read()
    if not ok:raise RuntimeError("No se pudo decodificar el video final.")
    for _ in range(min(90,round(fps*1.5))):
        ok,frame=cap.read()
        if not ok:break
    cv2.imwrite(str(poster),frame)
    cap.release()
    make_contact_sheet(movie,contact)
    tempo_report=tempo.analyze(movie,tail=1.2,window=1.4)
    irregular=review.cadence(movie,fps)
    probe=subprocess.run(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(movie)],
                         check=True,capture_output=True,text=True)
    probe_data=json.loads(probe.stdout)
    video_stream=next((s for s in probe_data.get("streams",[]) if s.get("codec_type")=="video"),None)
    audio_stream=next((s for s in probe_data.get("streams",[]) if s.get("codec_type")=="audio"),None)
    if not video_stream or not audio_stream:
        raise RuntimeError("El MP4 final debe contener imagen y audio.")
    if video_stream.get("width")!=width or video_stream.get("height")!=height:
        raise RuntimeError("La resolución exportada no coincide con la elegida.")
    report={
        "ok":True,"renderer":"Cinetic engine · original fx/stage/motion toolkit",
        "durationSeconds":seconds,"fps":fps,"width":width,"height":height,
        "format":project["settings"]["aspectRatio"],"videoCodec":video_stream.get("codec_name"),
        "audioCodec":audio_stream.get("codec_name"),"frames":video_stream.get("nb_frames"),
        "bytes":movie.stat().st_size,"variableTimestamps":bool(irregular),
        "paceReview":tempo_report,"review":"Revisar los pasajes sugeridos; la métrica de movimiento no sustituye la revisión visual."
    }
    report_file.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps({"status":"completed","report":report},ensure_ascii=False))


if __name__=="__main__":
    main()
