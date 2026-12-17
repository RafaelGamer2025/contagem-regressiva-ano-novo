import re
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from app import app


class AppRoutesTest(unittest.TestCase):
    def setUp(self):
        app.config.update(TESTING=True)
        self.client = app.test_client()

    def test_home_has_clock_countdown_and_new_controls(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        body = response.get_data(as_text=True)
        self.assertIn("HORÁRIO DE BRASÍLIA", body)
        self.assertIn("accelerate-button", body)
        self.assertIn("skip-to-day31-button", body)
        self.assertIn("ANO", body)
        self.assertIn("PREPARA O CORAÇÃO", body)
        self.assertIn("NOVOOOO!", body)
        self.assertIn("fireworks-timer", body)
        self.assertIn("bite-gif", body)
        self.assertNotIn("BITE THE", body)
        self.assertIn("time-skip-overlay", body)
        self.assertIn("rift-count", body)
        self.assertIn("universe-scene", body)
        self.assertIn("king-crimson-audio", body)
        self.assertIn('id="heaven-audio"', body)
        self.assertIn("base.css", body)
        self.assertIn("America/Sao_Paulo", body)

    def test_health_route(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["timezone"], "America/Sao_Paulo")

    def test_audio_assets_are_served_as_mp3(self):
        filenames = (
            "crucified.mp3",
            "made-in-heaven.mp3",
            "time-skip.mp3",
            "bite-the-dust.mp3",
            "king-crimson-deactivation.mp3",
        )
        for filename in filenames:
            with self.subTest(filename=filename):
                response = self.client.get(f"/static/audio/{filename}")
                self.assertEqual(response.status_code, 200)
                self.assertIn("audio/mpeg", response.content_type)
                self.assertGreater(len(response.data), 1000)
                response.close()

    def test_bite_gif_is_served(self):
        response = self.client.get("/static/media/bite-the-dust.gif")
        self.assertEqual(response.status_code, 200)
        self.assertIn("image/gif", response.content_type)
        self.assertGreater(len(response.data), 100000)
        response.close()

    def test_base_stylesheet_is_served(self):
        response = self.client.get("/static/css/base.css")
        self.assertEqual(response.status_code, 200)
        self.assertIn("text/css", response.content_type)
        self.assertIn("visibility: hidden", response.get_data(as_text=True))
        response.close()

    def test_frontend_contains_outcome_logic(self):
        response = self.client.get("/static/js/app.js")
        self.assertEqual(response.status_code, 200)
        script = response.get_data(as_text=True)
        page_response = self.client.get("/")
        page = page_response.get_data(as_text=True)
        self.assertIn("Math.random() < 0.5", script)
        self.assertIn("beginTimeSkip()", script)
        self.assertIn("state.timeSkipRemaining = 5000", script)
        self.assertIn("state.newYearCelebration = newYearCelebration", script)
        self.assertIn("state.finalTenRemaining = 10000", script)
        self.assertIn("Math.floor((10000 - state.finalTenRemaining) / 1000)", script)
        self.assertIn("if (state.finalTenRemaining <= 0 && state.finalTenFinishTimer === null)", script)
        self.assertIn("ui.riftCracks[index].classList.add('opened')", script)
        self.assertIn("function beginTimeSkip(playAudio = true, manual = false)", script)
        self.assertIn("resolveAcceleratedEvent()", script)
        self.assertIn("function resolveNewYear()", script)
        accelerated_outcome = script.split("function resolveAcceleratedEvent()", 1)[1].split("\n  }", 1)[0]
        self.assertIn("if (Math.random() < 0.5)", accelerated_outcome)
        self.assertIn("beginBite()", accelerated_outcome)
        self.assertIn("startUniversalReset(true)", accelerated_outcome)
        self.assertIn("crucified.currentTime = 0", script)
        self.assertIn("heaven.play()", script)
        self.assertIn("state.accelerationUsed", script)
        self.assertIn("state.fireworksRemaining <= 60000", script)
        self.assertNotIn(">MADE IN HEAVEN<", page)
        self.assertNotIn("Voltamos para 31 de dezembro", script)
        self.assertGreaterEqual(page.count('class="fracture-branch"'), 10)
        skip_handler = script.split("function jumpToDay31() {", 1)[1].split("\n  }", 1)[0]
        self.assertIn("prepareManualTimeSkip(state)", skip_handler)
        self.assertIn("currentState.remaining = 10000", script)
        self.assertIn("currentState.manualTimeSkip = true", script)
        self.assertIn("currentState.accelerationUsed = false", script)
        self.assertNotIn("beginTimeSkip(false, true)", skip_handler)
        self.assertIn("timeSkipAudio.play()", skip_handler)
        final_ten_handler = script.split("function beginFinalTenSeconds() {", 1)[1].split(
            "\n  }", 1
        )[0]
        self.assertIn("kingCrimson.play()", final_ten_handler)
        countdown_frame = script.split("if (state.phase === 'countdown') {", 1)[1].split(
            "} else if (state.phase === 'fireworks')", 1
        )[0]
        self.assertIn("if (state.manualTimeSkip)", countdown_frame)
        self.assertIn("beginTimeSkip(false, true)", countdown_frame)
        response.close()
        page_response.close()

    def test_accelerating_then_manual_skip_uses_normal_outcome(self):
        cscript = shutil.which("cscript.exe") or shutil.which("cscript")
        if not cscript:
            self.skipTest("Windows Script Host is unavailable")

        response = self.client.get("/static/js/app.js")
        script = response.get_data(as_text=True)
        helper_names = (
            "prepareManualTimeSkip",
            "shouldResolveManualTimeSkipAsAccelerated",
            "shouldOpenManualRift",
        )
        helpers = []
        for name in helper_names:
            match = re.search(rf"  function {name}\([^)]*\) \{{[\s\S]*?\n  \}}", script)
            self.assertIsNotNone(match, f"Missing JavaScript helper: {name}")
            helpers.append(match.group(0).replace("  function ", "function ", 1))

        self.assertIn(
            "if (shouldResolveManualTimeSkipAsAccelerated(state)) resolveAcceleratedEvent();",
            script,
        )
        self.assertIn("shouldOpenManualRift(Math.random())", script)
        self.assertIn("beginFireworks(10000, true)", script)
        harness = "\n".join(helpers) + """
var state = { remaining: 0, manualTimeSkip: false, accelerationUsed: false };
state.accelerationUsed = true;
prepareManualTimeSkip(state);
if (state.remaining !== 10000 || state.manualTimeSkip !== true || state.accelerationUsed !== false) WScript.Quit(1);
if (shouldResolveManualTimeSkipAsAccelerated(state) !== false) WScript.Quit(2);
if (shouldOpenManualRift(0.099) !== true || shouldOpenManualRift(0.1) !== false || shouldOpenManualRift(0.9) !== false) WScript.Quit(3);
WScript.Echo("manual skip behavior passed");
"""
        with tempfile.TemporaryDirectory() as directory:
            script_path = Path(directory) / "manual_skip_test.js"
            script_path.write_text(harness, encoding="ascii")
            result = subprocess.run(
                [cscript, "//Nologo", str(script_path)],
                capture_output=True,
                text=True,
                timeout=5,
                check=False,
            )

        response.close()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("manual skip behavior passed", result.stdout)

    def test_bite_the_dust_has_full_screen_explosion_styles(self):
        response = self.client.get("/static/css/style.css")
        self.assertEqual(response.status_code, 200)
        stylesheet = response.get_data(as_text=True)
        self.assertIn(".bite-overlay.active::before", stylesheet)
        self.assertIn("@keyframes biteExplosion", stylesheet)
        self.assertIn("@keyframes biteShockwave", stylesheet)
        self.assertIn("width: 100%; height: 100%; object-fit: cover", stylesheet)
        self.assertIn("background-color: #020208", stylesheet)
        self.assertIn("background-size: 233px 197px", stylesheet)
        self.assertIn(".time-skip-overlay.counting .rift-count", stylesheet)
        self.assertIn(".fracture-progress.opened", stylesheet)
        response.close()


if __name__ == "__main__":
    unittest.main()
