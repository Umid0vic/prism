import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import { useReducedMotion, useSolid } from './motion.js'
export { useReducedMotion } from './motion.js'
import { Image, Platform, StyleSheet, View, type ViewProps } from 'react-native'
import { GlassView, isLiquidGlassAvailable, isGlassEffectAPIAvailable } from 'expo-glass-effect'
import { BlurTargetView, BlurView } from 'expo-blur'
import {
  Skia,
  Canvas,
  Shader,
  ImageShader,
  Fill,
  Image as Texture,
  Blur,
  FilterMode,
  MipmapMode,
  type SkImage,
  type SkRuntimeEffect,
} from '@shopify/react-native-skia'
import {
  cover,
  optics,
  materialOptics,
  type Material,
  uniforms,
  sksl,
  type Optics,
  type Rect,
  type Size,
} from '@prism-glass/core'

type Scene = {
  root: RefObject<View | null>
  target: RefObject<View | null>
  size: Size
  image: SkImage | null
  config: Optics
  listeners: Set<() => void>
}
export const InsideSurface = createContext(false)
const Context = createContext<Scene | null>(null)
export interface SceneProps extends ViewProps {
  /** A static require() asset or a remote image URI. */
  source: number | string
  optics?: Partial<Optics>
  onImageError?: (error: unknown) => void
}
export function GlassScene({
  source,
  optics: config,
  children,
  style,
  onImageError,
  onLayout,
  ...rest
}: SceneProps) {
  const root = useRef<View>(null),
    target = useRef<View>(null)
  const [size, resize] = useState<Size>({ width: 0, height: 0 })
  const [bitmap, set] = useState<{ source: number | string; image: SkImage } | null>(null)
  const [listeners] = useState(() => new Set<() => void>())
  const error = useRef(onImageError)
  error.current = onImageError
  useEffect(() => {
    let active = true
    async function decode() {
      const uri = typeof source === 'string' ? source : Image.resolveAssetSource(source).uri
      const data = await Skia.Data.fromURI(uri)
      const image = Skia.Image.MakeImageFromEncoded(data)
      if (!image) throw Error('Cannot decode scene image')
      if (active) set({ source, image })
    }
    decode().catch((e) => {
      if (active) error.current?.(e)
    })
    return () => {
      active = false
    }
  }, [source])
  const image = bitmap?.source === source ? bitmap.image : null
  return (
    <Context.Provider value={{ root, target, size, image, config: optics(config), listeners }}>
      <View
        {...rest}
        ref={root}
        collapsable={false}
        style={[{ flex: 1, backgroundColor: '#17172e' }, style]}
        onLayout={(e) => {
          resize(e.nativeEvent.layout)
          onLayout?.(e)
        }}
      >
        <BlurTargetView style={StyleSheet.absoluteFill} ref={target} pointerEvents="none">
          <Image
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
            source={typeof source === 'string' ? { uri: source } : source}
          />
        </BlurTargetView>
        <InsideSurface.Provider value={false}>{children}</InsideSurface.Provider>
      </View>
    </Context.Provider>
  )
}
/** Call on scroll or after a parent transform changes relative to the scene. */
export function useInvalidateGlass() {
  const listeners = useContext(Context)?.listeners
  return useCallback(() => listeners?.forEach((fn) => fn()), [listeners])
}

let compiled: SkRuntimeEffect | null | undefined
function effect() {
  if (compiled === undefined) {
    try {
      compiled = Skia.RuntimeEffect.Make(sksl)
    } catch {
      compiled = null
    }
  }
  return compiled
}
export type GlassProps = ViewProps & {
  optics?: Partial<Optics>
  radius?: number
  material?: Material
  mode?: 'liquid' | 'system' | 'blur' | 'solid'
  /** Override the sampled top-left scene coordinate for A/B comparisons. */
  sampleAt?: readonly [number, number]
  tintColor?: string
  blurTarget?: RefObject<View | null>
}

export function Glass({
  optics: custom,
  radius = 24,
  mode = 'liquid',
  material = 'regular',
  children,
  style,
  onLayout,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  onTouchCancel,
  sampleAt,
  tintColor,
  blurTarget,
  ...rest
}: GlassProps) {
  const inside = useContext(InsideSurface)
  const scene = useContext(Context)
  const nested = inside && mode === 'liquid'
  const ref = useRef<View>(null),
    frame = useRef(0)
  const [box, set] = useState<Rect | null>(null)
  const [touch, light] = useState<[number, number] | null>(null)
  const reduced = useReducedMotion(),
    solid = useSolid() || mode === 'solid'
  const root = scene?.root,
    listeners = scene?.listeners
  const needsBox = !nested && !solid && mode !== 'system' && !!scene?.image
  const measure = useCallback(() => {
    if (!needsBox || !root || frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      root.current?.measureInWindow((left, top) => {
        ref.current?.measureInWindow((x, y, width, height) => {
          if (width > 0 && height > 0)
            set((old) => {
              const next = { x: x - left, y: y - top, width, height }
              return old &&
                old.x === next.x &&
                old.y === next.y &&
                old.width === width &&
                old.height === height
                ? old
                : next
            })
        })
      })
    })
  }, [root, needsBox])
  useEffect(() => {
    if (!needsBox) return
    listeners?.add(measure)
    measure()
    return () => {
      listeners?.delete(measure)
      cancelAnimationFrame(frame.current)
      frame.current = 0
    }
  }, [listeners, measure, scene?.size, needsBox])
  const config = materialOptics(scene?.config ?? optics(), material, custom)
  const image = scene?.image
  const fit = useMemo(
    () =>
      image && scene?.size.width && scene.size.height
        ? cover({ width: image.width(), height: image.height() }, scene.size)
        : null,
    [image, scene?.size],
  )
  const system = Platform.OS === 'ios' && isGlassEffectAPIAvailable() && isLiquidGlassAvailable()
  const shader = !nested && !solid && mode === 'liquid' && image ? effect() : null
  function background() {
    if (nested) return null
    if (solid) return <View style={[StyleSheet.absoluteFill, { backgroundColor: '#26283c' }]} />
    if (image && box && fit && (mode === 'blur' || shader)) {
      const sample = sampleAt ? { ...box, x: sampleAt[0], y: sampleAt[1] } : box
      const params = uniforms(
        sample,
        fit,
        radius,
        config,
        touch ?? [box.width * 0.18, -50],
        0,
        touch ? 1 : 0,
      )
      return (
        <Canvas style={StyleSheet.absoluteFill}>
          {shader ? (
            <Fill>
              <Shader source={shader} uniforms={params}>
                <ImageShader
                  image={image}
                  fit="fill"
                  rect={Skia.XYWHRect(0, 0, fit.width, fit.height)}
                  tx="clamp"
                  ty="clamp"
                  sampling={{ filter: FilterMode.Linear, mipmap: MipmapMode.None }}
                />
              </Shader>
            </Fill>
          ) : (
            <Texture
              image={image}
              fit="fill"
              x={fit.x - sample.x}
              y={fit.y - sample.y}
              width={fit.width}
              height={fit.height}
            >
              <Blur blur={config.blur} mode="clamp" />
            </Texture>
          )}
        </Canvas>
      )
    }
    if (system && mode !== 'blur')
      return (
        <GlassView
          isInteractive={!reduced}
          style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
          glassEffectStyle={material}
          colorScheme="dark"
        />
      )
    const target = blurTarget ?? scene?.target
    if (Platform.OS === 'android' && (!target || Number(Platform.Version) < 31))
      return <View style={[StyleSheet.absoluteFill, { backgroundColor: '#22263bdf' }]} />
    return (
      <BlurView
        tint="dark"
        blurTarget={target}
        blurMethod="dimezisBlurViewSdk31Plus"
        intensity={Math.min(100, config.blur * 4)}
        style={StyleSheet.absoluteFill}
      />
    )
  }
  const rendered =
    !nested && !solid && ((shader && box && fit) || (system && mode !== 'blur' && !shader))
  const generation = useRef(0)
  const point: NonNullable<ViewProps['onTouchMove']> = (e) => {
    if (!reduced && shader && box && ref.current) {
      const { pageX, pageY } = e.nativeEvent
      const id = ++generation.current
      ref.current.measure((_x, _y, _w, _h, x, y) => {
        if (generation.current === id) light([pageX - x, pageY - y])
      })
    }
  }
  return (
    <View
      {...rest}
      collapsable={false}
      ref={ref}
      style={[
        {
          borderRadius:
            rendered && shader && box ? Math.min(radius, box.width / 2, box.height / 2) * 0.82 : radius,
          overflow: 'hidden',
        },
        style,
      ]}
      onLayout={(e) => {
        measure()
        onLayout?.(e)
      }}
      onTouchStart={(e) => {
        point(e)
        onTouchStart?.(e)
      }}
      onTouchMove={(e) => {
        point(e)
        onTouchMove?.(e)
      }}
      onTouchEnd={(e) => {
        generation.current++
        light(null)
        onTouchEnd?.(e)
      }}
      onTouchCancel={(e) => {
        generation.current++
        light(null)
        onTouchCancel?.(e)
      }}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {background()}
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor:
                tintColor ??
                (nested
                  ? '#ffffff1a'
                  : rendered
                    ? 'transparent'
                    : mode === 'blur'
                      ? '#ebedff26'
                      : '#19153442'),
              borderRadius: radius,
              borderWidth: rendered ? 0 : StyleSheet.hairlineWidth,
              borderColor: '#ffffff61',
            },
          ]}
        />
      </View>
      <InsideSurface.Provider value={true}>{children}</InsideSurface.Provider>
    </View>
  )
}
export function Card(props: GlassProps) {
  return (
    <Glass {...props} style={[{ boxShadow: '0 10px 24px -8px rgba(4,10,26,0.28)' }, props.style]} />
  )
}
