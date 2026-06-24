# -*- coding: utf-8 -*-
"""桥梁计划 · 家长介绍 PPT（简洁科技风）"""

from __future__ import annotations

import re
from pathlib import Path

import openpyxl
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

ROOT = Path(__file__).resolve().parents[2]
DATA = Path(__file__).resolve().parents[1] / "其它data"
LOGO = ROOT / "backgroundinfor" / "千殊logo.png"
BADGE_DIR = DATA / "团队校徽展示"
ROSTER = DATA / "团队流动名单.xlsx"
OUTPUT = DATA / "桥梁计划_家长介绍.pptx"
OUTPUT_ALT = DATA / "桥梁计划_家长介绍_新版.pptx"

TITLE_FONT = "Microsoft YaHei"
BODY_FONT = "Microsoft YaHei"

# 统一科技配色
C = {
    "navy": RGBColor(0x1D, 0x42, 0x6D),
    "navy_deep": RGBColor(0x14, 0x2D, 0x4A),
    "pale": RGBColor(0xE3, 0xF0, 0xF6),
    "panel": RGBColor(0xED, 0xF0, 0xF4),
    "white": RGBColor(0xFF, 0xFF, 0xFF),
    "ink": RGBColor(0x1A, 0x1A, 0x1A),
    "muted": RGBColor(0x6B, 0x7A, 0x8C),
    "blue": RGBColor(0x2E, 0x75, 0xB6),
    "blue_light": RGBColor(0x5B, 0x9B, 0xD5),
    "line": RGBColor(0xD0, 0xD8, 0xE2),
    "dot_dark": RGBColor(0x2A, 0x55, 0x82),
    "dot_light": RGBColor(0xC8, 0xD4, 0xDE),
    "accent": RGBColor(0x1D, 0x4E, 0xD8),
    "gold": RGBColor(0x9A, 0x7B, 0x2E),
}

SW = Inches(10)
SH = Inches(7.5)
SIDEBAR_W = Inches(2.35)
CONTENT_X = SIDEBAR_W + Inches(0.55)
CONTENT_W = SW - CONTENT_X - Inches(0.45)

SLOGAN_BRAND = "—— 响应国家号召，培养未来高科技人才 ——"
TEAM_PITCH = "我们是一群来自 985 的数理硕博学长团，\n为您和您的孩子提供专业的教育咨询！"

PACKAGES = [
    ("1v1 专业咨询", "¥1499 起", "硕博学长面对面，解读专业与前景"),
    ("数理素质测验·专业版", "¥499", "14 维测评 + Top5 专业推荐"),
    ("教育规划·水晶", "¥1999", "测验推荐 + 1 次学长咨询"),
    ("教育规划·白银", "¥2499", "水晶 + 北大心理联盟辅导"),
    ("教育规划·黄金", "¥4799", "测验 + 3 次咨询 + 心理辅导"),
]

ONLINE_CAMP_MAJORS = [
    ("凝聚态物理", "半导体与超导前沿"),
    ("量子物理/计算", "第二次量子革命"),
    ("引力天文", "黑洞探测与深空探索"),
    ("电子信息", "芯片与信号处理"),
    ("材料科学", "能源电池与新材料"),
    ("应用数学", "现代数学的魅力"),
    ("计算机/AI", "AI 学术底层逻辑"),
    ("生物应用", "生物技术与制药"),
]

ADVANTAGES_LEFT = [
    "985 / 中科院一线科研背景",
    "覆盖 17 个理工二级方向",
    "测评 + 咨询 + 全程跟进",
    "流程透明，节点可确认",
    "参考 2026 教育部专业目录",
]

POLICY_POINTS = [
    ("国家导向", "加强中小学科学教育，基础学科人才前移培养"),
    ("强基计划", "数学、物理等关键领域长期布局"),
    ("时代变革", "AI 与新质生产力重塑职业版图"),
    ("人才福利", "多地出台落户、补贴、科研资助等政策"),
]

FLOW_1V1 = [
    "沟通了解 · 选定套餐",
    "双方意愿确认 · 支付定金",
    "协调专业 / 学长 / 时间",
    "支付尾款 · 腾讯会议咨询",
    "记录归档 · 服务完成确认",
]


def load_roster():
    wb = openpyxl.load_workbook(ROSTER, data_only=True)
    ws = wb.active
    rows = []
    for r in ws.iter_rows(min_row=2, values_only=True):
        if not r or not r[0]:
            continue
        name, subject, school, status, field, note = (list(r) + [None] * 6)[:6]
        rows.append({
            "name": str(name).strip(),
            "subject": str(subject or "").strip(),
            "school": str(school or "").strip(),
            "field": str(field or subject or "").strip(),
        })
    wb.close()
    return rows


def surname_label(name: str) -> str:
    s = re.sub(r"[a-zA-Z]+", "", name)
    if not s:
        s = name[:1]
    return f"{s[0]}学长"


def school_badge_file(school: str) -> str:
    s = school or ""
    rules = [
        (r"北大|北京大学", "北大.png"),
        (r"南京大学", "南京大学.png"),
        (r"武汉大学", "武汉大学.png"),
        (r"同济大学", "同济大学.png"),
        (r"中国农业大学|中农", "中农大.png"),
        (r"中山大学", "中山大学.png"),
        (r"兰州大学", "兰大.png"),
        (r"中科院|天文台|高能|工程物理", "中科院.png"),
    ]
    for pat, fn in rules:
        if re.search(pat, s):
            return fn
    return "中科院.png"


def pick_capsule_members(roster, limit=12):
    seen_school = set()
    picked = []
    for m in roster:
        key = m["school"][:6]
        if key in seen_school and len(picked) > 6:
            continue
        seen_school.add(key)
        picked.append(m)
        if len(picked) >= limit:
            break
    if len(picked) < limit:
        for m in roster:
            if m not in picked:
                picked.append(m)
            if len(picked) >= limit:
                break
    return picked


def plain_bg(slide, color=None):
    slide.background.fill.solid()
    slide.background.fill.fore_color.rgb = color or C["panel"]


def dot_grid(slide, left, top, width, height, dark=False):
    color = C["dot_dark"] if dark else C["dot_light"]
    step = Inches(0.42)
    dot = Inches(0.03)
    x = left + Inches(0.15)
    limit_x = left + width - Inches(0.1)
    limit_y = top + height - Inches(0.1)
    while x < limit_x:
        y = top + Inches(0.15)
        while y < limit_y:
            sh = slide.shapes.add_shape(MSO_SHAPE.OVAL, x, y, dot, dot)
            sh.fill.solid()
            sh.fill.fore_color.rgb = color
            sh.line.fill.background()
            y += step
        x += step


def rect(slide, l, t, w, h, fill, line=None, rounded=False, pill=False):
    kind = MSO_SHAPE.ROUNDED_RECTANGLE if (rounded or pill) else MSO_SHAPE.RECTANGLE
    sh = slide.shapes.add_shape(kind, l, t, w, h)
    sh.fill.solid()
    sh.fill.fore_color.rgb = fill
    if line:
        sh.line.color.rgb = line
        sh.line.width = Pt(0.75)
    else:
        sh.line.fill.background()
    if pill:
        try:
            sh.adjustments[0] = 0.5
        except Exception:
            pass
    elif rounded:
        try:
            sh.adjustments[0] = 0.12
        except Exception:
            pass
    return sh


def tb(slide, l, t, w, h):
    box = slide.shapes.add_textbox(l, t, w, h)
    box.text_frame.word_wrap = True
    return box.text_frame


def run(p, text, size=16, bold=False, color=None, font=TITLE_FONT, align=PP_ALIGN.LEFT, sa=6):
    if not p.runs:
        p.text = ""
    r = p.runs[0] if p.runs else p.add_run()
    r.text = text
    r.font.name = font
    r.font.size = Pt(size)
    r.font.bold = bold
    r.font.color.rgb = color or C["ink"]
    p.alignment = align
    p.space_after = Pt(sa)


def sidebar(slide):
    rect(slide, 0, 0, SIDEBAR_W, SH, C["navy"])
    dot_grid(slide, 0, 0, SIDEBAR_W, SH, dark=True)
    if LOGO.exists():
        rect(slide, Inches(0.55), Inches(0.55), Inches(1.25), Inches(1.25), C["white"])
        slide.shapes.add_picture(str(LOGO), Inches(0.62), Inches(0.62), width=Inches(1.1))
    tf = tb(slide, Inches(0.45), Inches(2.0), Inches(1.45), Inches(0.5))
    run(tf.paragraphs[0], "千殊教育", 13, True, C["white"], TITLE_FONT, PP_ALIGN.CENTER)
    tf = tb(slide, Inches(0.35), SH - Inches(0.55), Inches(1.65), Inches(0.35))
    run(tf.paragraphs[0], "trillionsage.com", 9, False, C["blue_light"], BODY_FONT, PP_ALIGN.CENTER)


def content_area(slide):
    plain_bg(slide, C["panel"])
    rect(slide, SIDEBAR_W, 0, SW - SIDEBAR_W, SH, C["panel"])
    dot_grid(slide, SIDEBAR_W, 0, SW - SIDEBAR_W, SH, dark=False)
    sidebar(slide)


def page_header(slide, title, subtitle=""):
    tf = tb(slide, CONTENT_X, Inches(0.42), CONTENT_W, Inches(0.55))
    run(tf.paragraphs[0], title, 26, True, C["blue"], TITLE_FONT)
    y = Inches(1.0)
    if subtitle:
        tf2 = tb(slide, CONTENT_X, Inches(0.92), CONTENT_W, Inches(0.4))
        run(tf2.paragraphs[0], subtitle, 12, False, C["muted"], BODY_FONT)
        y = Inches(1.28)
    rect(slide, CONTENT_X, y, CONTENT_W, Inches(0.01), C["line"])
    return y + Inches(0.22)


def footer(slide, n):
    rect(slide, CONTENT_X, Inches(7.08), CONTENT_W, Inches(0.01), C["line"])
    tf = tb(slide, CONTENT_X, Inches(7.14), Inches(5), Inches(0.28))
    run(tf.paragraphs[0], "千殊教育 TrillionSage · 桥梁计划", 9, color=C["muted"], font=BODY_FONT)
    tf2 = tb(slide, SW - Inches(0.85), Inches(7.12), Inches(0.45), Inches(0.28))
    run(tf2.paragraphs[0], str(n), 9, color=C["muted"], align=PP_ALIGN.RIGHT, font=BODY_FONT)


def capsule_card(slide, x, y, w, h, member):
    # 漂浮阴影
    rect(slide, x + Inches(0.04), y + Inches(0.04), w, h, C["line"], pill=True)
    pill = rect(slide, x, y, w, h, C["white"], C["blue"], pill=True)
    badge_d = h - Inches(0.06)
    badge_x = x + Inches(0.03)
    badge_y = y + (h - badge_d) / 2
    circle = slide.shapes.add_shape(MSO_SHAPE.OVAL, badge_x, badge_y, badge_d, badge_d)
    circle.fill.solid()
    circle.fill.fore_color.rgb = C["pale"]
    circle.line.color.rgb = C["line"]
    circle.line.width = Pt(0.5)
    badge_fn = school_badge_file(member["school"])
    bp = BADGE_DIR / badge_fn
    if bp.exists():
        inset = Inches(0.04)
        slide.shapes.add_picture(
            str(bp), badge_x + inset, badge_y + inset,
            width=badge_d - inset * 2, height=badge_d - inset * 2,
        )
    label = surname_label(member["name"])
    field = member["field"][:12] if member["field"] else member["subject"][:10]
    tx = badge_x + badge_d + Inches(0.1)
    tw = w - (tx - x) - Inches(0.08)
    tf = tb(slide, tx, y + Inches(0.1), tw, h - Inches(0.15))
    run(tf.paragraphs[0], label, 11, True, C["blue"], TITLE_FONT, sa=2)
    p = tf.add_paragraph()
    run(p, field, 9, False, C["muted"], BODY_FONT, sa=0)
    return pill


def slide_cover(prs, n=1):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    plain_bg(slide, C["pale"])
    tf = tb(slide, Inches(1.5), Inches(1.0), Inches(7.0), Inches(0.85))
    run(tf.paragraphs[0], "桥梁计划", 42, True, C["blue_light"], TITLE_FONT, PP_ALIGN.CENTER)
    tf = tb(slide, Inches(1.5), Inches(1.75), Inches(7.0), Inches(0.55))
    run(tf.paragraphs[0], "高考志愿规划", 22, True, C["ink"], TITLE_FONT, PP_ALIGN.CENTER)
    tf = tb(slide, Inches(1.5), Inches(2.25), Inches(7.0), Inches(0.4))
    run(tf.paragraphs[0], "千殊教育 · 家长服务介绍", 13, False, C["muted"], BODY_FONT, PP_ALIGN.CENTER)
    badges = sorted(BADGE_DIR.glob("*.png"))
    bw = Inches(0.78)
    gap = Inches(0.2)
    total_w = len(badges) * bw + max(0, len(badges) - 1) * gap
    x0 = (SW - total_w) / 2
    y0 = Inches(3.35)
    for i, p in enumerate(badges):
        slide.shapes.add_picture(str(p), x0 + i * (bw + gap), y0, width=bw, height=bw)
    tf = tb(slide, Inches(1.5), Inches(4.35), Inches(7.0), Inches(0.35))
    run(tf.paragraphs[0], "（团队校徽展示）", 11, False, C["muted"], BODY_FONT, PP_ALIGN.CENTER)
    rect(slide, Inches(1.8), Inches(5.55), Inches(2.2), Inches(0.01), C["blue"])
    rect(slide, Inches(6.0), Inches(5.55), Inches(2.2), Inches(0.01), C["blue"])
    tf = tb(slide, Inches(1.2), Inches(5.75), Inches(8.6), Inches(0.5))
    run(tf.paragraphs[0], SLOGAN_BRAND, 13, False, C["blue"], TITLE_FONT, PP_ALIGN.CENTER)
    tf = tb(slide, Inches(8.9), Inches(7.12), Inches(0.45), Inches(0.28))
    run(tf.paragraphs[0], str(n), 9, color=C["muted"], align=PP_ALIGN.RIGHT, font=BODY_FONT)


def slide_team(prs, n):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    content_area(slide)
    y = page_header(slide, "桥梁计划", "Bridge Plan · 团队介绍")
    tf = tb(slide, CONTENT_X, y, CONTENT_W, Inches(0.4))
    run(tf.paragraphs[0], "响应国家号召，培养未来高科技人才", 12, False, C["muted"], TITLE_FONT, sa=8)
    tf = tb(slide, CONTENT_X, y + Inches(0.45), CONTENT_W, Inches(1.5))
    run(tf.paragraphs[0], TEAM_PITCH, 17, True, C["ink"], TITLE_FONT, sa=10)
    bullets = [
        "理工素养测评",
        "专业方向规划",
        "985 硕博 1v1 咨询",
    ]
    for i, b in enumerate(bullets):
        yy = y + Inches(2.1) + i * Inches(0.55)
        rect(slide, CONTENT_X, yy + Inches(0.12), Inches(0.1), Inches(0.1), C["blue"])
        tf = tb(slide, CONTENT_X + Inches(0.22), yy, CONTENT_W - Inches(0.3), Inches(0.45))
        run(tf.paragraphs[0], b, 14, False, C["ink"], TITLE_FONT)
    rect(slide, CONTENT_X, y + Inches(3.85), CONTENT_W, Inches(1.2), C["white"], C["line"], rounded=True)
    tf2 = tb(slide, CONTENT_X + Inches(0.22), y + Inches(4.05), CONTENT_W - Inches(0.4), Inches(0.9))
    run(tf2.paragraphs[0], "我们深知：", 13, True, C["blue"], TITLE_FONT)
    p = tf2.add_paragraph()
    run(p, "选科、选专业，不只是填一张志愿表，而是为孩子的科技时代抢占认知先机。", 13, False, C["ink"], TITLE_FONT)
    footer(slide, n)


def slide_advantages(prs, roster, n):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    plain_bg(slide, C["panel"])
    dot_grid(slide, 0, 0, SW, SH, dark=False)

    # 左 30% 深蓝侧栏
    left_w = Inches(3.0)
    rect(slide, 0, 0, left_w, SH, C["navy"])
    dot_grid(slide, 0, 0, left_w, SH, dark=True)
    if LOGO.exists():
        rect(slide, Inches(0.85), Inches(0.5), Inches(1.3), Inches(1.3), C["white"])
        slide.shapes.add_picture(str(LOGO), Inches(0.92), Inches(0.57), width=Inches(1.15))
    tf = tb(slide, Inches(0.45), Inches(2.05), left_w - Inches(0.7), Inches(0.45))
    run(tf.paragraphs[0], "核心优势", 18, True, C["white"], TITLE_FONT, sa=12)
    tf = tb(slide, Inches(0.45), Inches(2.55), left_w - Inches(0.55), Inches(4.5))
    for i, line in enumerate(ADVANTAGES_LEFT):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        run(p, "▸ " + line, 12, False, C["white"], TITLE_FONT, sa=10)

    # 右 70% 胶囊漂浮区
    rx = left_w + Inches(0.35)
    rw = SW - rx - Inches(0.35)
    tf = tb(slide, rx, Inches(0.42), rw, Inches(0.55))
    run(tf.paragraphs[0], "流动学长团队", 24, True, C["blue"], TITLE_FONT)
    tf2 = tb(slide, rx, Inches(0.95), rw, Inches(0.35))
    run(tf2.paragraphs[0], "覆盖多所高校 · 多理工方向 · 持续更新", 11, False, C["muted"], BODY_FONT)
    rect(slide, rx, Inches(1.28), rw, Inches(0.01), C["line"])

    members = pick_capsule_members(roster, 12)
    cw, ch = Inches(2.85), Inches(0.58)
    positions = [
        (0.0, 0.1), (3.05, 0.0), (0.25, 1.2), (3.1, 1.05),
        (0.0, 2.3), (3.0, 2.15), (0.35, 3.4), (3.15, 3.25),
        (0.1, 4.5), (3.05, 4.35), (1.5, 0.55), (1.55, 2.75),
    ]
    area_y = Inches(1.45)
    for m, (px, py) in zip(members, positions):
        capsule_card(slide, rx + Inches(px), area_y + Inches(py), cw, ch, m)

    tf = tb(slide, SW - Inches(0.85), Inches(7.12), Inches(0.45), Inches(0.28))
    run(tf.paragraphs[0], str(n), 9, color=C["muted"], align=PP_ALIGN.RIGHT, font=BODY_FONT)


def slide_era(prs, n):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    content_area(slide)
    y = page_header(slide, "时代所趋", "国家大力支持 · 科技变革在即 · 信息就是先机")
    tf = tb(slide, CONTENT_X, y, CONTENT_W, Inches(0.55))
    run(tf.paragraphs[0], "只有把握信息，才不会让孩子被时代淘汰", 15, True, C["accent"], TITLE_FONT, sa=8)
    cw, ch = Inches(3.55), Inches(1.2)
    for i, (t, d) in enumerate(POLICY_POINTS):
        col, row = i % 2, i // 2
        x = CONTENT_X if col == 0 else CONTENT_X + Inches(3.7)
        yy = y + Inches(0.7) + row * (ch + Inches(0.12))
        rect(slide, x, yy, cw, ch, C["white"], C["line"], rounded=True)
        rect(slide, x, yy, Inches(0.05), ch, C["blue"])
        tf = tb(slide, x + Inches(0.18), yy + Inches(0.14), cw - Inches(0.3), Inches(0.95))
        run(tf.paragraphs[0], t, 13, True, C["blue"], TITLE_FONT)
        p = tf.add_paragraph()
        run(p, d, 10, False, C["ink"], BODY_FONT)
    tf = tb(slide, CONTENT_X, Inches(5.7), CONTENT_W, Inches(0.9))
    run(tf.paragraphs[0], "举例：多地推出青年科技人才落户补贴、购房支持、科研启动经费；", 11, False, C["muted"], BODY_FONT)
    p = tf.add_paragraph()
    run(p, "「强基计划」持续招生；中小学科学教育纳入长期布局——现在布局，正当其时。", 11, True, C["blue"], TITLE_FONT)
    footer(slide, n)


def slide_packages(prs, n):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    content_area(slide)
    y = page_header(slide, "产品套餐", "模块化选择，按需组合")
    cols = 3
    cw, ch = Inches(2.15), Inches(1.35)
    for i, (name, price, desc) in enumerate(PACKAGES):
        col, row = i % cols, i // cols
        x = CONTENT_X + col * (cw + Inches(0.12))
        yy = y + row * (ch + Inches(0.1))
        rect(slide, x, yy, cw, ch, C["white"], C["line"], rounded=True)
        rect(slide, x, yy, cw, Inches(0.34), C["navy"])
        tf = tb(slide, x + Inches(0.1), yy + Inches(0.05), cw - Inches(0.18), Inches(0.28))
        run(tf.paragraphs[0], name, 10, True, C["white"], TITLE_FONT, align=PP_ALIGN.CENTER)
        tf = tb(slide, x + Inches(0.1), yy + Inches(0.42), cw - Inches(0.18), Inches(0.85))
        run(tf.paragraphs[0], price, 15, True, C["blue"], TITLE_FONT, align=PP_ALIGN.CENTER, sa=3)
        p = tf.add_paragraph()
        run(p, desc, 9, False, C["muted"], BODY_FONT, align=PP_ALIGN.CENTER)
    tf = tb(slide, CONTENT_X, Inches(6.35), CONTENT_W, Inches(0.4))
    run(tf.paragraphs[0], "另有「数理学科线上营」¥2499 —— 详见专页介绍", 11, True, C["gold"], TITLE_FONT, align=PP_ALIGN.CENTER)
    footer(slide, n)


def slide_quiz(prs, n):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    content_area(slide)
    y = page_header(slide, "数理素质测验", "科学测评 · 看清优势 · 匹配专业")
    items = [
        ("14 维全景", "覆盖思维习惯与能力自检，对标理工学术要求"),
        ("专业推荐", "参考 2026 教育部目录，Top5 理工方向"),
        ("可视化报告", "素质图景 + 匹配解读，一目了然"),
        ("两档选择", "体验版 8 维快速自检 / 专业版全面评估"),
    ]
    for i, (t, d) in enumerate(items):
        col, row = i % 2, i // 2
        x = CONTENT_X if col == 0 else CONTENT_X + Inches(3.7)
        yy = y + row * Inches(1.45)
        rect(slide, x, yy, Inches(3.55), Inches(1.25), C["white"], C["line"], rounded=True)
        tf = tb(slide, x + Inches(0.18), yy + Inches(0.18), Inches(3.2), Inches(0.95))
        run(tf.paragraphs[0], t, 14, True, C["blue"], TITLE_FONT)
        p = tf.add_paragraph()
        run(p, d, 10, False, C["ink"], BODY_FONT)
    rect(slide, CONTENT_X, Inches(5.65), CONTENT_W, Inches(0.85), C["white"], C["blue"], rounded=True)
    tf = tb(slide, CONTENT_X + Inches(0.2), Inches(5.85), CONTENT_W - Inches(0.35), Inches(0.55))
    run(tf.paragraphs[0], "专业版 ¥499（含测验 + 推荐）  |  体验版免费入口：trillionsage.com", 12, True, C["accent"], TITLE_FONT, align=PP_ALIGN.CENTER)
    footer(slide, n)


def slide_1v1_flow(prs, n):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    content_area(slide)
    y = page_header(slide, "1v1 专业咨询", "流程透明 · 全程监督 · 交付到位")
    tags = ["线上流程表实时同步", "双方节点勾选确认", "会议记录可追溯", "服务完成可导出 PDF"]
    tf = tb(slide, CONTENT_X, y, Inches(2.6), Inches(4.2))
    run(tf.paragraphs[0], "家长可放心", 15, True, C["blue"], TITLE_FONT, sa=10)
    for t in tags:
        p = tf.add_paragraph()
        run(p, "✓ " + t, 11, False, C["ink"], TITLE_FONT, sa=8)
    cx = CONTENT_X + Inches(3.0)
    bw = Inches(4.35)
    bh = Inches(0.65)
    gap = Inches(0.18)
    for i, step in enumerate(FLOW_1V1):
        yy = y + i * (bh + gap)
        rect(slide, cx, yy, bw, bh, C["white"], C["blue"], rounded=True)
        rect(slide, cx, yy, Inches(0.48), bh, C["navy"])
        tf = tb(slide, cx + Inches(0.1), yy + Inches(0.12), Inches(0.3), Inches(0.35))
        run(tf.paragraphs[0], str(i + 1), 12, True, C["white"], TITLE_FONT, align=PP_ALIGN.CENTER)
        tf = tb(slide, cx + Inches(0.58), yy + Inches(0.16), bw - Inches(0.7), Inches(0.4))
        run(tf.paragraphs[0], step, 12, True, C["ink"], TITLE_FONT)
        if i < len(FLOW_1V1) - 1:
            tf = tb(slide, cx + bw / 2 - Inches(0.08), yy + bh, Inches(0.16), gap)
            run(tf.paragraphs[0], "▼", 10, True, C["muted"], TITLE_FONT, align=PP_ALIGN.CENTER)
    footer(slide, n)


def slide_pkg_advantage(prs, n):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    content_area(slide)
    y = page_header(slide, "套餐独特优势", "白银 / 黄金套餐专属")
    rect(slide, CONTENT_X, y, CONTENT_W, Inches(2.0), C["white"], C["line"], rounded=True)
    if (BADGE_DIR / "北大.png").exists():
        slide.shapes.add_picture(str(BADGE_DIR / "北大.png"), CONTENT_X + Inches(0.3), y + Inches(0.4), width=Inches(0.85), height=Inches(0.85))
    tf = tb(slide, CONTENT_X + Inches(1.35), y + Inches(0.3), CONTENT_W - Inches(1.6), Inches(1.6))
    run(tf.paragraphs[0], "联盟北大心理辅导", 20, True, C["blue"], TITLE_FONT)
    p = tf.add_paragraph()
    run(p, "白银 / 黄金套餐含「联盟北大心理辅导卡」", 14, True, C["accent"], TITLE_FONT, sa=6)
    p = tf.add_paragraph()
    run(p, "合作咨询师：北京大学临床心理学博士背景，资深心理咨询经验", 12, False, C["ink"], BODY_FONT, sa=4)
    p = tf.add_paragraph()
    run(p, "关注学业压力、专业选择焦虑、亲子沟通，为家庭提供科学心理支持", 12, False, C["ink"], BODY_FONT)
    bullets = ["数理测评解决「往哪走」", "学长咨询解决「怎么走」", "心理辅导守护「走得稳」"]
    y2 = y + Inches(2.25)
    for i, b in enumerate(bullets):
        x = CONTENT_X + i * Inches(2.35)
        rect(slide, x, y2, Inches(2.2), Inches(1.0), C["white"], C["blue"], rounded=True)
        tf = tb(slide, x + Inches(0.12), y2 + Inches(0.28), Inches(1.95), Inches(0.5))
        run(tf.paragraphs[0], b, 11, True, C["blue"], TITLE_FONT, align=PP_ALIGN.CENTER)
    footer(slide, n)


def slide_camp(prs, n):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    content_area(slide)
    y = page_header(slide, "数理学科线上营", "2026 夏季 · ¥2499 / 人 · 满 15 人开团")
    tf = tb(slide, CONTENT_X, y, CONTENT_W, Inches(0.45))
    run(tf.paragraphs[0], "8 大潜力专业 · 3+1 科学讲解模式 · 腾讯会议直播 + 社群答疑", 12, True, C["blue"], TITLE_FONT)
    cw, ch = Inches(3.55), Inches(0.5)
    for i, (major, hint) in enumerate(ONLINE_CAMP_MAJORS):
        col, row = i % 2, i // 2
        x = CONTENT_X if col == 0 else CONTENT_X + Inches(3.7)
        yy = y + Inches(0.55) + row * (ch + Inches(0.06))
        rect(slide, x, yy, cw, ch, C["white"], C["line"], rounded=True)
        tf = tb(slide, x + Inches(0.12), yy + Inches(0.1), cw - Inches(0.2), Inches(0.35))
        run(tf.paragraphs[0], f"{major}  —  {hint}", 10, False, C["ink"], TITLE_FONT)
    rect(slide, CONTENT_X, Inches(5.9), CONTENT_W, Inches(0.8), C["white"], C["gold"], rounded=True)
    tf = tb(slide, CONTENT_X + Inches(0.18), Inches(6.05), CONTENT_W - Inches(0.3), Inches(0.6))
    run(tf.paragraphs[0], "附赠：588 元学长 1v1 咨询体验卡 + 数理素质测验体验版", 10, True, C["gold"], TITLE_FONT, align=PP_ALIGN.CENTER)
    p = tf.add_paragraph()
    run(p, "最小成本获得：拓展科学素养 · 了解大学专业 · 锚定科技兴趣 · 辅助职业规划", 9, False, C["muted"], BODY_FONT, align=PP_ALIGN.CENTER)
    footer(slide, n)


def slide_close(prs, n):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    plain_bg(slide, C["navy_deep"])
    dot_grid(slide, 0, 0, SW, SH, dark=True)
    if LOGO.exists():
        rect(slide, Inches(4.35), Inches(0.55), Inches(1.3), Inches(1.3), C["white"])
        slide.shapes.add_picture(str(LOGO), Inches(4.42), Inches(0.62), width=Inches(1.15))
    tf = tb(slide, Inches(1.0), Inches(2.1), Inches(8.0), Inches(1.1))
    run(tf.paragraphs[0], "如果希望孩子在科技时代不掉队", 22, True, C["white"], TITLE_FONT, PP_ALIGN.CENTER)
    p = tf.add_paragraph()
    run(p, "您购买的将是一个家庭的未来", 22, True, C["blue_light"], TITLE_FONT, PP_ALIGN.CENTER, sa=12)
    p = tf.add_paragraph()
    run(p, TEAM_PITCH.replace("\n", ""), 13, False, C["white"], TITLE_FONT, PP_ALIGN.CENTER, sa=14)
    rect(slide, Inches(2.4), Inches(4.5), Inches(5.2), Inches(1.3), C["white"], rounded=True)
    tf = tb(slide, Inches(2.55), Inches(4.68), Inches(4.9), Inches(1.0))
    run(tf.paragraphs[0], "报名联系", 13, True, C["blue"], TITLE_FONT, align=PP_ALIGN.CENTER)
    p = tf.add_paragraph()
    run(p, "队长 胡学长  133 6045 5457（微信同名）", 15, True, C["accent"], TITLE_FONT, align=PP_ALIGN.CENTER, sa=4)
    p = tf.add_paragraph()
    run(p, "trillionsage.com  ·  公众号：桥梁计划 Bridge", 10, False, C["muted"], BODY_FONT, align=PP_ALIGN.CENTER)
    tf = tb(slide, Inches(8.9), Inches(7.12), Inches(0.45), Inches(0.28))
    run(tf.paragraphs[0], str(n), 9, color=C["blue_light"], align=PP_ALIGN.RIGHT, font=BODY_FONT)


def main():
    roster = load_roster()
    prs = Presentation()
    prs.slide_width = SW
    prs.slide_height = SH
    for fn in [
        lambda: slide_cover(prs, 1),
        lambda: slide_team(prs, 2),
        lambda: slide_advantages(prs, roster, 3),
        lambda: slide_era(prs, 4),
        lambda: slide_packages(prs, 5),
        lambda: slide_quiz(prs, 6),
        lambda: slide_1v1_flow(prs, 7),
        lambda: slide_pkg_advantage(prs, 8),
        lambda: slide_camp(prs, 9),
        lambda: slide_close(prs, 10),
    ]:
        fn()
    for target in (OUTPUT, OUTPUT_ALT):
        try:
            prs.save(str(target))
            print(f"OK: {target}")
            break
        except PermissionError:
            continue
    else:
        print("ERR: 请关闭已打开的 pptx 后重试")


if __name__ == "__main__":
    main()
