"""Convert MEETING_AGENDA.txt to a formatted .docx."""
import re
from pathlib import Path
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_PARAGRAPH_ALIGNMENT

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "MEETING_AGENDA.txt"
DST = ROOT / "MEETING_AGENDA.docx"

MAROON = RGBColor(0x6B, 0x00, 0x00)
GOLD = RGBColor(0xC9, 0xA2, 0x27)
DARK = RGBColor(0x2A, 0x2A, 0x2A)


def add_runs_with_bold(paragraph, text):
    """Render *bold* spans as bold runs; everything else plain."""
    parts = re.split(r"(\*[^*]+\*)", text)
    for part in parts:
        if not part:
            continue
        if part.startswith("*") and part.endswith("*"):
            run = paragraph.add_run(part[1:-1])
            run.bold = True
        else:
            paragraph.add_run(part)


doc = Document()

# Page margins
for section in doc.sections:
    section.top_margin = Inches(0.7)
    section.bottom_margin = Inches(0.7)
    section.left_margin = Inches(0.9)
    section.right_margin = Inches(0.9)

# Default font
style = doc.styles["Normal"]
style.font.name = "Georgia"
style.font.size = Pt(11)

# Title
title = doc.add_paragraph()
title.alignment = WD_PARAGRAPH_ALIGNMENT.CENTER
run = title.add_run("SGMOC Souvenir")
run.font.name = "Georgia"
run.font.size = Pt(20)
run.bold = True
run.font.color.rgb = MAROON

subtitle = doc.add_paragraph()
subtitle.alignment = WD_PARAGRAPH_ALIGNMENT.CENTER
run = subtitle.add_run("Meeting Agenda")
run.font.name = "Georgia"
run.font.size = Pt(14)
run.italic = True
run.font.color.rgb = GOLD

# Divider
divider = doc.add_paragraph()
divider.alignment = WD_PARAGRAPH_ALIGNMENT.CENTER
divider.add_run("—" * 20).font.color.rgb = GOLD


def add_section(heading_text, color):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(14)
    p.paragraph_format.space_after = Pt(4)
    run = p.add_run(heading_text)
    run.font.name = "Georgia"
    run.font.size = Pt(13)
    run.bold = True
    run.font.color.rgb = color


def add_bullet(text, level=0):
    style_name = "List Bullet" if level == 0 else "List Bullet 2"
    p = doc.add_paragraph(style=style_name)
    p.paragraph_format.space_after = Pt(3)
    add_runs_with_bold(p, text)


# === Blockers ===
add_section("\U0001F534  Blockers before print", MAROON)
add_bullet("Clergy messages (pages 2–4) still drafts. Need actual text from H.H., H.G., Fr. Shibu — *who is chasing each?*")
add_bullet("Sponsor pages 19–20 still placeholders — need real Platinum & Gold sponsor content")
add_bullet("Print plan — vendor, quantity, target date, paper stock?")

# === Content needing review ===
add_section("\U0001F7E1  Content needing review", GOLD)
add_bullet("*In Memoriam (p5)* — Mathai Achen's family verify bishops/dates: deacon 1974 at Lakkoor; priesthood Apr 28 1975; Cor Episcopos 1996 by H.G. Mathews Mar Barnabas")
add_bullet("*Charter Families (p9)* — verify the 25 names from 1976–1980. Some entries ambiguous (e.g. \"Thomas Ninan / K. T. Ninan & Saramma\" — one family or two?)")
add_bullet("*The Beginnings (p6)* — anyone who knew Rev. Fr. Dr. Paul Varki to confirm article reads correctly? Two obscured words filled in [brackets]")
add_bullet("*History (p7)* — date conflicts:")
add_bullet("Founding venue: \"Church of the Savior Cathedral, 38th & Chestnut\" (per Mathai Achen's own writing) vs Milestones doc says \"3723 Chestnut St\" — which is right?", level=1)
add_bullet("Consecration date: souvenir says May 22–23, 2009 but Drive consecration photos are timestamped April 21–22, 2009", level=1)
add_bullet("Bishop name spelling — \"Mathews\" or \"Mathew\" Mar Athanasios?")

# === Missing ministry data ===
add_section("\U0001F7E1  Missing ministry data", GOLD)
add_bullet("Logos Ministry — VP, Secretary, Treasurer names")
add_bullet("GROW — Secretary, Treasurer names")
add_bullet("Good Samaritan — Coordinator name")
add_bullet("Print \"TBD\" or hold those pages?")

# === Nice-to-have ===
add_section("\U0001F7E2  Nice-to-have", RGBColor(0x2E, 0x7D, 0x32))
add_bullet("139 MB previous SGMOC souvenir PDF (in Drive) is image-only — worth OCR for more historical content/photos?")
add_bullet("Logo decision (Manoj's call) — JubileeLogo ver1 vs ver2")
add_bullet("Higher-res Paul Varki photo from family?")

# === Status ===
add_section("✅  Status", DARK)
p = doc.add_paragraph()
p.paragraph_format.space_after = Pt(2)
add_runs_with_bold(p, "27 pages + back cover, 7 member sponsorships built, all pages verified to print correctly.")
p = doc.add_paragraph()
run = p.add_run("Live: ")
link = p.add_run("https://mjoseph11.github.io/souvenir/")
link.font.color.rgb = RGBColor(0x00, 0x55, 0xAA)
link.underline = True

doc.save(DST)
print(f"Wrote {DST}")
