#!/usr/bin/env python3
"""python3 dataserve.py PORT DIST CDN_FOLDER_URL [GEOJSON_DIR]

Serve the built site of DIST, and under /data the GeoJSON files of
GEOJSON_DIR. Every other data file redirects to CDN_FOLDER_URL. Use it to try
changed GeoJSON files before an upload: build the site with
VITE_DATA_URL=http://127.0.0.1:PORT/data."""
import os
import re
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import quote, unquote

PORT = int(sys.argv[1])
DIST = os.path.realpath(sys.argv[2])
CDN = sys.argv[3].rstrip("/")
LOCAL = os.path.realpath(sys.argv[4]) if len(sys.argv) > 4 else None
# The characters of the data file names. A path with another character
# (a line break, for example) gets a 400.
SAFE = re.compile(r"[A-Za-z0-9_.\-/ ]+")


def inside(base, rest):
    """The file `rest` under `base`, or None when the path leaves `base`."""
    full = os.path.normpath(os.path.join(base, rest))
    if not full.startswith(base + os.sep):
        return None
    return full


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIST, **kwargs)

    def do_GET(self):
        path = unquote(self.path.split("?")[0])
        if not SAFE.fullmatch(path) or ".." in path.split("/"):
            self.send_error(400)
            return
        if path.startswith("/data/"):
            rest = path[len("/data/"):]
            local = inside(LOCAL, rest) if LOCAL and rest.endswith(".geojson") else None
            if local and os.path.isfile(local):
                with open(local, "rb") as file:
                    body = file.read()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(body)
                return
            self.send_response(302)
            self.send_header("Location", f"{CDN}/{quote(rest)}")
            self.end_headers()
            return
        # Single page app: a path that is not a file gives index.html.
        file = inside(DIST, path.lstrip("/"))
        if not file or not os.path.isfile(file):
            self.path = "/index.html"
        super().do_GET()

    def log_message(self, *args):
        pass


# Only this computer can reach the server.
ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
