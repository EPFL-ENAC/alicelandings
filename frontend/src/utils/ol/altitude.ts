export interface Dem {
  /** Altitude at (x, y) in the DEM's own CRS, or null when there is no data. */
  valueAt(x: number, y: number): Promise<number | null>;
}

export async function openDem(url: string): Promise<Dem> {
  // ponytail: the bare "geotiff" resolves to the untyped 1.0 copy hoisted by
  // georaster. This path is the 3.x copy that ol uses. Replace it with
  // "geotiff" when package.json lists geotiff@^3.
  const { fromUrl } = await import("ol/node_modules/geotiff");
  // fromUrl reads with HTTP range requests: only the needed blocks load.
  const tiff = await fromUrl(url);
  // Image 0 is the full-resolution image; the overviews come after it.
  const image = await tiff.getImage(0);
  const width = image.getWidth();
  const height = image.getHeight();
  const [minX, minY, maxX, maxY] = image.getBoundingBox();
  const noData = image.getGDALNoData();
  return {
    async valueAt(x, y) {
      const col = Math.floor(((x - minX) / (maxX - minX)) * width);
      const row = Math.floor(((maxY - y) / (maxY - minY)) * height);
      if (col < 0 || col >= width || row < 0 || row >= height) {
        return null;
      }
      const [band] = await image.readRasters({
        window: [col, row, col + 1, row + 1],
        samples: [0],
        interleave: false,
      });
      const value = Number(band[0]);
      // 0 means no data, as in WebMap.vue. NaN is no data too.
      return !value || value === noData ? null : value;
    },
  };
}
