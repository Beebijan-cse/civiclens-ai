"""End-to-end HTTP smoke test against a live local Django + WhiteNoise + React SPA server."""

import json
import subprocess
import sys
import time
import urllib.request


def fetch(url, headers=None, method="GET", payload=None):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req_headers = dict(headers or {})
    if data is not None:
        req_headers.setdefault("Content-Type", "application/json")
    req = urllib.request.Request(url, data=data, headers=req_headers, method=method)
    with urllib.request.urlopen(req, timeout=5) as resp:
        return resp.status, dict(resp.headers), resp.read()


def main():
    base = "http://127.0.0.1:8011"
    proc = subprocess.Popen(
        [sys.executable, "manage.py", "runserver", "127.0.0.1:8011", "--noreload"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    try:
        ready = False
        for _ in range(40):
            try:
                status, _, _ = fetch(f"{base}/api/health")
                if status == 200:
                    ready = True
                    break
            except Exception:
                time.sleep(0.25)
        if not ready:
            proc.terminate()
            out, err = proc.communicate(timeout=5)
            raise AssertionError(
                f"Django server failed to start:\nSTDOUT:\n{out.decode(errors='ignore')}\nSTDERR:\n{err.decode(errors='ignore')}"
            )

        for route in ["/", "/report", "/dashboard", "/analysis/CL-2026-0002", "/tickets/CL-2026-0002"]:
            status, headers, body = fetch(f"{base}{route}")
            assert status == 200, f"SPA route {route} returned {status}"
            assert b'<div id="root"></div>' in body, f"SPA shell missing on {route}"
            assert headers.get("X-Content-Type-Options") == "nosniff"
            assert headers.get("X-Frame-Options") == "DENY"

        status, _, body = fetch(f"{base}/src/assets/images/sample_road_pothole_1795238442073.jpg")
        assert status == 200 and len(body) > 10000, "Sample image asset failed to load"

        status, _, body = fetch(f"{base}/api/health")
        health = json.loads(body)
        assert status == 200 and health["ok"] is True and health["database"] == "connected"

        status, _, body = fetch(f"{base}/api/stats")
        stats = json.loads(body)
        assert status == 200 and stats["total"] >= 6 and stats["bySeverity"]["Critical"] >= 1

        status, _, body = fetch(f"{base}/api/complaints?severity=Critical")
        complaints = json.loads(body)["complaints"]
        assert status == 200 and len(complaints) >= 1 and all(
            c["severity"] == "Critical" for c in complaints
        )

        status, _, body = fetch(f"{base}/api/complaints/CL-2026-0002")
        detail = json.loads(body)["complaint"]
        assert status == 200 and detail["ticket_id"] == "CL-2026-0002"

        status, _, body = fetch(
            f"{base}/api/complaints/CL-2026-0002",
            method="PATCH",
            payload={"note": "Live HTTP integration check", "actor": "QA Runner"},
        )
        updated = json.loads(body)["complaint"]
        assert status == 200 and updated["history"][0]["note"] == "Live HTTP integration check"

        print("ALL_INTEGRATION_CHECKS_PASSED")
    finally:
        proc.terminate()
        proc.wait(timeout=5)


if __name__ == "__main__":
    main()
