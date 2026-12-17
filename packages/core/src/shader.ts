// One optical model in logical points. Both backends return premultiplied RGBA.
export const vertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
  uv=vec2(p.x,1.-p.y);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`
const group = `uniform vec4 cells[8];
uniform float heat[8], radii[8], cellCount;

// Rank the nearest two rounded rectangles with a cheap distance test.
// Only their corners need the continuous curvature of the full profile.
vec3 groupField(vec2 p, inout vec2 mid, inout vec2 q, inout float glow, inout float curve){
  vec3 a=vec3(0.,0.,-100000.), b=a;
  vec4 first=vec4(0.), second=first;
  float hot=0., warm=0., ra=0., rb=0.;
  for(int i=0;i<8;i++){
    vec4 box=cells[i];
    if(float(i)<cellCount && box.z>0.){
      float r=clamp(radii[i],0.,min(box.z,box.w));
      vec2 v=p-box.xy;
      vec2 edge=abs(v)-box.zw+r;
      vec2 outer=max(edge,vec2(0.));
      float len=length(outer);
      vec3 field=vec3(sign(v)*outer/max(.001,len),r-len-min(0.,max(edge.x,edge.y)));
      if(field.z>a.z){
        b=a; second=first; warm=hot; rb=ra;
        a=field; first=box; hot=heat[i]; ra=r;
      }else if(field.z>b.z){
        b=field; second=box; warm=heat[i]; rb=r;
      }
    }
  }
  float sa=min(first.z,first.w), sb=min(second.z,second.w);
  if(ra<sa) a=profile(p-first.xy,first.zw,ra);
  // Fade surface tension as the faces pull apart. Use the actual gap
  // here because the curved profile only approximates distance outside.
  vec2 gap=abs(first.xy-second.xy)-first.zw-second.zw;
  float reach=min(22.,min(sa,sb))*smoothstep(.59,1.,max(hot,warm));
  reach*=1.-smoothstep(10.,12.,max(gap.x,gap.y));
  if(reach<=0. || b.z< -reach-1.){
    mid=first.zw;
    q=p-first.xy;
    glow=hot;
    curve=ra;
    return a;
  }
  if(rb<sb) b=profile(p-second.xy,second.zw,rb);

  // Taper the bridge along the shared edge. Even long, flat edges meet
  // at one point first. Hover and passive neighbors cannot fuse a pair.
  vec2 tangent=gap.x>gap.y ? vec2(0.,1.) : vec2(1.,0.);
  float lo=dot(max(first.xy-first.zw,second.xy-second.zw),tangent);
  float hi=dot(min(first.xy+first.zw,second.xy+second.zw),tangent);
  float halfSpan=max(1.,(hi-lo)*.5);
  float offset=(dot(p,tangent)-(lo+hi)*.5)/halfSpan;
  float taper=max(0.,1.-offset*offset);
  float k=max(.001,reach*taper*taper);
  float t=clamp(.5-.5*(a.z-b.z)/k,0.,1.);
  vec4 optical=mix(first,second,t);
  mid=optical.zw;
  q=p-optical.xy;
  glow=mix(hot,warm,t);
  curve=mix(ra,rb,t);
  // Include the derivative of the taper in the normal so highlights
  // travel around the neck when the two silhouettes become one.
  float slope=4.*reach*offset*taper/halfSpan;
  vec2 n=mix(a.xy,b.xy,t)+tangent*slope*t*(1.-t);
  return vec3(n/max(.55,length(n)),mix(a.z,b.z,t)+k*t*(1.-t));
}
`
function model(row: boolean, reduced = false) {
  return `
uniform vec2 extent, origin, span, lamp, axis;
uniform float corner, strength, splitRGB, haze, shine, automatic, depth, zoom, contact;

vec3 filtered(vec2 p,float r,float footprint,vec2 ray){
  ${
    reduced
      ? `// The reduced images already integrate detail across the ray.
  // Beyond the last level, widen the footprint in scene points.
  if(r*texels>4.){
    vec2 a=vec2(.65,.3)*sqrt(r*r-16./(texels*texels));
    vec2 b=vec2(-a.y,a.x);
    return (coarse.eval(p-a).rgb+coarse.eval(p+a).rgb+
            coarse.eval(p-b).rgb+coarse.eval(p+b).rgb)*.25;
  }
  float width=max(r,.30*footprint);
  vec3 center=sourceAt(p,width);
  if(footprint<=.6 || width>=footprint*2.) return center;
  vec2 stepRay=ray*min(9.,footprint)*.42;
  vec3 sides=sourceAt(p-stepRay,width)+sourceAt(p+stepRay,width);
  return mix(center,sides*.5,.5*smoothstep(.6,1.5,footprint)*(1.-smoothstep(1.,2.,width/footprint)));`
      : `if(footprint<=.6)return diffuse(p,r);
  // Integrate along the compressed direction, preserving detail across it.
  vec2 stepRay=ray*min(9.,footprint)*.42;
  float width=max(r,.30*footprint);
  vec3 taps=sourceAt(p-stepRay,width)+2.*sourceAt(p,width)+sourceAt(p+stepRay,width);
  if(footprint>=1.5)return taps*.25;
  return mix(diffuse(p,r),taps*.25,smoothstep(.6,1.5,footprint));`
  }
}

vec2 world(vec2 v){
  return axis*v.x+vec2(-axis.y,axis.x)*v.y;
}
float luma(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }

// Smooth fillet. Extend the tangent into the straight side and let curvature
// go to zero at the join. Keep the circular limit for round buttons.
// The gradient gives the normal and converts implicit distance to points.
vec3 profile(vec2 q,vec2 mid,float curve){
  float r=max(curve,.01);
  vec2 reach=min(mid,vec2(1.40*r));
  vec2 power=2.+1.06*smoothstep(vec2(1.),vec2(1.50),mid/r);
  vec2 v=max(vec2(0.),1.+(abs(q)-mid)/reach);
  vec2 partials=pow(v,power-1.);
  float rho=sqrt(dot(v,partials));
  vec2 grad=power*partials/reach;
  float g=max(.00001,length(grad));
  vec2 n=sign(q)*grad/g;
  float d=(1.-rho)*2.*rho/g;
  // At the medial axis the implicit function has zero gradient.
  float inside=min(mid.x-abs(q.x),mid.y-abs(q.y));
  d=mix(inside,d,smoothstep(.04,.55,rho));
  return vec3(n,d);
}

// Angle of the transmitted ray through a curved air/glass interface,
// projected onto a flat rear plane. tan(i - asin(sin(i) / 1.49)).
float snell(float s){
  float ci=sqrt(max(0.,1.-s*s));
  float ct=sqrt(1.49*1.49-s*s);
  return s*(ct-ci)/(ci*ct+s*s);
}

${row ? group : ''}
vec4 lens(vec2 p){
  vec2 mid=extent*.5;

  vec2 q=p-mid;
  float glow=contact, curve=corner;
  vec3 field;
  ${row ? 'if(cellCount>0.) field=groupField(p,mid,q,glow,curve); else' : ''}
  field=profile(q,mid,curve);
  float size=min(mid.x,mid.y);
  float mask=smoothstep(-.40,.40,field.z);
  if(mask<=0.) return vec4(0.);
  float d=max(0.,field.z);
  vec2 n=field.xy;
  vec2 normal=world(n);
  vec2 center=origin+(p-q);
  vec2 local=world(q);
  vec2 L=lamp-(p-q)-local;
  // Use the contact spring as a propagation clock. Light starts under
  // the finger and reaches the rim as the face lifts. No idle animation.
  glow=clamp(glow,0.,1.);
  float distanceToLight=length(L);
  float nearLight=exp(-distanceToLight/max(38.,size*.85));
  float spread=max(30.,size)*(.4+1.15*glow);
  float pool=glow*(1.-smoothstep(.25,1.35,distanceToLight/spread));
  float lift=glow*(.26+.48*nearLight)+.26*pool;
  float scale=smoothstep(14.,156.,size);

  // The face has a shallow curvature. A steeper meniscus at the edge
  // can send a ray past the optical axis. Its tangential component turns
  // a straight horizon back on itself even at the ends of a capsule.
  float radius=min(size,max(curve,3.));
  float band=min(176.,radius*(.37+.63*depth));
  float shoulder=max(0.,1.-d/max(.01,band));
  float sine=min(.99999,shoulder*shoulder*(.24+.76*shoulder));
  float bend=snell(sine);
  float thickness=min(256.,mix(radius,size,.56));
  float travel=strength*bend*(1.08+.60*depth)*thickness*(1.+.14*lift);
  vec2 face=q/max(mid,vec2(.01));
  vec2 direction=normal*.16+world(face*(.86+.25*n.yx*n.yx));
  ${row ? 'if(cellCount>0.) direction=normal*.72;' : ''}
  vec2 samplePos=center+local/(1.+strength*(zoom+.045*lift))-direction*travel;

  // A clear rim and progressively softer substrate. Limit the scattering
  // on a small control. Keep the channel paths coherent through the face.
  float blurRadius=haze*mix(.40,.86,scale)*(1.-.94*sine)*(1.-.22*lift);
  // Project the pixel footprint along the steep part of the ray field.
  // This suppresses shimmer from compressed image detail at grazing angles.
  float footprint=travel*(.016+.044*sine);
  vec3 color=filtered(samplePos,blurRadius,footprint,direction);
  if(sine*splitRGB>.006){
    vec2 delta=direction*sine*splitRGB*mix(2.2,5.6,scale);
    color.r=filtered(samplePos-delta,blurRadius,footprint,direction).r;
    color.b=filtered(samplePos+delta,blurRadius,footprint,direction).b;
  }

  // Local adaptation under white content. Compress bright, busy areas
  // while keeping the perimeter transparent. No tint in clear mode.
  vec3 environment=sourceAt(center+local,max(5.,size*.14));
  float y=luma(color);
  float detail=abs(y-luma(environment));
  // Retain the tonal range of a clear lens. The extra compression
  // is for a scattering layer with controls over it.
  // Keep the readable plateau close to the rim on large, rounded cards.
  float density=automatic*(.72+.28*smoothstep(0.,6.,haze))*(1.-smoothstep(.15+.3*scale,.9,shoulder));
  float attenuation=(.46*smoothstep(.27,.98,y)+.12*detail)*density;
  color*=1.-attenuation;
  color+=density*vec3(.022,.026,.034)*(1.-y);

  if(shine<=0.)return vec4(clamp(color,0.,1.)*mask,mask);

  float exposure=shine*(1.+.26*lift);
  // Independent of the lamp, a small part of the spring's energy lights
  // the entire face. This also covers keyboard presses and nearby faces.
  float halo=exposure*((.080+.035*glow)*nearLight*nearLight+.07*(pool+glow))*(1.-.42*scale);
  // Preserve contrast under labels, including those on neighboring faces.
  halo*=1.-automatic*smoothstep(.22,.56,luma(color));
  if(d>=max(band,12.))
    return vec4(clamp(color+halo,0.,1.)*mask,mask);

  // Use the opposite part of the actual scene as the environment reflected
  // by a grazing ray. The same edge can be dark or bright as it moves.
  float grazing=1.-sqrt(max(0.,1.-sine*sine));
  float fresnel=.04+.96*pow(grazing,5.);
  float line=exp(-pow(d/mix(.78,1.18,scale),2.));
  vec3 reflected=sourceAt(center-local*.86-normal*thickness*.18,1.6);
  float contrast=abs(luma(reflected)-luma(sourceAt(center+local,1.6)));
  float reflectivity=clamp(exposure*(fresnel*sine+line*(.44+.36*contrast)),0.,1.);
  color=mix(color,reflected,reflectivity);

  // A pair of opposing soft lights and a moving highlight. Tight lobe
  // at grazing incidence, broad low-energy spill just under the surface.
  vec2 pointer=L/max(distanceToLight,.01);
  vec2 key=normalize(vec2(-.73,-.69)+pointer*(.23+.46*nearLight));
  float alignment=dot(normal,key);
  float spec=pow(min(1.,abs(alignment)),4.);
  float spot=pow(abs(dot(normal,pointer)),6.)*nearLight;
  float shadow=1.-smoothstep(.04,.55,spec);
  float rim=exp(-d/max(.8,1.4*scale));
  float energy=clamp(.045+1.1*spec+.78*spot+
          .66*contrast*(1.-smoothstep(.25,.68,y))+.84*max(0.,normal.y)*(1.-y),0.,1.);
  color*=1.-exposure*shadow*(.26*line+.048*sine);
  color=mix(color,vec3(.98,.99,1.),clamp(exposure*energy*(line+.47*rim),0.,1.));
  color+=halo+exposure*vec3(.78,.89,1.)*sine*(.105*spec+.14*spot+.024+.038*abs(normal.x));
  // A second reflection travels just inside the rim. It concentrates on
  // the edge facing the finger and follows the joined normal at a bridge.
  float focus=max(0.,-dot(normal,pointer));
  float ridge=1.-smoothstep(0.,1.6+scale,abs(d-1.1-1.8*lift));
  float glint=exposure*ridge*focus*focus*(.32*lift*nearLight+.09*pool);
  color+=glint*mix(vec3(1.),reflected,.28)*(1.-color);
  return vec4(clamp(color,0.,1.)*mask,mask);
}
`
}
export const fragment = `#version 300 es
precision highp float;
uniform sampler2D scene;
uniform vec2 sceneSize;
in vec2 uv;
out vec4 result;
vec3 sourceAt(vec2 p,float r){
  float width=r*mix(.53,1.05,smoothstep(2.,10.,r));
  float lod=log2(max(1.,width*float(textureSize(scene,0).x)/sceneSize.x));
  return textureLod(scene,p/sceneSize,lod).rgb;
}
// Trilinear mip samples already integrate over square footprints.
vec3 diffuse(vec2 p,float r){
  if(r<.25) return sourceAt(p,0.);
  vec2 a=vec2(.48,.22)*r;
  vec2 b=vec2(-a.y,a.x);
  return (sourceAt(p-a,r)+sourceAt(p+a,r)+sourceAt(p-b,r)+sourceAt(p+b,r))*.25;
}
${model(true)}
void main(){ result=lens(uv*extent); }`
const single = `
float3 sourceAt(float2 p,float r){return scene.eval(p).rgb;}
// The image child can lack mipmaps. Use a denser kernel in Skia.
float3 diffuse(float2 p,float r){
  if(r<.25) return sourceAt(p,0.);
  float3 c=sourceAt(p,r)*3.;
  for(int i=0;i<12;i++){
    float a=float(i)*2.617994;
    float t=mod(float(i),2.);
    c+=sourceAt(p+r*mix(.44,.94,t)*float2(cos(a),sin(a)),r)*(2.-t);
  }
  return c/21.;
}`

// The child images cover the same rectangle. Convert points to texels
// of the finest reduced level before interpolation between adjacent levels.
const pyramid = `
uniform shader fine, mediumScene, coarse;
uniform float texels;
float3 sourceAt(float2 p,float r){
  float w=r*texels;
  if(w<=.12) return scene.eval(p).rgb;
  if(w<1.) return mix(scene.eval(p).rgb,fine.eval(p).rgb,smoothstep(.12,1.,w));
  if(w<2.) return mix(fine.eval(p).rgb,mediumScene.eval(p).rgb,w-1.);
  if(w<4.) return mix(mediumScene.eval(p).rgb,coarse.eval(p).rgb,w*.5-1.);
  return coarse.eval(p).rgb;
}
`

function skia(row: boolean, reduced = false) {
  return `
uniform shader scene;
${reduced ? pyramid : single}
${model(row, reduced).replaceAll('vec2', 'float2').replaceAll('vec3', 'float3').replaceAll('vec4', 'float4')}
half4 main(float2 p){return half4(lens(p));}`
}
export const sksl = skia(false)
export const groupSksl = skia(true)
// Keep the single-image shaders available for callers without reduced images.
export function prefilteredSksl(row: boolean) {
  return skia(row, true)
}
