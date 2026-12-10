#!/bin/sh
# Back up the data folder of the CDN, round the GeoJSON files, and upload the
# result into a new dated folder with a content type on every file.
#
# Usage: BUCKET_NAME=... ./reupload.sh STEP [OLD] [NEW]
#   OLD  folder to read, default 2022-06-28
#   NEW  folder to write, default the date of today
# Run the steps in this order, and read the output of each one:
#   backup  download s3://BUCKET/alicelandings/OLD/ to ./reupload/backup/
#   round   copy the backup to ./reupload/new/ and round its GeoJSON files
#   test    upload one .geojson and one .sld, and show their type in S3
#   upload  upload all files
#   verify  read some files through the CDN
#
# The CDN keeps the first answer for each URL for one year, with its headers.
# For this reason the script refuses to write into the folder that it reads.
set -eu

STEP="${1:?step: backup, round, test, upload or verify}"
OLD="${2:-2022-06-28}"
NEW="${3:-$(date +%F)}"
: "${BUCKET_NAME:?set BUCKET_NAME}"
[ "$OLD" != "$NEW" ] || { echo "OLD and NEW must differ" >&2; exit 1; }

HERE="$(cd "$(dirname "$0")" && pwd)"
BACKUP="$HERE/reupload/backup"
OUT="$HERE/reupload/new"
SRC="s3://$BUCKET_NAME/alicelandings/$OLD/"
DEST="s3://$BUCKET_NAME/alicelandings/$NEW/"
CDN="https://enacit4r-cdn.epfl.ch/alicelandings/$NEW"

# s3cmd cannot guess the type of .geojson and .sld files, and the CDN does not
# compress a file with no type. These two kinds get their type by hand.
put() { # put GLOB TYPE [more s3cmd arguments]
    glob="$1" type="$2"
    shift 2
    (cd "$OUT" && s3cmd sync --acl-public --no-guess-mime-type \
        --mime-type "$type" --exclude '*' --include "$glob" "$@" ./ "$DEST")
}

case "$STEP" in
backup)
    mkdir -p "$BACKUP"
    # sync continues where it stopped if you run it again.
    s3cmd sync "$SRC" "$BACKUP/"
    echo "Files in the backup: $(find "$BACKUP" -type f | wc -l)"
    du -sh "$BACKUP"
    ;;
round)
    [ ! -e "$OUT" ] || { echo "$OUT exists. Remove it first." >&2; exit 1; }
    cp -R "$BACKUP" "$OUT"
    python3 "$HERE/round_geojson.py" "$BACKUP" "$OUT"
    echo "Files: backup $(find "$BACKUP" -type f | wc -l), new $(find "$OUT" -type f | wc -l)"
    ;;
test)
    if s3cmd ls "$DEST" | grep -q .; then
        echo "$DEST is not empty. Choose another NEW folder." >&2
        exit 1
    fi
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
verify)
    for kind in geojson sld json png tif; do
        file="$(cd "$OUT" && find . -name "*.$kind" | head -1 | sed 's#^\./##')"
        [ -n "$file" ] || continue
        echo "== $file"
        curl -s -o /dev/null -D - -H "Accept-Encoding: gzip" -r 0-99 "$CDN/$file" |
            grep -i -E "^HTTP|^content-type|^content-encoding|^content-range" || true
    done
    echo "Expected: gzip on .geojson, .sld and .json. HTTP 206 on .png and .tif."
    ;;
*)
    echo "unknown step: $STEP" >&2
    exit 1
    ;;
esac
