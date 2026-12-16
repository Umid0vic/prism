import type { PanelKind } from './index.js'

// The two dimensions of an anchored surface do not unfold at the same rate.
// Key the tracks to spring position so a reversal retraces the current shape.
export function panelMotion(kind: PanelKind, anchored: boolean, open: boolean) {
  const popup = anchored && (kind === 'menu' || kind === 'actions' || kind === 'popover')
  const centered = kind === 'dialog' || kind === 'alert'
  const menu = popup && kind === 'menu'
  const spring = open
    ? menu
      ? [420, 26]
      : popup
        ? [455, 30]
        : centered
          ? [480, 29]
          : [520, 33]
    : centered
      ? [1080, 56]
      : [800, 46]
  const linear = [0, 0.28, 0.66, 1, 1.12]
  // Keep the near corner of a menu on its source while the far corner grows.
  const width = popup ? [0, 0.4, 0.79, 1, 1.05] : linear
  const height = popup ? [0, 0.14, 0.56, 1, 1.12] : linear
  const travel = popup ? [0, 0.36, 0.78, 1, 1.08] : linear
  return {
    stiffness: spring[0]!,
    damping: spring[1]!,
    centered,
    popup,
    input: linear,
    travelX: menu ? width : travel,
    travelY: menu ? height : travel,
    width,
    height,
    reveal: popup ? [0, 0, 0.47, 1, 1] : centered ? [0, 0.26, 0.88, 1, 1] : [0, 0, 0.64, 1, 1],
  }
}

export function sampleTrack(value: number, input: number[], output: number[]) {
  if (value <= input[0]!) return output[0]!
  for (let i = 1; i < input.length; i++) {
    if (value > input[i]!) continue
    const t = (value - input[i - 1]!) / (input[i]! - input[i - 1]!)
    return output[i - 1]! + (output[i]! - output[i - 1]!) * t
  }
  return output[output.length - 1]!
}

export function contactPose(width: number, dx: number, dy: number, pressed: boolean, card = false) {
  'worklet'
  const pull = Math.tanh(dx / 48),
    rise = Math.tanh(dy / 44)
  const stretch = (Math.abs(pull) - Math.abs(rise)) * (pressed ? 0.046 : 0.009)
  const scale = card ? (pressed ? -0.024 : 0.012) : pressed ? 0.099 : 0.029
  return {
    x: pull * (card ? 3 : pressed ? 11 : 3),
    y: rise * (pressed ? 7 : 2) - (pressed ? 0 : 1.5),
    sx: 1 + (scale + stretch) * Math.min(1, 96 / Math.max(1, width)),
    sy: 1 + scale - stretch,
    light: pressed ? 1 : 0.24,
  }
}
