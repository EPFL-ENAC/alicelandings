# Pictures for the release of v1.2.0

Each row shows the same page state on production (v1.1.1, Leaflet) and on dev (the code of v1.2.0, OpenLayers), and the pixels that differ in red.

- Production: https://alicelandings.epfl.ch, dev: https://alicelandings-dev.epfl.ch, taken on 2026-12-14.
- Chrome, window of 1280 by 800 pixels (360 by 740 for the phone rows), cookie notice closed after the first picture.
- The page ticks one interview at random at the start. The script fixes that choice, so both sites start with interview 07.
- A pixel counts as different when its brightness differs by more than 40 of 255. The percentage is the share of such pixels.
- In all map pictures, the chapter list of dev has one more line (the new chapter), and the Leaflet credit in the map corner is gone.
- This branch holds only these pictures. It shares no history with `dev` and is not for a merge.

Release steps and numbers: issue #93.

## Welcome dialog

Pixels that differ: 10.99 %. The dev text has one more line for the new chapter, so the text below it moves down.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/01-welcome-prod.jpg) | ![dev](img/01-welcome-dev.jpg) | ![difference](img/01-welcome-diff.jpg) |

## Start view, interview 07

Pixels that differ: 0.8 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/02-start-interview-07-prod.jpg) | ![dev](img/02-start-interview-07-dev.jpg) | ![difference](img/02-start-interview-07-diff.jpg) |

## Start view, largest zoom

Pixels that differ: 0.6 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/03-start-largest-zoom-prod.jpg) | ![dev](img/03-start-largest-zoom-dev.jpg) | ![difference](img/03-start-largest-zoom-diff.jpg) |

## Start view, smallest zoom

Pixels that differ: 0.88 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/04-start-smallest-zoom-prod.jpg) | ![dev](img/04-start-smallest-zoom-dev.jpg) | ![difference](img/04-start-smallest-zoom-diff.jpg) |

## Interviews 06, 07 and 08 together

Pixels that differ: 2.31 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/05-interviews-06-07-08-prod.jpg) | ![dev](img/05-interviews-06-07-08-dev.jpg) | ![difference](img/05-interviews-06-07-08-diff.jpg) |

## Interview 03 alone

Pixels that differ: 1.06 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/06-interview-03-alone-prod.jpg) | ![dev](img/06-interview-03-alone-dev.jpg) | ![difference](img/06-interview-03-alone-diff.jpg) |

## Atlas, layer 1

Pixels that differ: 4.15 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/07-atlas-layer-1-prod.jpg) | ![dev](img/07-atlas-layer-1-dev.jpg) | ![difference](img/07-atlas-layer-1-diff.jpg) |

## Atlas, layer 5

Pixels that differ: 3.2 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/07-atlas-layer-5-prod.jpg) | ![dev](img/07-atlas-layer-5-dev.jpg) | ![difference](img/07-atlas-layer-5-diff.jpg) |

## Atlas, layer 9

Pixels that differ: 8.71 %. Thin lines: the two map libraries put them on slightly different pixels.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/07-atlas-layer-9-prod.jpg) | ![dev](img/07-atlas-layer-9-dev.jpg) | ![difference](img/07-atlas-layer-9-diff.jpg) |

## Contexts, layer 1

Pixels that differ: 6.01 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/08-context-layer-1-prod.jpg) | ![dev](img/08-context-layer-1-dev.jpg) | ![difference](img/08-context-layer-1-diff.jpg) |

## Contexts, layer 2

Pixels that differ: 2.91 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/08-context-layer-2-prod.jpg) | ![dev](img/08-context-layer-2-dev.jpg) | ![difference](img/08-context-layer-2-diff.jpg) |

## Contexts, layer 3

Pixels that differ: 3.05 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/08-context-layer-3-prod.jpg) | ![dev](img/08-context-layer-3-dev.jpg) | ![difference](img/08-context-layer-3-diff.jpg) |

## Contexts, layer 4

Pixels that differ: 3.05 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/08-context-layer-4-prod.jpg) | ![dev](img/08-context-layer-4-dev.jpg) | ![difference](img/08-context-layer-4-diff.jpg) |

## Dialog "Infos"

Pixels that differ: 1.12 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/09-dialog-infos-prod.jpg) | ![dev](img/09-dialog-infos-dev.jpg) | ![difference](img/09-dialog-infos-diff.jpg) |

## Dialog "Tutoriel"

Pixels that differ: 1.12 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/10-dialog-tutoriel-prod.jpg) | ![dev](img/10-dialog-tutoriel-dev.jpg) | ![difference](img/10-dialog-tutoriel-diff.jpg) |

## Dialog "A propos"

Pixels that differ: 1.12 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/11-dialog-a-propos-prod.jpg) | ![dev](img/11-dialog-a-propos-dev.jpg) | ![difference](img/11-dialog-a-propos-diff.jpg) |

## Chapter "Cartographie participative", first district

This chapter does not exist in production.

![dev](img/12-participative-district-1-dev.jpg)

## Page /about

Pixels that differ: 0.0 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/13-about-page-prod.jpg) | ![dev](img/13-about-page-dev.jpg) | ![difference](img/13-about-page-diff.jpg) |

## Phone size (360 px), welcome dialog

Pixels that differ: 0.0 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/14-phone-welcome-prod.jpg) | ![dev](img/14-phone-welcome-dev.jpg) | ![difference](img/14-phone-welcome-diff.jpg) |

## Phone size (360 px), dialog closed

Pixels that differ: 0.04 %.

| Production | Dev | Difference |
| --- | --- | --- |
| ![production](img/15-phone-map-prod.jpg) | ![dev](img/15-phone-map-dev.jpg) | ![difference](img/15-phone-map-diff.jpg) |
