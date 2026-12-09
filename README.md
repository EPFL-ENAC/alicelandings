# Map pictures: Leaflet against OpenLayers

These pictures belong to pull request #80 (issue #79), which replaces Leaflet with OpenLayers. This branch holds only the pictures. It shares no history with `dev` and is not for a merge.

## Method

- Left: the Leaflet map of version 1.1.1, on `alicelandings-dev.epfl.ch`.
- Middle: the OpenLayers map, production build of the branch `feat/79-map-library`.
- Right: the OpenLayers picture in pale colors, with each pixel that differs in red.
- Each of the 29 top entries of the layer tree of `/plhebicite` was selected alone, in Chromium, in a window of 1280 by 900 pixels, at the start zoom and at pixel ratio 1. The picture is the map area, 950 by 560 pixels.
- A pixel is red when the sum of the differences of its three color channels is above 90 of 765. The zoom buttons are left out of the count.
- The comparison ran on PNG pictures. The files here are JPEG to keep the branch small.

## How to read the red

- Thin lines, text and icons: Leaflet drew them as SVG and OpenLayers draws them on a canvas. The edges are smoothed differently, and a shape can sit up to 1 pixel away. A thin line that moves by 1 pixel is red along its whole length.
- Dotted fills: the dots have the same size, spacing and color, but the dot grid does not start at the same point in every area. Where the two grids do not coincide, each dot is red.
- Image layers (tile pyramids): Leaflet put each tile on a whole pixel. OpenLayers draws at the exact position and resamples the image. A detailed image is then red in many places, although it is at the same position to within 1 pixel.
- The swisstopo layers use the same tile grid on both maps and are the same to the pixel.

## Layers

| Layer | Pixels that differ |
|---|---|
| [01 Interview 01](#l01) | 2.7% |
| [02 Interview 02](#l02) | 5.6% |
| [03 Interview 03](#l03) | 5.8% |
| [04 Interview 04](#l04) | 3.4% |
| [05 Interview 05](#l05) | 1.9% |
| [06 Interview 06](#l06) | 0.7% |
| [07 Interview 07](#l07) | 1.1% |
| [08 Interview 08](#l08) | 4.1% |
| [09 Interview 09](#l09) | 1.1% |
| [10 Interview 10](#l10) | 0.3% |
| [11 Interview 11](#l11) | 1.3% |
| [12 Interview 12](#l12) | 1.9% |
| [13 Interview 13](#l13) | 2.0% |
| [14 Interview 14](#l14) | 4.3% |
| [15 Interview 15](#l15) | 1.0% |
| [16 Attachement](#l16) | 9.0% |
| [17 Identité de la commune](#l17) | 7.4% |
| [18 Imaginaires et savoirs oraux](#l18) | 11.9% |
| [19 Expériences de mobilité](#l19) | 9.2% |
| [20 Dimensions non visuelles](#l20) | 7.6% |
| [21 Mémoire et temporalités plurielles](#l21) | 26.8% |
| [22 Bien-être et perception des risques](#l22) | 11.9% |
| [23 Pratiques situées](#l23) | 6.6% |
| [24 Territorialité](#l24) | 22.0% |
| [25 Écologies politiques](#l25) | 16.5% |
| [26 Fond de carte ALICE](#l26) | 10.8% |
| [27 Carte nationale (swisstopo)](#l27) | 0.0% |
| [28 Photo aérienne (swisstopo)](#l28) | 0.0% |
| [29 Grille kilométrique](#l29) | 0.4% |

<h3 id="l01">01 Interview 01: 2.7%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/01-leaflet.jpg"></td><td><img src="img/01-openlayers.jpg"></td><td><img src="img/01-diff.jpg"></td></tr></table>

<h3 id="l02">02 Interview 02: 5.6%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/02-leaflet.jpg"></td><td><img src="img/02-openlayers.jpg"></td><td><img src="img/02-diff.jpg"></td></tr></table>

<h3 id="l03">03 Interview 03: 5.8%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/03-leaflet.jpg"></td><td><img src="img/03-openlayers.jpg"></td><td><img src="img/03-diff.jpg"></td></tr></table>

<h3 id="l04">04 Interview 04: 3.4%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/04-leaflet.jpg"></td><td><img src="img/04-openlayers.jpg"></td><td><img src="img/04-diff.jpg"></td></tr></table>

<h3 id="l05">05 Interview 05: 1.9%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/05-leaflet.jpg"></td><td><img src="img/05-openlayers.jpg"></td><td><img src="img/05-diff.jpg"></td></tr></table>

<h3 id="l06">06 Interview 06: 0.7%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/06-leaflet.jpg"></td><td><img src="img/06-openlayers.jpg"></td><td><img src="img/06-diff.jpg"></td></tr></table>

<h3 id="l07">07 Interview 07: 1.1%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/07-leaflet.jpg"></td><td><img src="img/07-openlayers.jpg"></td><td><img src="img/07-diff.jpg"></td></tr></table>

<h3 id="l08">08 Interview 08: 4.1%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/08-leaflet.jpg"></td><td><img src="img/08-openlayers.jpg"></td><td><img src="img/08-diff.jpg"></td></tr></table>

<h3 id="l09">09 Interview 09: 1.1%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/09-leaflet.jpg"></td><td><img src="img/09-openlayers.jpg"></td><td><img src="img/09-diff.jpg"></td></tr></table>

<h3 id="l10">10 Interview 10: 0.3%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/10-leaflet.jpg"></td><td><img src="img/10-openlayers.jpg"></td><td><img src="img/10-diff.jpg"></td></tr></table>

<h3 id="l11">11 Interview 11: 1.3%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/11-leaflet.jpg"></td><td><img src="img/11-openlayers.jpg"></td><td><img src="img/11-diff.jpg"></td></tr></table>

<h3 id="l12">12 Interview 12: 1.9%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/12-leaflet.jpg"></td><td><img src="img/12-openlayers.jpg"></td><td><img src="img/12-diff.jpg"></td></tr></table>

<h3 id="l13">13 Interview 13: 2.0%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/13-leaflet.jpg"></td><td><img src="img/13-openlayers.jpg"></td><td><img src="img/13-diff.jpg"></td></tr></table>

<h3 id="l14">14 Interview 14: 4.3%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/14-leaflet.jpg"></td><td><img src="img/14-openlayers.jpg"></td><td><img src="img/14-diff.jpg"></td></tr></table>

<h3 id="l15">15 Interview 15: 1.0%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/15-leaflet.jpg"></td><td><img src="img/15-openlayers.jpg"></td><td><img src="img/15-diff.jpg"></td></tr></table>

<h3 id="l16">16 Attachement: 9.0%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/16-leaflet.jpg"></td><td><img src="img/16-openlayers.jpg"></td><td><img src="img/16-diff.jpg"></td></tr></table>

<h3 id="l17">17 Identité de la commune: 7.4%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/17-leaflet.jpg"></td><td><img src="img/17-openlayers.jpg"></td><td><img src="img/17-diff.jpg"></td></tr></table>

<h3 id="l18">18 Imaginaires et savoirs oraux: 11.9%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/18-leaflet.jpg"></td><td><img src="img/18-openlayers.jpg"></td><td><img src="img/18-diff.jpg"></td></tr></table>

<h3 id="l19">19 Expériences de mobilité: 9.2%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/19-leaflet.jpg"></td><td><img src="img/19-openlayers.jpg"></td><td><img src="img/19-diff.jpg"></td></tr></table>

<h3 id="l20">20 Dimensions non visuelles: 7.6%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/20-leaflet.jpg"></td><td><img src="img/20-openlayers.jpg"></td><td><img src="img/20-diff.jpg"></td></tr></table>

<h3 id="l21">21 Mémoire et temporalités plurielles: 26.8%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/21-leaflet.jpg"></td><td><img src="img/21-openlayers.jpg"></td><td><img src="img/21-diff.jpg"></td></tr></table>

<h3 id="l22">22 Bien-être et perception des risques: 11.9%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/22-leaflet.jpg"></td><td><img src="img/22-openlayers.jpg"></td><td><img src="img/22-diff.jpg"></td></tr></table>

<h3 id="l23">23 Pratiques situées: 6.6%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/23-leaflet.jpg"></td><td><img src="img/23-openlayers.jpg"></td><td><img src="img/23-diff.jpg"></td></tr></table>

<h3 id="l24">24 Territorialité: 22.0%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/24-leaflet.jpg"></td><td><img src="img/24-openlayers.jpg"></td><td><img src="img/24-diff.jpg"></td></tr></table>

<h3 id="l25">25 Écologies politiques: 16.5%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/25-leaflet.jpg"></td><td><img src="img/25-openlayers.jpg"></td><td><img src="img/25-diff.jpg"></td></tr></table>

<h3 id="l26">26 Fond de carte ALICE: 10.8%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/26-leaflet.jpg"></td><td><img src="img/26-openlayers.jpg"></td><td><img src="img/26-diff.jpg"></td></tr></table>

<h3 id="l27">27 Carte nationale (swisstopo): 0.0%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/27-leaflet.jpg"></td><td><img src="img/27-openlayers.jpg"></td><td><img src="img/27-diff.jpg"></td></tr></table>

<h3 id="l28">28 Photo aérienne (swisstopo): 0.0%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/28-leaflet.jpg"></td><td><img src="img/28-openlayers.jpg"></td><td><img src="img/28-diff.jpg"></td></tr></table>

<h3 id="l29">29 Grille kilométrique: 0.4%</h3>

<table><tr><th>Leaflet</th><th>OpenLayers</th><th>Difference</th></tr><tr><td><img src="img/29-leaflet.jpg"></td><td><img src="img/29-openlayers.jpg"></td><td><img src="img/29-diff.jpg"></td></tr></table>
