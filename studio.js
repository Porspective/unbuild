// Render the indexed scan directly. The drawing mode is a projection of
// this same mesh. Lines are intersections with equally spaced planes.
const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 pigment;
uniform vec4 rotation;
uniform vec3 scale;
out vec3 surface;
out vec3 ink;
out vec3 local;
vec3 rotate(vec3 v){
 float z=rotation.y*v.x+rotation.x*v.z;
 return vec3(rotation.x*v.x-rotation.y*v.z, rotation.z*v.y-rotation.w*z,rotation.w*v.y+rotation.z*z);
}
void main(){
 vec3 p=rotate(position);
 gl_Position=vec4(p*scale,1.);
 surface=rotate(normal);
 ink=pigment;
 local=position;
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 surface;
in vec3 ink;
in vec3 local;
out vec4 pixel;
uniform int mode;
uniform float lineScale;
uniform float divider;
float contour(float v){
 float width=max(0.0001,fwidth(v));
 float dist=abs(fract(v+.5)-.5);
 return (1.-smoothstep(width*.2,width*.94,dist))*(1.-smoothstep(.35,.7,width));
}
void main(){
 vec3 n=normalize(surface);
 float key=max(0.,dot(n, normalize(vec3(-.6,.83,.65))));
 float rim=pow(1.-max(0.,n.z),3.);
 vec3 mirror=reflect(vec3(0.,0.,-1.),n);
 float softbox=pow(max(0.,dot(mirror,normalize(vec3(-.35,.87,.3)))),9.);
 float edge=pow(max(0.,dot(mirror,normalize(vec3(.96,.3,-.4)))),16.);
 vec3 rgb;
 if(mode==1){
  rgb=mix(vec3(.32,.39,.49),vec3(.84,.89,.92),key)+.055*n.y;
  rgb+=.17*softbox+.24*edge+.14*rim;
 }else{
  rgb=ink*(1.035+.16*key+.035*n.y);
  rgb+=vec3(.67,.83,1.)*(.052*softbox+.1*edge+rim*.17);
 }
 vec3 p=local*lineScale;
 float h=contour(p.y),v=max(contour(p.x),contour(p.z));
 if(mode==2 && gl_FragCoord.x<divider){
   vec3 paper=vec3(.042,.176,.33)+vec3(.033,.138,.25)*key;
   float intensity=max(.58*h,.42*v)+.83*rim+.13*key;
   rgb=mix(paper,vec3(.77,.935,1.),clamp(intensity,0.,1.));
 }
 pixel=vec4(rgb,1.);
}`;

export function studio(canvas, refresh) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
  });
  if (!gl) return null;
  let program,
    buffers = [],
    mesh,
    loc;
  function init() {
    program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    loc = Object.fromEntries(
      ["rotation", "scale", "mode", "divider", "lineScale"].map((k) => [
        k,
        gl.getUniformLocation(program, k),
      ]),
    );
    gl.enable(gl.DEPTH_TEST);
  }
  function clear() {
    for (const b of buffers) gl.deleteBuffer(b);
    buffers = [];
  }
  function load(data) {
    clear();
    mesh = data;
    [data.pos, data.normal, data.rgb, data.indices].forEach((array, i) => {
      const buf = gl.createBuffer();
      buffers.push(buf);
      const target = i === 3 ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER;
      gl.bindBuffer(target, buf);
      gl.bufferData(target, array, gl.STATIC_DRAW);
      if (i === 3) return;
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(
        i,
        3,
        i === 2 ? gl.UNSIGNED_BYTE : gl.FLOAT,
        i === 2,
        0,
        0,
      );
    });
  }
  init();
  function restore() {
    init();
    if (mesh) load(mesh);
    refresh();
  }
  function lost(e) {
    e.preventDefault();
  }
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restore);
  return {
    load,
    draw(w, h, c, s, ct, st, m, extent, mode, split) {
      if (gl.isContextLost()) return;
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(loc.rotation, c, s, ct, st);
      gl.uniform3f(loc.scale, (2 * m) / w, (2 * m) / h, -1 / extent);
      gl.uniform1i(loc.mode, mode);
      gl.uniform1f(loc.divider, w * split);
      gl.uniform1f(loc.lineScale, 32 / extent);
      gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_INT, 0);
    },
    close() {
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restore);
      mesh = null;
      clear();
      gl.deleteProgram(program);
    },
  };
}
