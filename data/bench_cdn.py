#!/usr/bin/env python3
"""Compare the download time of the same files on several CDN hosts.

Usage: python3 bench_cdn.py [-n RUNS] [-f FOLDER] HOST [HOST...]
  -n  downloads per file and host, default 30
  -f  folder on the hosts, default alicelandings/2022-06-28

Each run downloads every file once from every host, host after host, so that
a change of the network during the test touches all hosts in the same way.
Each download is a new connection (DNS, TCP, TLS), as for a first visit.
The first run is not counted. Times are in milliseconds.
"""
import statistics as st
import subprocess
import sys

FILES = [
    ("tile .png", "interview/horizons/int_03_horizons/0/0/0.png", None),
    ("metadata.json", "atlas/cadre/01/metadata.json", None),
    ("district .geojson", "village/limites/village_limites.geojson", None),
    ("route .geojson", "interview/parcours/int_03_parcours.geojson", None),
    ("background .geojson", "general/repere/general_background_repere.geojson", None),
    (".tif range 64 kB", "general/dem_altitude/swisssurface3d-raster_2019_merged.tif", "1000000-1065535"),
]


def download(host, folder, path, byte_range):
    command = ["curl", "-s", "-o", "/dev/null", "-m", "120", "-H", "Accept-Encoding: gzip",
               "-w", "%{http_code} %{time_starttransfer} %{time_total} %{size_download}"]
    if byte_range:
        command += ["-r", byte_range]
    out = subprocess.run(command + [f"https://{host}/{folder}/{path}"],
                         capture_output=True, text=True).stdout.split()
    return out[0], float(out[1]) * 1000, float(out[2]) * 1000, int(out[3])


def main(argv):
    runs, folder, hosts = 30, "alicelandings/2022-06-28", []
    args = argv[1:]
    while args:
        arg = args.pop(0)
        if arg == "-n":
            runs = int(args.pop(0))
        elif arg == "-f":
            folder = args.pop(0)
        else:
            hosts.append(arg)
    if not hosts:
        sys.exit(__doc__)
    total = {(f[0], h): [] for f in FILES for h in hosts}
    first = {(f[0], h): [] for f in FILES for h in hosts}
    info = {}
    for run in range(runs + 1):
        for name, path, byte_range in FILES:
            for host in hosts:
                code, ttfb, time, size = download(host, folder, path, byte_range)
                info[(name, host)] = (code, size)
                if run:
                    total[(name, host)].append(time)
                    first[(name, host)].append(ttfb)
    print(f"{runs} downloads per cell, folder {folder}")
    print("file | host | HTTP | kB | total: mean ± std (min, median, max) | first byte: mean ± std")
    for name, _, _ in FILES:
        for host in hosts:
            t, f = total[(name, host)], first[(name, host)]
            code, size = info[(name, host)]
            print(f"{name} | {host} | {code} | {size / 1024:.0f} | "
                  f"{st.mean(t):.0f} ± {st.stdev(t):.0f} ({min(t):.0f}, {st.median(t):.0f}, {max(t):.0f}) | "
                  f"{st.mean(f):.0f} ± {st.stdev(f):.0f}")


if __name__ == "__main__":
    main(sys.argv)
