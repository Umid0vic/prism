import type { SkImage } from '@shopify/react-native-skia'
type Backend = Pick<
  typeof import('@shopify/react-native-skia'),
  'Skia' | 'FilterMode' | 'MipmapMode' | 'TileMode'
>

// Two bilinear half steps integrate a 4x4 footprint. The first step is
// temporary. Keep the three softer levels in CPU images shared by all canvases.
function reduce(image: SkImage, sigma: number, { Skia, FilterMode, MipmapMode, TileMode }: Backend) {
  const w = image.width(),
    h = image.height()
  const scale = Math.min(0.5, 1024 / Math.max(w, h))
  const width = Math.max(1, Math.round(w * scale)),
    height = Math.max(1, Math.round(h * scale))
  const surface = Skia.Surface.Make(width, height)
  if (!surface) throw Error('Cannot allocate a scene image')
  const paint = Skia.Paint()
  try {
    if (sigma) {
      const blur = Skia.ImageFilter.MakeBlur(sigma, sigma, TileMode.Clamp)
      paint.setImageFilter(blur)
      blur.dispose()
    }
    surface
      .getCanvas()
      .drawImageRectOptions(
        image,
        Skia.XYWHRect(0, 0, w, h),
        Skia.XYWHRect(0, 0, width, height),
        FilterMode.Linear,
        MipmapMode.None,
        paint,
      )
    return surface.makeImageSnapshot()
  } finally {
    paint.dispose()
    surface.dispose()
  }
}

export function prepareLevels(image: SkImage, backend: Backend) {
  if (Math.min(image.width(), image.height()) < 32) return null
  const levels: SkImage[] = []
  let half: SkImage | undefined
  try {
    half = reduce(image, 0, backend)
    levels.push(reduce(half, 0.5, backend))
    levels.push(reduce(levels[0]!, 0.6, backend))
    levels.push(reduce(levels[1]!, 0.9, backend))
    return levels
  } catch {
    // A failed allocation must not prevent use of the original shader.
    for (const level of levels) level.dispose()
    return null
  } finally {
    half?.dispose()
  }
}
