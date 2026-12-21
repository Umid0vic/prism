package app.osmans.prism

import android.content.Context
import android.graphics.RenderEffect
import android.graphics.RuntimeShader
import android.os.Build
import android.util.Log
import androidx.annotation.RequiresApi
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.views.ExpoView

class PrismRefractionModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PrismRefraction")
    View(PrismRefractionView::class) {
      Prop("radius") { view: PrismRefractionView, radius: Float ->
        view.radius = if (radius.isFinite()) radius.coerceAtLeast(0f) else 0f
      }
    }
  }
}

class PrismRefractionView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private var lens: Lens? = null
  private var unavailable = false

  var radius = 0f
    set(value) {
      if (field == value) return
      field = value
      updateEffect()
    }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    updateEffect()
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    updateEffect()
  }

  override fun onDetachedFromWindow() {
    if (Build.VERSION.SDK_INT >= 33) setRenderEffect(null)
    lens = null
    super.onDetachedFromWindow()
  }

  // Android supplies the current pixels of the BlurView child on each draw.
  // A new effect is necessary only when the view geometry changes.
  private fun updateEffect() {
    if (Build.VERSION.SDK_INT < 33 || !isAttachedToWindow || unavailable) return
    if (!isHardwareAccelerated || width == 0 || height == 0) {
      setRenderEffect(null)
      return
    }
    try {
      val current = lens ?: Lens().also { lens = it }
      setRenderEffect(current.effect(width, height, radius, resources.displayMetrics.density))
    } catch (error: RuntimeException) {
      unavailable = true
      lens = null
      setRenderEffect(null)
      Log.w("PrismRefraction", "The glass shader failed. Blur remains active.", error)
    }
  }
}

@RequiresApi(33)
private class Lens {
  private val shader = RuntimeShader(AGSL)

  fun effect(width: Int, height: Int, radius: Float, density: Float): RenderEffect {
    shader.setFloatUniform("bounds", width.toFloat(), height.toFloat())
    shader.setFloatUniform("corner", minOf(radius * density, minOf(width, height) * 0.5f))
    shader.setFloatUniform("dp", density)
    return RenderEffect.createRuntimeShaderEffect(shader, "backdrop")
  }
}

// All distances use local pixels. The center needs only one sample. The curved
// band bends three wavelengths toward the interior along its surface normal.
private const val AGSL = """
uniform shader backdrop;
uniform float2 bounds;
uniform float corner;
uniform float dp;

half4 main(float2 p) {
  float2 halfSize = bounds * 0.5;
  float2 v = p - halfSize;
  float2 q = abs(v) - halfSize + corner;
  float2 arc = max(q, float2(0.0));
  float len = length(arc);
  float inset = corner - len - min(max(q.x, q.y), 0.0);
  float band = min(18.0 * dp, 0.68 * min(halfSize.x, halfSize.y));
  if (inset >= band) return backdrop.eval(p);

  float2 axis = q.x > q.y ? float2(1.0, 0.0) : float2(0.0, 1.0);
  float2 n = sign(v) * (len > 0.001 ? arc / len : axis);
  float slope = 1.0 - smoothstep(0.0, band, inset);
  float2 bend = n * (0.83 * band * slope * slope);
  float2 ray = p - bend;
  half4 color = backdrop.eval(ray);
  color.r = backdrop.eval(ray + bend * 0.048).r;
  color.b = backdrop.eval(ray - bend * 0.048).b;

  float facing = dot(n, float2(-0.6, -0.8));
  float edge = 1.0 - smoothstep(0.0, 1.6 * dp, inset);
  float glint = (0.19 * edge + 0.10 * slope) * (0.25 + 0.75 * facing * facing);
  float shade = 0.10 * slope * (1.0 - edge) * (1.0 - facing);
  half3 rgb = min(color.rgb, half3(color.a));
  return half4(mix(rgb * (1.0 - shade), half3(color.a), glint), color.a);
}
"""
