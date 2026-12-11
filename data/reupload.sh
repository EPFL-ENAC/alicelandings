#!/bin/sh
# Back up the data folder of the CDN, round the GeoJSON files, and upload the
# result into a new dated folder with a content type on every file.
#
# Usage: BUCKET_NAME=... ./reupload.sh STEP [OLD] [NEW]
#   OLD  folder to read, default 2022-06-28
#   NEW  folder to write, default the date of today
# Run the steps in this order, and read the output of each one:
#   copy and backup can run at the same time, in two terminals.
#   backup  download s3://BUCKET/alicelandings/OLD/ to ./reupload/backup/
#           without the .png tiles and the .tif (about 93 000 files that do
#           not change). "backup-all" downloads them too, and takes hours.
#   copy    copy OLD to NEW inside S3, with no download
#   round   copy the backup to ./reupload/new/ and round its GeoJSON files
#   simplify  optional, after round: remove from the GeoJSON files in
#           ./reupload/new/ the points that the map cannot show
#           (simplify_geojson.py). Run it one time only.
#   test    upload one .geojson and one .sld, and show their type in S3
#   upload  upload all files
#   verify  read some files through the CDN
#   share   copy the same result to a folder of a mounted drive, set in SHARE.
#           It needs the full backup (backup-all). It does not use S3.
#
# A CDN keeps the first answer for each URL for a long time (the main CDN for
# one year, the S3 CDN on the cluster for 60 days), with its headers.
# For this reason the script refuses to write into the folder that it reads.
set -eu

STEP="${1:?step: backup, copy, round, simplify, test, upload, verify or share}"
OLD="${2:-2022-06-28}"
NEW="${3:-$(date +%F)}"
: "${BUCKET_NAME:?set BUCKET_NAME}"
[ "$OLD" != "$NEW" ] || { echo "OLD and NEW must differ" >&2; exit 1; }

HERE="$(cd "$(dirname "$0")" && pwd)"
BACKUP="$HERE/reupload/backup"
OUT="$HERE/reupload/new"
SRC="s3://$BUCKET_NAME/alicelandings/$OLD/"
DEST="s3://$BUCKET_NAME/alicelandings/$NEW/"
# The host that the site reads. Set CDN_HOST to read through another one.
CDN="https://${CDN_HOST:-enacit4r-cdn-s3.epfl.ch}/alicelandings/$NEW"

# s3cmd cannot guess the type of .geojson and .sld files, and the CDN does not
# The folders that the app reads. The old folder on S3 also holds copies that
# were uploaded by accident (out/, raw/, plu_full_mapping/, air_libellules/).
FOLDERS="atlas general interview aire_libellules avanchets chatelaine cointrin etang lignon village"

# compress a file with no type. These two kinds get their type by hand.
put() { # put GLOB TYPE [more s3cmd arguments]
    glob="$1" type="$2"
    shift 2
    (cd "$OUT" && s3cmd sync --acl-public --no-guess-mime-type \
        --mime-type "$type" --exclude '*' --include "$glob" "$@" ./ "$DEST")
}

case "$STEP" in
copy)
    # RESUME=1 continues a copy that stopped before its end.
    if [ -z "${RESUME:-}" ] && s3cmd ls "$DEST" | grep -q .; then
        echo "$DEST is not empty. Choose another NEW folder, or set RESUME=1." >&2
        exit 1
    fi
    # The copy stays inside S3. It leaves out the .geojson and .sld files:
    # the upload step sends them with a content type.
    for folder in $FOLDERS; do
        s3cmd sync --acl-public --exclude '*.geojson' --exclude '*.sld' \
            --exclude '.DS_Store' "$SRC$folder/" "$DEST$folder/"
    done
    tile="$(s3cmd ls --recursive "${DEST}interview/horizons/" | head -1 | awk '{print $NF}')"
    s3cmd info "$tile" | grep -E "^s3://|MIME type|ACL"
    echo "Expected: image/png and an ACL line for *anon*."
    ;;
backup | backup-all)
    mkdir -p "$BACKUP"
    # sync continues where it stopped if you run it again.
    if [ "$STEP" = backup ]; then
        s3cmd sync --exclude '*.png' --exclude '*.tif' "$SRC" "$BACKUP/"
    else
        s3cmd sync "$SRC" "$BACKUP/"
    fi
    echo "Files in the backup: $(find "$BACKUP" -type f | wc -l)"
    du -sh "$BACKUP"
    ;;
round)
    [ ! -e "$OUT" ] || { echo "$OUT exists. Remove it first." >&2; exit 1; }
    # Only the small files go to the new local folder. The copy step moves
    # the .png tiles and the .tif inside S3.
    mkdir -p "$OUT"
    for folder in $FOLDERS; do
        (cd "$BACKUP" && find "$folder" -type f \
            \( -name '*.geojson' -o -name '*.sld' -o -name '*.json' \) |
            while IFS= read -r file; do
                mkdir -p "$OUT/$(dirname "$file")"
                cp "$file" "$OUT/$file"
            done)
    done
    cp -R "$OUT" "$OUT.tmp"
    python3 "$HERE/round_geojson.py" "$OUT.tmp" "$OUT" | tail -1
    rm -rf "$OUT.tmp"
    echo "Files to upload: $(find "$OUT" -type f | wc -l)"
    ;;
simplify)
    [ -d "$OUT" ] || { echo "$OUT does not exist. Run the round step first." >&2; exit 1; }
    [ ! -e "$OUT.tmp" ] || { echo "$OUT.tmp exists. Remove it first." >&2; exit 1; }
    # The script reads the .sld next to each .geojson, so it reads $OUT and
    # writes the changed GeoJSON files to a second folder.
    python3 "$HERE/simplify_geojson.py" "$OUT" "$OUT.tmp" | tail -1
    cp -R "$OUT.tmp/." "$OUT/"
    rm -rf "$OUT.tmp"
    echo "Files to upload: $(find "$OUT" -type f | wc -l)"
    ;;
test)
    geojson="$(cd "$OUT" && find . -name '*.geojson' | head -1 | sed 's#^\./##')"
    sld="$(cd "$OUT" && find . -name '*.sld' | head -1 | sed 's#^\./##')"
    put "$geojson" application/json
    put "$sld" application/xml
    s3cmd info "$DEST$geojson" "$DEST$sld" | grep -E "^s3://|MIME type|ACL"
    echo "Expected: application/json, then application/xml, and an ACL line for *anon*."
    echo "If a type is wrong, do not continue. Choose another NEW folder."
    ;;
upload)
    put '*.geojson' application/json
    put '*.sld' application/xml
    (cd "$OUT" && s3cmd sync --acl-public --guess-mime-type \
        --exclude '*.geojson' --exclude '*.sld' --exclude '.DS_Store' ./ "$DEST")
    echo "Local files: $(find "$OUT" -type f ! -name .DS_Store | wc -l)"
    echo "Now run: $0 verify $OLD $NEW"
    ;;
share)
    : "${SHARE:?set SHARE to the folder of the mounted drive, for example .../enacit4r-cdn/alicelandings}"
    [ -d "$SHARE" ] || { echo "$SHARE is not a folder" >&2; exit 1; }
    [ ! -e "$SHARE/$NEW" ] || [ -n "${RESUME:-}" ] || {
        echo "$SHARE/$NEW exists. Choose another NEW folder, or set RESUME=1." >&2
        exit 1
    }
    # The macOS rsync cannot write to this share (it fails on chmod), so a
    # short Python copy does the work. It skips a file that is already there
    # with the same size, so you can run the step again after a stop.
    python3 - "$BACKUP" "$OUT" "$SHARE/$NEW" $FOLDERS <<'PY'
import os, shutil, sys
backup, new, target, folders = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
def copy(root, folder, keep):
    done = 0
    for base, _, names in os.walk(os.path.join(root, folder)):
        out = os.path.join(target, os.path.relpath(base, root))
        os.makedirs(out, exist_ok=True)
        for name in names:
            if name == ".DS_Store" or not keep(name):
                continue
            src, dst = os.path.join(base, name), os.path.join(out, name)
            if not (os.path.exists(dst) and os.path.getsize(dst) == os.path.getsize(src)):
                shutil.copyfile(src, dst)
            done += 1
            if done % 5000 == 0:
                print(f"  {folder}: {done} files", flush=True)
    return done
rounded = (".geojson", ".sld")
# The rounded files of all folders first (minutes), then the tiles and the
# .tif from the backup (hours).
for folder in folders:
    print(f"{folder}: {copy(new, folder, lambda n: True)} rounded files", flush=True)
for folder in folders:
    count = copy(backup, folder, lambda n: not n.endswith(rounded))
    print(f"{folder}: {count} other files", flush=True)
PY
    ;;
verify)
    for kind in geojson sld json png tif; do
        file="$(cd "$OUT" && find . -name "*.$kind" | head -1 | sed 's#^\./##')"
        [ -n "$file" ] || continue
        echo "== $file"
        curl -s -o /dev/null -D - -H "Accept-Encoding: gzip" -r 0-99 "$CDN/$file" |
            grep -i -E "^HTTP|^content-type|^content-encoding|^content-range" || true
    done
    for file in general/dem_altitude/swisssurface3d-raster_2019_merged.tif \
        interview/horizons/int_03_horizons/0/0/0.png; do
        echo "== $file"
        curl -s -o /dev/null -D - -r 0-99 "$CDN/$file" |
            grep -i -E "^HTTP|^content-type|^content-range" || true
    done
    echo "Expected: gzip on .geojson, .sld and .json. HTTP 206 on .png and .tif."
    ;;
*)
    echo "unknown step: $STEP" >&2
    exit 1
    ;;
esac
