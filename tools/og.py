"""The pictures a shared link shows: public/og/{slug}.jpg, and home.jpg.

Not a landmark and not Blender. Each one is a screenshot of this site: the
project's plate on the /work stage, live, beside its title, and the front page's
beach with the name over it. No other words, so one picture does for three
languages. Run it when a plate or a title changes:

    npm run build && npm run preview -- --port 4173
    pip install playwright && python3 -m playwright install chromium
    python3 tools/og.py [http://localhost:4173] [slug ...]

1200 x 630, which is what LinkedIn, Slack, WhatsApp and X crop to, and JPEG,
because not all of them read AVIF.
"""
import base64, os, re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/og'
args = sys.argv[1:]
base = args.pop(0) if args and args[0].startswith('http') else 'http://localhost:4173'
titles = {f.name.split('.')[0]: re.search(r'^title: (.+)$', f.read_text(), re.M)[1]
          for f in sorted((ROOT / 'src/content/projects').glob('*.en.mdx'))}
wanted = args or ['home', *titles]

CARD = """<style>
@font-face { font-family: serif1; src: url(data:font/woff2;base64,%(font)s) }
body { margin: 0; width: 1200px; height: 630px; background: #0b0c0f; color: #e7e4dd; overflow: hidden }
img.plate { position: absolute; right: 24px; top: 0; height: 630px;
  mask: linear-gradient(90deg, transparent, #000 12%%, #000 92%%, transparent) }
div { position: absolute; left: 72px; top: 0; width: 590px; height: 630px; display: grid; align-content: center; gap: 22px }
h1 { margin: 0; font: 400 92px/1.04 serif1 }
p { margin: 0; font: 500 27px/1.3 system-ui, sans-serif; color: #5ee0ee }
</style><img class=plate src="data:image/png;base64,%(plate)s"><div><h1>%(title)s</h1><p>pinchs.be</p></div>"""

b64 = lambda data: base64.b64encode(data).decode()

OUT.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.environ.get('CHROME'),
        args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])

    if 'home' in wanted:
        page = browser.new_page(viewport={'width': 1200, 'height': 630}, color_scheme='dark')
        page.goto(f'{base}/en')
        page.add_style_tag(content="""
            .topbar, .tagline, .reach, .intro .label, .shelf { display: none !important }
            .home { --sea-h: 19rem !important }
            .intro { padding: 0 !important }""")
        page.wait_for_timeout(4000)
        page.screenshot(path=OUT / 'home.jpg', type='jpeg', quality=86)

    stage = browser.new_page(viewport={'width': 1500, 'height': 900}, device_scale_factor=2, color_scheme='dark')
    stage.goto(f'{base}/en/work')
    card = browser.new_page(viewport={'width': 1200, 'height': 630})
    font = b64((ROOT / 'src/assets/fonts/young-serif.woff2').read_bytes())
    for slug in wanted:
        if slug == 'home':
            continue
        stage.evaluate("id => document.getElementById(id).scrollIntoView({ block: 'center', behavior: 'instant' })", f'p-{slug}')
        stage.wait_for_timeout(6000)  # the slide's swipe, and the plate waking up
        box = stage.locator('.slide[data-at=on] .plate').bounding_box()
        card.set_content(CARD % {'font': font, 'title': titles[slug], 'plate': b64(stage.screenshot(clip=box))})
        card.evaluate('document.fonts.ready')
        card.wait_for_timeout(300)
        card.screenshot(path=OUT / f'{slug}.jpg', type='jpeg', quality=86)
    browser.close()
