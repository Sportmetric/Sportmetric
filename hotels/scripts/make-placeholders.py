"""
Creates the placeholder images in public/images/.

Each placeholder shows its own file name and what photo should replace it.
To use your own photo: save it as JPG with EXACTLY the same file name in
public/images/ (overwrite the placeholder). No code changes needed.

Run:  npm run images   (only needed if you deleted a placeholder)
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "images"
OUT.mkdir(parents=True, exist_ok=True)

FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

# (file name, width, height, top colour, bottom colour, description)
IMAGES = [
    ("hero-guest-wearing-glasses-resort.jpg", 2400, 1400, (196, 214, 226), (120, 96, 170),
     "Guest wearing Innometrics smartglasses at a luxury resort (pool / sea view, golden hour)"),
    ("step-1-choose-package.jpg", 1200, 900, (238, 234, 246), (200, 190, 228),
     "Hotel manager looking at the package options on a tablet"),
    ("step-2-branded-glasses-delivery.jpg", 1200, 900, (234, 238, 246), (180, 190, 226),
     "Box of smartglasses with the hotel logo engraved / printed on the case"),
    ("step-3-reception-rental.jpg", 1200, 900, (244, 238, 230), (200, 180, 200),
     "Reception desk handing a pair of glasses to a guest"),
    ("usecase-boat-trip.jpg", 1000, 1300, (190, 220, 236), (70, 110, 170),
     "Guests on a boat / yacht, one wearing the glasses, open sea"),
    ("usecase-beach-sea.jpg", 1000, 1300, (220, 236, 236), (110, 170, 190),
     "Guest on the beach or deck wearing the glasses (NOT underwater)"),
    ("usecase-city-tour.jpg", 1000, 1300, (240, 232, 220), (170, 140, 140),
     "Guest on a city / old-town tour wearing the glasses"),
    ("usecase-wedding-event.jpg", 1000, 1300, (246, 238, 240), (190, 160, 190),
     "Wedding or event at the hotel, guest capturing hands-free"),
    ("usecase-vip-suite.jpg", 1000, 1300, (236, 232, 240), (90, 80, 140),
     "VIP suite with a pair of glasses presented on a tray / pillow"),
    ("benefits-guest-sharing-social.jpg", 1200, 1500, (240, 236, 248), (150, 120, 200),
     "Guest sharing a photo taken with the glasses on Instagram, hotel tagged"),
    ("product-smartglasses.jpg", 1600, 1200, (246, 246, 248), (200, 200, 214),
     "Product shot of the Innometrics smartglasses on a clean background"),
    ("concierge-restaurant-evening.jpg", 1600, 1100, (60, 50, 90), (20, 20, 50),
     "Hotel restaurant terrace at night (for the AI concierge 'coming soon' section)"),
    ("demo-view-santorini.jpg", 1600, 1000, (176, 206, 232), (232, 228, 236),
     "First-person view from a terrace in Santorini (what the guest sees through the glasses)"),
    ("demo-view-dubai.jpg", 1600, 1000, (236, 206, 170), (210, 190, 200),
     "First-person view of the Dubai skyline / marina"),
    ("demo-view-maldives.jpg", 1600, 1000, (160, 222, 230), (230, 240, 236),
     "First-person view from an overwater villa in the Maldives"),
]


def gradient(w, h, top, bottom):
    img = Image.new("RGB", (w, h), top)
    px = img.load()
    for y in range(h):
        t = y / (h - 1)
        c = tuple(int(top[i] * (1 - t) + bottom[i] * t) for i in range(3))
        for x in range(w):
            px[x, y] = c
    return img


def wrap(draw, text, font, max_w):
    words, lines, line = text.split(), [], ""
    for w in words:
        test = (line + " " + w).strip()
        if draw.textlength(test, font=font) <= max_w:
            line = test
        else:
            lines.append(line)
            line = w
    if line:
        lines.append(line)
    return lines


def placeholder(name, w, h, top, bottom, desc):
    img = gradient(w, h, top, bottom)
    # soft light blob for depth
    glow = Image.new("L", (w, h), 0)
    ImageDraw.Draw(glow).ellipse((w * 0.15, h * 0.1, w * 0.85, h * 0.8), fill=90)
    glow = glow.filter(ImageFilter.GaussianBlur(min(w, h) // 6))
    img = Image.composite(Image.new("RGB", (w, h), (255, 255, 255)), img, glow)

    d = ImageDraw.Draw(img)
    s = min(w, h)
    dark = sum(top) + sum(bottom) < 400
    fg = (255, 255, 255) if dark else (20, 22, 60)
    f_label = ImageFont.truetype(FONT_BOLD, max(16, s // 32))
    f_name = ImageFont.truetype(FONT_BOLD, max(18, s // 24))
    f_desc = ImageFont.truetype(FONT, max(16, s // 30))

    corner = name.startswith(("hero-", "demo-view-", "concierge-"))
    if corner:  # small label in the bottom-right corner, away from the page text
        f_label = ImageFont.truetype(FONT_BOLD, max(14, s // 60))
        f_name = ImageFont.truetype(FONT_BOLD, max(16, s // 45))
        f_desc = ImageFont.truetype(FONT, max(14, s // 60))
    pad = s // 14
    max_w = (w // 2 - pad) if corner else (w - pad * 2)
    if corner:
        pad = w // 2
    y = (h - s // 3) if corner else (h // 2 - s // 6)
    d.text((pad, y), "PLACEHOLDER  ·  REPLACE WITH YOUR PHOTO", font=f_label, fill=fg)
    y += int(f_label.size * 2)
    for line in wrap(d, name, f_name, max_w):
        d.text((pad, y), line, font=f_name, fill=fg)
        y += int(f_name.size * 1.3)
    y += f_desc.size // 2
    for line in wrap(d, desc, f_desc, max_w):
        d.text((pad, y), line, font=f_desc, fill=fg)
        y += int(f_desc.size * 1.35)
    y += f_desc.size // 2
    d.text((pad, y), f"Recommended size: {w} x {h} px", font=f_desc, fill=fg)
    img.save(OUT / name, "JPEG", quality=82, optimize=True, progressive=True)


def og_image():
    w, h = 1200, 630
    img = gradient(w, h, (11, 16, 51), (91, 42, 158))
    d = ImageDraw.Draw(img)
    logo = Image.open(ROOT / "public" / "brand" / "im-logo.jpg").convert("RGB").resize((150, 150))
    img.paste(logo, (80, 80))
    f1 = ImageFont.truetype(FONT_BOLD, 58)
    f2 = ImageFont.truetype(FONT, 30)
    d.text((80, 290), "SMARTGLASSES FOR", font=f1, fill=(255, 255, 255))
    d.text((80, 360), "LUXURY HOSPITALITY", font=f1, fill=(255, 255, 255))
    d.text((80, 460), "Hands-free photos, music & AI for your guests", font=f2, fill=(210, 200, 240))
    d.text((80, 510), "Innometrics  ·  Greece · Dubai · Maldives", font=f2, fill=(170, 160, 220))
    img.save(ROOT / "public" / "og-image.jpg", "JPEG", quality=88)


if __name__ == "__main__":
    for spec in IMAGES:
        target = OUT / spec[0]
        if not target.exists():
            placeholder(*spec)
            print("created", target.name)
    og_image()
    print("created og-image.jpg")
