# Alice Landings Data

## Setup

1. Copy data from "plhebicite" drive in folder `/wip/2021_ENAC_CLUSTER_PLHEBICITE/plh_full_mapping/220627/` to `./raw/` folder.
2. `make process`
3. Round the GeoJSON coordinates to 1 cm. The script writes the result to a new folder and prints the size of each file before and after:
   `python3 round_geojson.py out out-rounded`, then `rsync -a out-rounded/ out/`
4. Optional: remove the points that the map cannot show. The script changes only the files whose style draws no dashes, and prints each file that it changes:
   `python3 simplify_geojson.py out out-simplified`, then `rsync -a out-simplified/ out/`.
   On the data of 2026-12-10, the GeoJSON files go from 223 MB to 132 MB (48 MB to about 29 MB compressed). The top of the script explains the method and the tolerance.
5. Upload the `./out/` folder to the [ENAC-IT4R CDN](https://github.com/EPFL-ENAC/enacit4r-cdn), into a new dated folder. Run the commands from inside `./out/`.

   `s3cmd` cannot guess the type of `.geojson` and `.sld` files. A file with no type is not compressed by the CDN, so these two kinds get their type by hand:

   ```bash
   DEST="s3://${BUCKET_NAME}/alicelandings/$(date +%F)/"
   s3cmd put --recursive --acl-public --guess-mime-type --exclude '*.geojson' --exclude '*.sld' . "$DEST"
   s3cmd put --recursive --acl-public --no-guess-mime-type --mime-type application/json --exclude '*' --include '*.geojson' . "$DEST"
   s3cmd put --recursive --acl-public --no-guess-mime-type --mime-type application/xml --exclude '*' --include '*.sld' . "$DEST"
   ```

   The CDN keeps the first answer for each URL for one year, with its headers. Never upload over an existing folder.

6. Set `VITE_DATA_URL` in `frontend/.env` to the new folder.

## What the CDN folder holds

State on 2026-12-10, from a full download of `alicelandings/2022-06-28/` (4.0 GB).

| Folder                                                                                                              | Content                                                                           | Read by                                                                       | Source on the project drive                                                            |
| ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `atlas/`, `general/`, `interview/`                                                                                  | GeoJSON, SLD, `metadata.json`, map tiles (`.png` in `z/x/y` folders), one GeoTIFF | the site, page `/plhebicite`                                                  | `wip/2021_ENAC_CLUSTER_PLHEBICITE/plh_full_mapping/220627/`, through `make process`    |
| `aire_libellules/`, `avanchets/`, `chatelaine/`, `cointrin/`, `etang/`, `lignon/`, `village/`                       | GeoJSON, SLD, `metadata.json`                                                     | the chapter "Cartographie participative", not released yet (pull request #28) | `wip/2023_ENAC_CLUSTER_PLURIELLES/plu_full_mapping/231221/`, plain copy, no processing |
| `air_libellules/`, `out/`, `raw/`, `plu_full_mapping/`, `Dockerfile`, `Makefile`, `README.md`, `docker-compose.yml` | copies uploaded by accident in 2024                                               | nothing                                                                       |                                                                                        |

Facts that the folder names do not tell:

- The folder name `2022-06-28` is not the date of its content. The 2023 districts were added to it on 2024-03-21.
- A second folder `alicelandings/2022-08-28/` exists. It was created on 2022-06-28, one hour before the real upload. No code reads it and its files are not public.
- Almost all of the files are map tiles (about 260 000). A recursive `s3cmd` command on the folder takes hours.
- The 2022 `.geojson` and `.sld` files have no content type, so the CDN sends them uncompressed. The 2024 files have `application/json`.
- The SLD files of `aire_libellules/` and `avanchets/` on the CDN are newer than the files on the drive. On 2024-03-21 their colors were replaced by the district color of `color_code.csv` (`#cf4646` and `#c43c39`). The other five districts still have the colors of the QGIS export. The CDN is the only place that holds this change.
- The brief of 2023-10-19 also names the districts "Balexert" and "Autres". No data exists for them on the drive or on the CDN.
- The processed 2022 data exists only on the CDN. The drive folder `out/2021_ENAC_CLUSTER_PHLEBICITE/` is empty.
- The page of the 2023 data on the drive is `readme.rtf` in the `231221` folder. It gives the coordinate system (EPSG:2056), the layer order and the popup fields.
- The project URBTREES left this repository in November 2023. Its site is https://urbtrees.epfl.ch.

## New upload of data that is already on the CDN

`reupload.sh` downloads a folder of the CDN, rounds its GeoJSON files, and uploads the result into a new dated folder with a content type on every file. Run the steps in order and read the output of each one:

```bash
export BUCKET_NAME=...
./reupload.sh copy     # inside S3, no download
./reupload.sh backup   # the small files only
./reupload.sh round
./reupload.sh simplify # optional, see step 4 above
./reupload.sh test
./reupload.sh upload
./reupload.sh verify
```

## CLI

```bash
# Set all files of folder to acl public
s3cmd setacl --recursive --acl-public s3://${BUCKET_NAME}/alicelandings/2022-06-16/
```
