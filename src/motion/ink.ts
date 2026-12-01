// Time enters only through periodic waves: phase 0 and 1
// produce the same image, including the displacement and grain.
export const fragment = `
precision highp float;
uniform vec2 resolution;
uniform float phase, density, flow, mode, seed;
#define PI 3.14159265359
float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p) {
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p) { float v=0.,a=.5; for(int i=0;i<5;i++){v+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+2.7;a*=.5;}return v; }
void main(){
 vec2 p=(gl_FragCoord.xy-.5*resolution)/min(resolution.x,resolution.y)*3.1;
 float t=phase*2.*PI;
 // Keep the artwork's orientation fixed; only radial waves and ink swell move.
 p.y*=1.+.025*sin(t)*flow;
 float a=atan(p.y,p.x), r=length(p);
 vec2 q=p*(3.+.18*sin(t)*flow)+vec2(.10*sin(t),.06*sin(2.*t))*flow+seed;
 float n=fbm(q), fine=fbm(q*7.);
 float wobble=.065*sin(a*3.)*(1.+.3*sin(t)*flow)+.035*sin(a*7.)*(1.+.25*cos(t)*flow);
 float radius=.76+wobble+.045*sin(t)*flow;
 float d=r-radius+.024*sin(r*19.-2.*t)*flow;
 float angular=fbm(vec2(cos(a),sin(a))*3.7+seed);
 float width=mix(.052,.165,angular)*density;
 if(mode>0.5 && mode<1.5) width*=1.7;
 if(mode>1.5) { width*=.58; d+=.055*sin(a*2.)*(1.+.3*sin(t)*flow); }
 float warp=(n-.5)*.19*flow+(fine-.5)*.045;
 float core=exp(-pow((d+warp)/width,2.))*smoothstep(.22,.67,angular+.18*n);
 float haze=exp(-pow((d+warp*.8)/(width*2.3),2.))*.26;
 float fibers=pow(.5+.5*sin(d*235.+n*24.+sin(a*5.)*5.),12.);
 float strokes=exp(-pow((d+warp*.35)/(.12+.04*sin(a*4.)),2.))*fibers*.5;
 float outer=exp(-pow((d-.12+warp)/.14,2.))*pow(fine,3.)*.7;
 float grit=hash(gl_FragCoord.xy+seed);
 float ink=core*1.65+strokes+outer+haze;
 ink=clamp(ink*(.58+grit*.75)+(grit-.5)*haze*1.8,0.,1.);
 float paper=(hash(gl_FragCoord.xy*.81)-.5)*.018;
 vec3 bg=vec3(.969,.960,.947)+paper;
 gl_FragColor=vec4(mix(bg,vec3(.055,.061,.058),ink),1.);
}`;

export function createInk(canvas: HTMLCanvasElement) {
 const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
 if (!gl) throw new Error('WebGL을 지원하는 브라우저에서 열어주세요.');
 const shader = (type: number, source: string) => {
  const s = gl.createShader(type)!; gl.shaderSource(s, source); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'Shader error');
  return s;
 };
 const program=gl.createProgram()!;
 const vs=shader(gl.VERTEX_SHADER,'attribute vec2 position; void main(){gl_Position=vec4(position,0.,1.);}');
 const fs=shader(gl.FRAGMENT_SHADER,fragment);
 gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error('그래픽 초기화 실패');
 gl.useProgram(program);
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
 const pos=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
 const locations=Object.fromEntries(['resolution','phase','density','flow','mode','seed'].map(k=>[k,gl.getUniformLocation(program,k)]));
 return {
  draw(phase:number,density:number,flow:number,mode:number,seed:number){
   gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(locations.resolution,canvas.width,canvas.height);
   for(const [k,v] of Object.entries({phase: phase===1?0:phase,density,flow,mode,seed}))gl.uniform1f(locations[k],v);
   gl.drawArrays(gl.TRIANGLES,0,6);
  },
  dispose(){gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);}
 };
}
