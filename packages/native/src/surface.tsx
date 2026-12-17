import { useSharedValue, useDerivedValue, type SharedValue } from 'react-native-reanimated'
import { prepareLevels } from './pyramid.js'
import { SingleFace, ButtonFace, Grouped, Lamp, type FaceSignal } from './group.js'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import { useReducedMotion, useSolid } from './motion.js'
export { useReducedMotion } from './motion.js'
import { Animated, Image, Platform, StyleSheet, View, type ViewProps } from 'react-native'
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
  TileMode,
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
  prefilteredSksl,
  groupSksl,
  groupUniforms,
  groupInset,
  type Optics,
  type Rect,
  type Size,
} from '@prism-glass/core'

type Scene = {
  root: RefObject<View | null>
  target: RefObject<View | null>
  size: Size
  image: SkImage | null
  prepare?: () => SkImage[] | null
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
  const [bitmap, set] = useState<{
    source: number | string
    image: SkImage
    prepare: () => SkImage[] | null
  } | null>(null)
  const [listeners] = useState(() => new Set<() => void>())
  const error = useRef(onImageError)
  error.current = onImageError
  useEffect(() => {
    let active = true
    let levels: SkImage[] | null | undefined
    set(null)
    async function decode() {
      const uri = typeof source === 'string' ? source : Image.resolveAssetSource(source).uri
      const data = await Skia.Data.fromURI(uri)
      if (!active) return
      const image = Skia.Image.MakeImageFromEncoded(data)
      if (!image) throw Error('Cannot decode scene image')
      // Share one set across all liquid canvases until the source changes.
      // Clear lenses and platform effects never request the extra images.
      const prepare = () => {
        if (!active) return null
        if (levels === undefined)
          levels = prepareLevels(image, { Skia, FilterMode, MipmapMode, TileMode })
        return levels
      }
      set({ source, image, prepare })
    }
    decode().catch((e) => {
      if (active) error.current?.(e)
    })
    return () => {
      active = false
      for (const level of levels ?? []) level.dispose()
    }
  }, [source])
  const image = bitmap?.source === source ? bitmap.image : null
  return (
    <Context.Provider
      value={{
        root,
        target,
        size,
        image,
        prepare: image ? bitmap?.prepare : undefined,
        config: optics(config),
        listeners,
      }}
    >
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

let groupEffect: SkRuntimeEffect | null | undefined
export function useGroupGlass() {
  const scene = useContext(Context)
  const inside = useContext(InsideSurface)
  const solid = useSolid()
  if (!scene?.image || !scene.size.width || inside || solid) return false
  if (groupEffect === undefined) {
    try {
      groupEffect = Skia.RuntimeEffect.Make(groupSksl)
    } catch {
      groupEffect = null
    }
  }
  return !!groupEffect
}
type Row = { faces: FaceSignal[]; lamp: SharedValue<{ x: number; y: number; contact: number } | null> }
export function GroupGlass(row: Row) {
  return (
    <Surface
      row={row}
      radius={0}
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: -groupInset,
        left: -groupInset,
        right: -groupInset,
        bottom: -groupInset,
      }}
    />
  )
}

export function Glass(props: GlassProps) {
  return <Surface {...props} />
}
export function ToastGlass(props: GlassProps & { arrival: Animated.Value }) {
  return <Surface {...props} />
}
function Surface({
  arrival,
  row,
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
}: GlassProps & { row?: Row; arrival?: Animated.Value }) {
  const inside = useContext(InsideSurface)
  const scene = useContext(Context)
  const nested = inside && mode === 'liquid'
  const ref = useRef<View>(null),
    frame = useRef(0)
  const [box, set] = useState<Rect | null>(null)
  const touch = useSharedValue<{ x: number; y: number; contact: number } | null>(null)
  const external = useContext(Lamp)
  const lamp = row?.lamp ?? external ?? touch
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
  const shader = row ? groupEffect : !nested && !solid && mode === 'liquid' && image ? effect() : null
  const sample = box && sampleAt ? { ...box, x: sampleAt[0], y: sampleAt[1] } : box
  function background() {
    if (nested) return null
    if (solid) return <View style={[StyleSheet.absoluteFill, { backgroundColor: '#26283c' }]} />
    if (image && sample && fit && (mode === 'blur' || shader)) {
      return shader ? (
        <LiquidCanvas
          faces={row?.faces}
          shader={shader}
          image={image}
          fit={fit}
          lamp={lamp}
          reduced={reduced}
          base={uniforms(sample, fit, row ? 999 : radius, config, [sample.width * 0.18, -50])}
        />
      ) : (
        <Canvas style={StyleSheet.absoluteFill}>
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
        </Canvas>
      )
    }
    if (row) return null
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
  const origin = useRef<{ id: string; x: number; y: number; left?: number; top?: number } | null>(null)
  const point: NonNullable<ViewProps['onTouchMove']> = (e) => {
    const p = origin.current
    if (!p || e.nativeEvent.identifier !== p.id) return
    p.x = e.nativeEvent.pageX
    p.y = e.nativeEvent.pageY
    if (p.left != null && p.top != null) touch.value = { x: p.x - p.left, y: p.y - p.top, contact: 1 }
  }
  function clear() {
    origin.current = null
    touch.value = null
  }
  const Container = arrival ? Animated.View : View
  return (
    <Container
      {...rest}
      collapsable={false}
      ref={ref}
      style={[
        {
          borderRadius:
            rendered && shader && box ? Math.min(radius, box.width / 2, box.height / 2) * 0.82 : radius,
          overflow: 'hidden',
        },
        arrival && {
          opacity: arrival,
          transform: [
            { translateY: arrival.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
            { scale: arrival.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
          ],
        },
        style,
      ]}
      onLayout={(e) => {
        measure()
        onLayout?.(e)
      }}
      onTouchStart={(e) => {
        if (!reduced && shader && box && ref.current && !origin.current) {
          const { pageX, pageY, identifier } = e.nativeEvent
          const p = (origin.current = { id: identifier, x: pageX, y: pageY })
          ref.current.measure((_x, _y, _w, _h, left, top) => {
            if (origin.current !== p) return
            Object.assign(p, { left, top })
            touch.value = { x: p.x - left, y: p.y - top, contact: 1 }
          })
        }
        onTouchStart?.(e)
      }}
      onTouchMove={(e) => {
        point(e)
        onTouchMove?.(e)
      }}
      onTouchEnd={(e) => {
        if (origin.current?.id === e.nativeEvent.identifier) clear()
        onTouchEnd?.(e)
      }}
      onTouchCancel={(e) => {
        clear()
        onTouchCancel?.(e)
      }}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {background()}
        {!row && (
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
        )}
      </View>
      <InsideSurface.Provider value={true}>{children}</InsideSurface.Provider>
    </Container>
  )
}
export type CardProps = GlassProps & { onPress?: () => void; disabled?: boolean }

export function Card({ onPress, disabled, radius = 24, ...props }: CardProps) {
  const group = useContext(Grouped)
  const action = {
    accessibilityLabel: props.accessibilityLabel,
    accessibilityState: props.accessibilityState,
    disabled: disabled || props.accessibilityState?.disabled,
    onPress,
  }
  if (onPress && group?.attract && group.register) {
    // The group draws this card's rim. Only the content moves above it.
    const { optics, material, mode, sampleAt, tintColor, blurTarget, ...view } = props
    return (
      <ButtonFace {...action} group={group} radius={radius} face={undefined}>
        <InsideSurface.Provider value={true}>
          <View
            {...view}
            accessible={false}
            accessibilityLabel={undefined}
            style={[{ borderRadius: radius, overflow: 'hidden' }, view.style]}
          />
        </InsideSurface.Provider>
      </ButtonFace>
    )
  }
  const card = (
    <Glass
      {...props}
      radius={radius}
      accessible={onPress ? false : props.accessible}
      accessibilityLabel={onPress ? undefined : props.accessibilityLabel}
      style={[{ boxShadow: '0 10px 24px -8px rgba(4,10,26,0.28)' }, props.style]}
    />
  )
  if (!onPress) return <Grouped.Provider value={null}>{card}</Grouped.Provider>
  if (group?.attract)
    return (
      <ButtonFace {...action} group={group} radius={radius} face={undefined}>
        {card}
      </ButtonFace>
    )
  return (
    <SingleFace {...action} single="card" face={undefined}>
      {card}
    </SingleFace>
  )
}

const filteredEffects = new Map<boolean, SkRuntimeEffect | null>()
function filteredEffect(row: boolean) {
  if (!filteredEffects.has(row)) {
    try {
      filteredEffects.set(row, Skia.RuntimeEffect.Make(prefilteredSksl(row)))
    } catch {
      filteredEffects.set(row, null)
    }
  }
  return filteredEffects.get(row)
}

type CanvasProps = {
  bounds?: SharedValue<Rect | null>
  faces?: FaceSignal[]
  shader: SkRuntimeEffect
  image: SkImage
  fit: Size
  lamp: SharedValue<{ x: number; y: number; contact: number } | null>
  reduced: boolean
  base: ReturnType<typeof uniforms>
}

function LiquidCanvas(props: CanvasProps) {
  const prepare = useContext(Context)?.prepare
  const effect = props.base.haze > 1.5 && filteredEffect(!!props.faces)
  const [levels, setLevels] = useState<SkImage[] | null>()
  useLayoutEffect(() => {
    if (effect && prepare) setLevels(prepare())
  }, [effect, prepare])
  if (effect && levels === undefined) return null
  return effect && levels ? (
    <Lens key="filtered" {...props} shader={effect} levels={levels} />
  ) : (
    <Lens key="single" {...props} />
  )
}

// A different shader needs its complete set of uniforms on the first frame.
function Lens({
  bounds,
  faces,
  shader,
  image,
  fit,
  lamp,
  reduced,
  base,
  levels,
}: CanvasProps & { levels?: SkImage[] }) {
  const initial = levels ? { ...base, texels: levels[0]!.width() / fit.width } : base
  const params = useDerivedValue(() => {
    if (bounds?.value) {
      const { x, y, width, height } = bounds.value
      return { ...initial, extent: [width, height], origin: [base.origin[0]! + x, base.origin[1]! + y] }
    }
    const p = reduced ? null : lamp.value
    const values = p ? { ...initial, lamp: [p.x, p.y], contact: p.contact } : initial
    return faces ? { ...values, ...groupUniforms(faces.map((face) => face.value)) } : values
  })
  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Fill>
        <Shader source={shader} uniforms={params}>
          {(levels ? [image, ...levels] : [image]).map((texture, index) => (
            <ImageShader
              key={index}
              image={texture}
              fit="fill"
              rect={Skia.XYWHRect(0, 0, fit.width, fit.height)}
              tx="clamp"
              ty="clamp"
              sampling={{ filter: FilterMode.Linear, mipmap: MipmapMode.None }}
            />
          ))}
        </Shader>
      </Fill>
    </Canvas>
  )
}

// Keep one canvas at its maximum size. The sheet clips the unused part.
// A change of detent only updates uniforms on the UI thread.
export function SheetBackdrop({
  bounds,
  width,
  height,
}: {
  bounds: SharedValue<Rect | null>
  width: number
  height: number
}) {
  const scene = useContext(Context)
  const solid = useSolid()
  const lamp = useSharedValue<{ x: number; y: number; contact: number } | null>(null)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const root = scene?.root
  useEffect(() => {
    root?.current?.measureInWindow((x, y) => setOffset({ x, y }))
  }, [root, width, height])
  const shader = scene?.image && !solid && effect()
  if (!scene?.image || !scene.size.width || !shader)
    return <Glass mode={solid ? 'solid' : 'system'} radius={0} style={StyleSheet.absoluteFill} />
  const fit = cover({ width: scene.image.width(), height: scene.image.height() }, scene.size)
  const base = uniforms(
    { x: -offset.x, y: -offset.y, width, height },
    fit,
    36,
    { ...scene.config, blur: 20, depth: 0.76 },
    [width * 0.18, -50],
  )
  return (
    <View style={{ width, height }}>
      <LiquidCanvas
        bounds={bounds}
        shader={shader}
        image={scene.image}
        fit={fit}
        lamp={lamp}
        reduced
        base={base}
      />
    </View>
  )
}
