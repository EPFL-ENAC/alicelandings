#!/usr/bin/env python3
"""python3 dataserve.py PORT DIST CDN_FOLDER_URL [GEOJSON_DIR]

Serve the built site of DIST, and under /data the GeoJSON files of
GEOJSON_DIR. Every other data file redirects to CDN_FOLDER_URL. Use it to try
changed GeoJSON files before an upload: build the site with
VITE_DATA_URL=http://127.0.0.1:PORT/data."""
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT, DIST = int(sys.argv[1]), Path(sys.argv[2])
CDN = sys.argv[3].rstrip("/")
LOCAL = Path(sys.argv[4]).resolve() if len(sys.argv) > 4 else None


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DIST), **kwargs)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path.startswith("/data/"):
            rest = path[len("/data/"):]
            local = (LOCAL / rest).resolve() if LOCAL else None
            if local and path.endswith(".geojson") and LOCAL in local.parents and local.is_file():
                body = local.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(body)
                return
            self.send_response(302)
            self.send_header("Location", f"{CDN}/{rest}")
            self.end_headers()
            return
        # Single page app: a path that is not a file gives index.html.
        if not (DIST / path.lstrip("/")).is_file():
            self.path = "/index.html"
        super().do_GET()

    def log_message(self, *args):
        pass


ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
