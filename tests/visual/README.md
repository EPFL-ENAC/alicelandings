# Visual comparison of two builds

These scripts compare two builds of the site with pictures and numbers. Use them before a release, after a change of the map, or after a change of the data files. They are not part of CI: they need a real Chrome and several minutes.

## Setup

You need Node.js and Google Chrome. The scripts start the Chrome that is installed on your computer.

```bash
cd tests/visual
npm ci
```

## Compare production and dev

```bash
node states.mjs https://alicelandings.epfl.ch out/prod
node states.mjs https://alicelandings-dev.epfl.ch out/dev
node diff.mjs out/prod out/dev out/diff
```

`states.mjs` takes one picture for each page state: the welcome dialog, the start view at three zooms, three interviews together, one interview alone, three atlas layers, each background layer, the three dialogs, the page `/about`, and two views at phone size. It prints `SKIP` for a state that a site does not have.

`diff.mjs` prints, for each picture, the number and the share of pixels that differ, and writes a picture of them.

The page ticks one interview at random at the start. The scripts replace `Math.random` with a fixed value, so each run starts with the same interview.

Each picture is taken when two pictures in a row, 2 seconds apart, are the same. A picture taken on a timer can show a layer that is still loading.

## Compare each layer alone

```bash
node layers.mjs https://alicelandings-dev.epfl.ch out/layers
```

`layers.mjs` ticks each layer of the first three chapters alone and takes a picture of the map area. Run it on two builds and compare the two folders with `diff.mjs`.

## Try changed data files before an upload

`dataserve.py` serves a local build of the site and, under `/data`, the GeoJSON files of a local folder. Every other data file (styles, tiles, altitude) redirects to the CDN folder.

```bash
cd frontend
VITE_DATA_URL=http://127.0.0.1:8202/data npx vite build --outDir /tmp/dist-local
cd ../tests/visual
python3 dataserve.py 8202 /tmp/dist-local https://enacit4r-cdn-s3.epfl.ch/alicelandings/2026-12-11 ../../data/reupload/new
```

Start a second server on another port with no local folder. It then serves the same build with the original data, and you can compare the two with `layers.mjs` and `diff.mjs`. Build the site one time for each port, because the port is in `VITE_DATA_URL`.

## Pointer work and popups

```bash
node pointer.mjs https://alicelandings-dev.epfl.ch
```

`pointer.mjs` prints the popups that a fixed pointer path shows, and the number of canvas reads under a burst of 960 pointer events. Compare the output of two builds: the popups must be the same.

## Lighthouse

```bash
./lighthouse.sh dev https://alicelandings-dev.epfl.ch/plhebicite
```

Three desktop runs and three mobile runs. The reports go to `lhp/`.

## How to read a difference

- Production (Leaflet) and dev (OpenLayers) put thin lines on slightly different pixels. A layer with many thin lines has a share of some percent, and the shapes are the same. Look at the picture, not only at the number.
- Two runs of the same build on the same data give 0 pixels. If they do not, a layer was still loading, or the network failed during the run. Run it again before you search for a cause.
- A layer that is missing, or two layers in another order, changes tens of thousands of pixels in one area.
