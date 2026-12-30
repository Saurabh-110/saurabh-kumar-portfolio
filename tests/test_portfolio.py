"""Offline Chromium regression checks for the portfolio. No server required."""
import os
import unittest
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = "http://localhost/portfolio/"


class TourTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.addClassCleanup(cls.pw.stop)
        cls.browser = cls.pw.chromium.launch(
            executable_path=os.getenv("PLAYWRIGHT_CHROMIUM_EXECUTABLE"),
            args=["--disable-webgl"],
        )
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.requests, self.errors = [], []
        self.page = self.browser.new_page(reduced_motion="reduce")
        self.addCleanup(self.page.close)
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.route("**/*", self.serve)
        self.page.goto(URL)
        self.page.evaluate("document.fonts.ready")
        expect(self.page.locator("#markers .pin")).to_have_count(4)

    def serve(self, route):
        url = route.request.url
        if not url.startswith(URL):
            return route.abort()
        name = urlsplit(url).path[len("/portfolio/"):] or "index.html"
        self.requests.append(name)
        path = (ROOT / name).resolve()
        if ROOT not in path.parents or not path.is_file():
            self.errors.append(name)
            return route.fulfill(status=404)
        route.fulfill(path=path)

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def test_phone_map(self):
        for w, h in [(320, 568), (375, 667), (390, 844), (820, 541)]:
            with self.subTest(viewport=(w, h)):
                self.page.set_viewport_size({"width": w, "height": h})
                self.page.wait_for_function("""() => {
                    const boxes = [...document.querySelectorAll('header,.pin')]
                        .map(el => el.getBoundingClientRect());
                    return boxes.every((a,i) => a.width && a.left >= 0 && a.right <= innerWidth &&
                        boxes.slice(i+1).every(b => a.right <= b.left || a.left >= b.right ||
                            a.top >= b.bottom || a.bottom <= b.top));
                }""", timeout=3000)

    def test_short_screens(self):
        for w, h in [(320, 480), (568, 320), (812, 375), (844, 390)]:
            self.page.set_viewport_size({"width": w, "height": h})
            for chapter in self.page.locator("section").all():
                with self.subTest(width=w, chapter=chapter.get_attribute("id")):
                    chapter.evaluate("s => s.scrollIntoView({block:'end', behavior:'instant'})")
                    button = chapter.locator("a").last
                    expect(button).to_have_css("pointer-events", "auto")
                    button.click(trial=True, timeout=2000)

    def test_direct_links_and_reduced_motion(self):
        self.page.goto(URL + "#data")
        self.page.goto(URL + "#work")
        expect(self.page.locator("#panel .project")).to_have_count(6)
        for project in ("olist", "blast", "ore", "path", "tutor", "rock"):
            self.page.click(f'.project[href="#{project}-notes"]')
            expect(self.page.locator("#ride")).to_be_hidden()
            expect(self.page.locator("#sheet .shot")).to_be_visible()
            self.page.click("#all")
        self.page.keyboard.press("Escape")
        expect(self.page.locator("#panel")).to_be_hidden()
        self.assertFalse(any(p.endswith(("world.js", "landscape.js", "three.js"))
                             or p.startswith("assets/road-") for p in self.requests))

    def test_zoom_reset(self):
        for button in ("plus", "minus"):
            for _ in range(4):
                self.page.click("#" + button)
            expect(self.page.locator("#markers")).to_be_hidden()
            self.page.click("#reset")
            expect(self.page.locator("#markers")).to_be_visible()
        self.page.goto(URL + "#data")
        self.page.wait_for_function("document.querySelector('#still').style.transform.includes('scale(1.32)')")
        self.page.click("#plus")
        self.page.wait_for_function("document.querySelector('#still').getBoundingClientRect().width > innerWidth")

    def test_reroute_and_skip(self):
        self.page.emulate_media(reduced_motion="no-preference")
        self.page.click('#home a[href="#work"]')
        self.assertFalse(any(p.startswith("assets/road-") for p in self.requests))
        self.page.click('.project[href="#path-notes"]')
        self.page.click("#reroute")
        self.page.click('.project[href="#blast-notes"]')
        expect(self.page.locator("#destination")).to_have_text("Blast research")
        self.page.click("#skip")
        expect(self.page.locator("#sheet h2")).to_contain_text("BlastIQ")
        self.page.keyboard.press("Escape")
        expect(self.page.locator("#markers")).to_be_visible()
