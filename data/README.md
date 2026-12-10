# Alice Landings Data

## Setup

1. Copy data from "plhebicite" drive in folder `/wip/2021_ENAC_CLUSTER_PLHEBICITE/plh_full_mapping/220627/` to `./raw/` folder.
2. `make process`
3. Round the GeoJSON coordinates to 1 cm. The script writes the result to a new folder and prints the size of each file before and after:
   `python3 round_geojson.py out out-rounded`, then `rsync -a out-rounded/ out/`
4. Upload the `./out/` folder to the [ENAC-IT4R CDN](https://github.com/EPFL-ENAC/enacit4r-cdn), into a new dated folder. Run the commands from inside `./out/`.

   `s3cmd` cannot guess the type of `.geojson` and `.sld` files. A file with no type is not compressed by the CDN, so these two kinds get their type by hand:

   ```bash
   DEST="s3://${BUCKET_NAME}/alicelandings/$(date +%F)/"
   s3cmd put --recursive --acl-public --guess-mime-type --exclude '*.geojson' --exclude '*.sld' . "$DEST"
   s3cmd put --recursive --acl-public --no-guess-mime-type --mime-type application/json --exclude '*' --include '*.geojson' . "$DEST"
   s3cmd put --recursive --acl-public --no-guess-mime-type --mime-type application/xml --exclude '*' --include '*.sld' . "$DEST"
   ```

   The CDN keeps the first answer for each URL for one year, with its headers. Never upload over an existing folder.

5. Set `VITE_DATA_URL` in `frontend/.env` to the new folder.

## New upload of data that is already on the CDN

`reupload.sh` downloads a folder of the CDN, rounds its GeoJSON files, and uploads the result into a new dated folder with a content type on every file. Run the steps in order and read the output of each one:

```bash
export BUCKET_NAME=...
./reupload.sh copy     # inside S3, no download
./reupload.sh backup   # the small files only
./reupload.sh round
./reupload.sh test
./reupload.sh upload
./reupload.sh verify
```

## CLI

```bash
# Set all files of folder to acl public
s3cmd setacl --recursive --acl-public s3://${BUCKET_NAME}/alicelandings/2022-06-16/
```
