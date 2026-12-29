// The palette is in display space. The unlit shaders output those colours directly.
export const towerVertex = `
  uniform float selected;
  varying vec2 face;
  varying vec3 tint;
  varying vec3 side;
  varying vec2 dimensions;
  varying float seed;
  void main() {
    face = uv;
    tint = float(gl_InstanceID) == selected ? vec3(1., 0.71, 0.24) : instanceColor;
    side = normal;
    dimensions = vec2(instanceMatrix[0].x, instanceMatrix[1].y);
    seed = float(gl_InstanceID) * 0.317;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
  }
`;

export const towerFragment = `
  uniform bool sampleCity;
  varying vec2 face;
  varying vec3 tint;
  varying vec3 side;
  varying vec2 dimensions;
  varying float seed;
  void main() {
    vec2 edge = min(face, 1. - face);
    vec2 pixel = max(fwidth(face), vec2(0.0001));
    float rim = 1. - smoothstep(0., 1., min(edge.x / pixel.x, edge.y / pixel.y));
    vec3 colour;
    float closeUp = sampleCity ? 1. : 0.;
    if (side.y > 0.5) {
      colour = mix(tint, vec3(1.), 0.22 + 0.2 * fract(seed));
      float inset = min(edge.x, edge.y);
      colour *= 1. - 0.13 * smoothstep(0.1, 0.16, inset);
      colour += closeUp * (0.24 * rim - 0.14 * (1. - smoothstep(0., 0.018, abs(inset - 0.07))));
    } else {
      float sun = 0.54 + dot(side, vec3(-0.21, 0., 0.20));
      vec3 wall = mix(vec3(0.055, 0.065, 0.14), tint * sun, 0.16 + 0.84 * face.y);
      vec2 cells = face * vec2(floor(dimensions.x * (sampleCity ? 7. : 5.)), max(1., floor(dimensions.y * (sampleCity ? 5. : 3.8))));
      vec2 panel = abs(fract(cells) - 0.5);
      float light = fract(dot(floor(cells), vec2(0.33, 0.66)) + seed);
      float windowLight = step(0.52, light) * step(panel.x, 0.31) * step(panel.y, 0.28);
      float detail = smoothstep(4., 12., 1. / pixel.x);
      colour = wall + tint * (mix(0.08, windowLight * 0.48, detail) + rim * 0.22);
      colour *= 0.71 + 0.29 * face.y;
      colour += closeUp * tint * (0.11 * step(panel.x, 0.30) * step(panel.y, 0.28) + 0.36 * step(0.978, face.y));
    }
    gl_FragColor = vec4(colour, 1.);
  }
`;

// The demo has five fixed lots and one optional sixth lot. All sit on one plane.
export const sampleGround = `
  varying vec2 ground;
  uniform vec2 lots[6];
  uniform float selected;
  void main(){
    vec2 p = vec2(ground.x, -ground.y);
    vec2 cell = abs(fract(p * 2. + 0.5) - 0.5) * 0.5;
    float px = max(fwidth(ground.x), fwidth(ground.y));
    float grid = 1. - smoothstep(0., px, min(cell.x, cell.y));
    float node = 1. - smoothstep(px, 1.65 * px, length(cell));
    float fade = 1. - smoothstep(1., 5.8, length(p));
    vec3 base = vec3(0.043, 0.051, 0.079);
    vec3 colour = base + vec3(0.16, 0.17, 0.34) * fade * (0.31 + grid * 0.25 + node * 0.55);
    for (int i=0; i<6; i++){
      vec2 d=abs(p - lots[i]);
      float edge = max(max(d.x,d.y), (d.x+d.y+0.12)*0.5) - 0.71;
      vec3 accent = float(i)==selected ? vec3(1.,0.71,0.28) : vec3(0.48,0.43,1.);
      colour += accent * (1. - smoothstep(0.,0.2,edge)) * 0.10;
      if (edge < 0.) {
        colour = mix(vec3(0.046,0.052,0.10),vec3(0.155,0.172,0.274), smoothstep(-0.36,-0.06,edge));
        colour += accent * (0.24 + 0.55 * step(0.49,min(d.x,d.y))) * smoothstep(-px*1.6,0.,edge);
        colour += accent * 0.34 * (1.-smoothstep(0.,px, abs(edge+0.065)));
      }
    }
    gl_FragColor = vec4(colour,1.);
  }
`;

export const streetVertex = `
  varying vec2 ground;
  void main() {
    ground = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

export const streetFragment = `
  varying vec2 ground;
  uniform vec2 span;
  uniform float pitch;
  void main() {
    vec2 uv = (ground + span * 0.5) / pitch;
    vec2 lane = abs(fract(uv + 0.5) - 0.5) * pitch;
    float road = min(lane.x, lane.y);
    vec2 outside = abs(ground) - span * 0.5;
    float distanceToCity = max(outside.x, outside.y);
    float fade = 1. - smoothstep(0., 0.6, distanceToCity / span.y);
    float px = max(fwidth(ground.x), fwidth(ground.y));
    float line = 1. - smoothstep(0., px, road);
    float dotLight = 1. - smoothstep(0., 1.8 * px, length(lane));
    vec3 base = vec3(0.043, 0.051, 0.079);
    vec3 colour = base + fade * (vec3(0.038, 0.041, 0.092) +
      vec3(0.05, 0.065, 0.12) * line + vec3(0.28, 0.38, 0.6) * dotLight);
    if (distanceToCity < 0.) {
      float markers = step(0.6, fract(max(lane.x, lane.y) * 1.5));
      colour += vec3(0.11, 0.16, 0.30) * line * markers;
      float curb = smoothstep(0.41 - px, 0.41, road);
      float pavement = smoothstep(0.41, 0.41 + px, road);
      colour += vec3(0.15, 0.17, 0.26) * curb - vec3(0.092, 0.095, 0.145) * pavement;
    }
    gl_FragColor = vec4(colour, 1.);
  }
`;
