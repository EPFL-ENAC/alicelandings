#!/bin/sh

# Stop at the first command that fails, so that a failed conversion does not
# leave incomplete data that looks complete.
set -eu

RAW_ROOT="/opt/raw"
OUT_ROOT="/opt/out"
PROCESSES=$(grep -c '^processor' /proc/cpuinfo)

echo "With $PROCESSES processes"

# Each loop reads the paths line by line, so a filename can have spaces.
find "$RAW_ROOT" \( -name "*.geojson" -o -name "*.sld" -o -name "metadata.json" \) |
    while IFS= read -r file; do
        outputFile=$OUT_ROOT${file#"$RAW_ROOT"}
        echo "processing $file -> $outputFile"
        mkdir -p "$(dirname "$outputFile")"
        cp "$file" "$outputFile"
    done

find "$RAW_ROOT" -name "*.tif" |
    while IFS= read -r file; do
        outputFile=$OUT_ROOT${file#"$RAW_ROOT"}
        echo "processing $file -> $outputFile"
        if [ ! -e "$outputFile" ]; then
            mkdir -p "$(dirname "$outputFile")"
            gdal_translate "$file" "$outputFile" -co TILED=YES -co COMPRESS=DEFLATE
            gdaladdo -ro -r average "$outputFile"
        fi
    done

find "$RAW_ROOT" -name "*.pgw" |
    while IFS= read -r file; do
        outputFile=$OUT_ROOT${file#"$RAW_ROOT"}
        echo "$(date) processing $file -> $outputFile"
        start_time=$(date +%s)
        gdal2tiles.py -p raster -s "EPSG:2056" --xyz -e --processes="$PROCESSES" -w all "${file%.pgw}.png" "${outputFile%.pgw}"
        end_time=$(date +%s)
        echo "execution time was $((end_time - start_time)) s."
    done

if [ -n "${OWNER:-}" ]; then
    chown -R "${OWNER}" "${OUT_ROOT}"
fi
