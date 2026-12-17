from datetime import datetime
from zoneinfo import ZoneInfo

from flask import Flask, jsonify, render_template

app = Flask(__name__)
BRASILIA = ZoneInfo("America/Sao_Paulo")


def countdown_state():
    now = datetime.now(BRASILIA)
    target_year = now.year + 1
    target = datetime(target_year, 1, 1, 0, 0, 0, tzinfo=BRASILIA)
    remaining_ms = max(0, int((target - now).total_seconds() * 1000))
    return {
        "now_iso": now.isoformat(),
        "remaining_ms": remaining_ms,
        "target_year": target_year,
        "timezone": "America/Sao_Paulo",
    }


@app.get("/")
def home():
    return render_template("index.html", clock=countdown_state())


@app.get("/health")
def health():
    return jsonify({"ok": True, "timezone": "America/Sao_Paulo"})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
