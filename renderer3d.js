class World3DRenderer {
  constructor(canvas, world) {
    this.canvas = canvas;
    this.world = world;
    this.gl = canvas.getContext("webgl", { antialias: true, alpha: false });
    if (!this.gl) return;

    this.program = this.createProgram();
    this.locations = {
      position: this.gl.getAttribLocation(this.program, "aPosition"),
      normal: this.gl.getAttribLocation(this.program, "aNormal"),
      color: this.gl.getAttribLocation(this.program, "aColor"),
      matrix: this.gl.getUniformLocation(this.program, "uMatrix")
    };
    this.staticBuffer = this.gl.createBuffer();
    this.dynamicBuffer = this.gl.createBuffer();
    this.vertices = [];
    this.buildWorld();
    this.staticVertices = new Float32Array(this.vertices);
    this.staticCount = this.staticVertices.length / 9;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.staticBuffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, this.staticVertices, this.gl.STATIC_DRAW);
    this.vertices = [];
    this.gl.enable(this.gl.DEPTH_TEST);
    this.gl.depthFunc(this.gl.LEQUAL);
    this.gl.disable(this.gl.CULL_FACE);
  }

  createProgram() {
    const gl = this.gl;
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error(`3D shader compilation failed: ${message}`);
      }
      return shader;
    };
    const vertex = compile(gl.VERTEX_SHADER, `
      attribute vec3 aPosition;
      attribute vec3 aNormal;
      attribute vec3 aColor;
      uniform mat4 uMatrix;
      varying vec3 vNormal;
      varying vec3 vColor;
      varying float vDistance;
      void main() {
        vec4 position = vec4(aPosition, 1.0);
        gl_Position = uMatrix * position;
        vNormal = aNormal;
        vColor = aColor;
        vDistance = gl_Position.w;
      }
    `);
    const fragment = compile(gl.FRAGMENT_SHADER, `
      precision mediump float;
      varying vec3 vNormal;
      varying vec3 vColor;
      varying float vDistance;
      void main() {
        vec3 light = normalize(vec3(-0.45, 0.82, -0.3));
        float diffuse = max(dot(normalize(vNormal), light), 0.0);
        float shade = 0.58 + diffuse * 0.48;
        float fog = smoothstep(900.0, 4200.0, vDistance);
        vec3 color = vColor * shade;
        gl_FragColor = vec4(mix(color, vec3(0.61, 0.72, 0.72), fog), 1.0);
      }
    `);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`3D shader linking failed: ${gl.getProgramInfoLog(program)}`);
    }
    return program;
  }

  color(hex) {
    const value = Number.parseInt(hex.replace("#", ""), 16);
    return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
  }

  vertex(point, normal, color) {
    this.vertices.push(point[0], point[1], point[2], normal[0], normal[1], normal[2], color[0], color[1], color[2]);
  }

  quad(a, b, c, d, shade) {
    const ab = [b[0]-a[0], b[1]-a[1], b[2]-a[2]];
    const ac = [c[0]-a[0], c[1]-a[1], c[2]-a[2]];
    const normal = [
      ab[1]*ac[2]-ab[2]*ac[1],
      ab[2]*ac[0]-ab[0]*ac[2],
      ab[0]*ac[1]-ab[1]*ac[0]
    ];
    const length = Math.hypot(...normal) || 1;
    const n = normal.map(value=>value/length);
    const color = this.color(shade);
    this.vertex(a,n,color);this.vertex(b,n,color);this.vertex(c,n,color);
    this.vertex(a,n,color);this.vertex(c,n,color);this.vertex(d,n,color);
  }

  addBox(x,z,width,depth,height,color,base=0) {
    const a=[x,base,z],b=[x+width,base,z],c=[x+width,base,z+depth],d=[x,base,z+depth];
    const A=[x,base+height,z],B=[x+width,base+height,z],C=[x+width,base+height,z+depth],D=[x,base+height,z+depth];
    this.quad(a,b,B,A,color);
    this.quad(b,c,C,B,color);
    this.quad(c,d,D,C,color);
    this.quad(d,a,A,D,color);
    this.quad(A,B,C,D,color);
  }

  addOrientedBox(x,z,angle,length,width,height,color,base=0,forwardOffset=0,sideOffset=0) {
    const point=(forward,side)=>[
      x+Math.cos(angle)*(forward+forwardOffset)-Math.sin(angle)*(side+sideOffset),
      z+Math.sin(angle)*(forward+forwardOffset)+Math.cos(angle)*(side+sideOffset)
    ];
    const p0=point(-length/2,-width/2),p1=point(length/2,-width/2);
    const p2=point(length/2,width/2),p3=point(-length/2,width/2);
    const bottom=[p0,p1,p2,p3].map(p=>[p[0],base,p[1]]);
    const top=[p0,p1,p2,p3].map(p=>[p[0],base+height,p[1]]);
    for(let i=0;i<4;i++) {
      const next=(i+1)%4;
      this.quad(bottom[i],bottom[next],top[next],top[i],color);
    }
    this.quad(top[0],top[1],top[2],top[3],color);
  }

  addRoad(x,z,width,depth,color="#8d8e86") {
    this.addBox(x,z,width,depth,0.22,color,0.03);
    this.addBox(x+Math.min(width,depth)*.12,z+Math.min(width,depth)*.12,
      Math.max(1,width-Math.min(width,depth)*.24),
      Math.max(1,depth-Math.min(width,depth)*.24),0.025,"#b8b5a7",0.25);
    if(width>depth) {
      for(let mark=x+22;mark<x+width-12;mark+=54) this.addBox(mark,z+depth*.47,25,2,0.018,"#f2e7c9",0.28);
    } else {
      for(let mark=z+22;mark<z+depth-12;mark+=54) this.addBox(x+width*.47,mark,2,25,0.018,"#f2e7c9",0.28);
    }
  }

  addBuilding(building) {
    const {x,y,w,h,z,color}=building;
    this.addBox(x,y,w,h,z,color,0);
    this.addBox(x-3,y-3,w+6,h+6,2,"#7e7565",z);
    const columns=Math.max(2,Math.floor(w/38));
    const floors=Math.max(1,Math.floor(z/32));
    for(let floor=0;floor<floors;floor++) {
      const elevation=8+floor*25;
      if(elevation+12>=z) break;
      for(let column=0;column<columns;column++) {
        const wx=x+12+(column*(w-24))/Math.max(1,columns-1);
        this.addBox(wx-4,y-1,8,1.5,12,"#627577",elevation);
        this.addBox(x+w-1.5,y+12+(column*(h-24))/Math.max(1,columns-1),1.5,8,12,"#627577",elevation);
      }
    }
  }

  buildWorld() {
    const {WORLD,TOWN,MILITARY_BASE,AIRPORT,roads,river,highway,airportRoad,buildings,trees,weaponPickups}=this.world;
    this.addBox(-500,-600,WORLD.w+1000,WORLD.h+1200,.08,"#b3975c",-.08);
    this.addBox(0,0,TOWN.w,TOWN.h,.12,"#718052",.02);
    this.addBox(river.x,river.y,river.w,river.h,.12,"#4f8490",.08);
    this.addBox(0,river.y-7,river.w,7,.16,"#9d9876",.1);
    this.addBox(0,river.y+river.h,river.w,7,.16,"#9d9876",.1);
    this.addBox(1080,1148,180,252,.4,"#d0bf72",.14);
    this.addRoad(1090,1158,160,232,"#525754");
    for(let x=1095;x<1245;x+=22) this.addBox(x,1158,4,232,.4,"#777c73",.55);

    this.addBox(1900,300,390,300,.12,"#9aae77",.16);
    this.addBox(80,1430,380,280,.12,"#8d9f72",.16);
    for(const road of roads) this.addRoad(road.x,road.y,road.w,road.h);

    this.addRoad(highway.x,highway.y,highway.w,highway.h,"#505452");
    this.addRoad(3000,highway.y+highway.h,58,562,"#505452");
    this.addRoad(airportRoad.x,airportRoad.y,airportRoad.w,airportRoad.h,"#676a65");
    this.addRoad(2900,1580,80,480,"#77756b");
    this.addRoad(2900,2010,520,55,"#77756b");

    for(const building of buildings) this.addBuilding(building);

    const base=MILITARY_BASE;
    this.addBox(base.x,base.y,base.w,base.h,.3,"#807b66",.1);
    const fence="#65685e";
    this.addBox(base.x,base.y,8,base.h,7,fence,.3);
    this.addBox(base.x+base.w-8,base.y,8,base.h,7,fence,.3);
    this.addBox(base.x,base.y,base.w,8,7,fence,.3);
    this.addBox(base.x,base.y+base.h-8,base.w,8,7,fence,.3);
    this.addBox(base.x,base.y+260,10,120,1.2,"#c6b56c",7.5);
    this.addBox(base.x+28,base.y+42,75,60,21,"#a19a82");
    this.addBox(base.x+36,base.y+33,58,68,5,"#777668",21);
    for(const [x,y] of [[base.x+35,base.y+35],[base.x+base.w-75,base.y+35],[base.x+35,base.y+base.h-75],[base.x+base.w-75,base.y+base.h-75]]) {
      this.addBox(x,y,38,38,30,"#777866");
      this.addBox(x+8,y+8,22,22,34,"#908d79");
      this.addBox(x+15,y+15,8,8,39,"#4d5550");
    }
    this.addBox(base.x+180,base.y+360,240,90,16,"#777b72");
    this.addBox(base.x+195,base.y+375,210,58,2,"#5c655d",16);
    this.addBox(base.x+250,base.y+450,120,70,7,"#777866");
    this.addBox(base.x+275,base.y+100,190,130,27,"#9a967f");
    this.addBox(base.x+300,base.y+85,145,116,7,"#73796e",27);
    this.addBox(base.x+420,base.y+330,135,105,24,"#a39d84");
    this.addBox(base.x+435,base.y+315,105,90,7,"#74796d",24);
    this.addBox(base.x+110,base.y+180,105,95,16,"#8e8a73");
    this.addBox(base.x+530,base.y+185,70,150,13,"#8e8a73");

    const airport=AIRPORT;
    this.addBox(airport.x,airport.y,airport.w,airport.h,.12,"#aaa594",.08);
    this.addRoad(airport.x+95,airport.y+365,airport.w-170,130,"#454b4b");
    for(let x=airport.x+150;x<airport.x+airport.w-120;x+=100) {
      this.addBox(x,airport.y+426,48,3,.02,"#eee9d9",.31);
    }
    this.addRoad(airport.x+270,airport.y+230,600,62,"#777b75");
    this.addBox(airport.x+210,airport.y+112,260,90,31,"#c4b995");
    this.addBox(airport.x+230,airport.y+99,220,88,7,"#7d7768",31);
    this.addBox(airport.x+560,airport.y+75,220,170,28,"#a99d7d");
    this.addBox(airport.x+575,airport.y+60,190,164,9,"#716f63",28);
    this.addBox(airport.x+830,airport.y+145,210,120,18,"#777d78");

    for(const tree of trees) {
      this.addBox(tree.x-2,tree.y-2,4,4,25,"#76593b");
      this.addBox(tree.x-11,tree.y-11,22,22,20,"#41613b",23);
      this.addBox(tree.x-7,tree.y-7,14,14,9,"#63804a",36);
    }
    for(let i=0;i<110;i++) {
      const x=2500+(i*137)%2150;
      const z=100+(i*251)%2950;
      const nearAirport=x>airport.x-90&&x<airport.x+airport.w+90&&z>airport.y-90&&z<airport.y+airport.h+90;
      const nearBase=x>base.x-100&&x<base.x+base.w+100&&z>base.y-100&&z<base.y+base.h+100;
      if(nearAirport||nearBase) continue;
      const cactus="#477148";
      this.addBox(x-3,z-3,6,6,18+(i%5)*3,cactus);
      if(i%3===0) {
        this.addBox(x-10,z-3,7,5,8,cactus,9);
        this.addBox(x-10,z-3,5,5,8,cactus,9);
        this.addBox(x+4,z-3,7,5,12,cactus,12);
      }
      if(i%4===0) this.addBox(x+20,z+16,16,14,3,"#8a7959");
    }
    for(const pickup of weaponPickups) this.addBox(pickup.x-8,pickup.y-8,16,16,7,"#d6a649",.5);
  }

  vehicle(builder,vehicle) {
    const angle=vehicle.angle;
    const altitude=vehicle.altitude||0;
    if(vehicle.type==="jet") {
      builder.addOrientedBox(vehicle.x,vehicle.y,angle,68,12,8,"#a9b0a7",altitude+3);
      builder.addOrientedBox(vehicle.x,vehicle.y,angle,34,104,3,"#87948d",altitude+8);
      builder.addOrientedBox(vehicle.x,vehicle.y,angle,18,28,21,"#7b8985",altitude+6,-22);
      builder.addOrientedBox(vehicle.x,vehicle.y,angle,5,27,24,"#636f6c",altitude+6,-30);
      return;
    }
    if(vehicle.type==="tank") {
      builder.addOrientedBox(vehicle.x,vehicle.y,angle,52,36,14,vehicle.color,altitude);
      builder.addOrientedBox(vehicle.x,vehicle.y,angle,27,24,9,"#536048",altitude+14);
      builder.addOrientedBox(vehicle.x,vehicle.y,angle,26,4,4,"#41453e",altitude+18);
      builder.addOrientedBox(vehicle.x,vehicle.y,angle,55,6,5,"#59604c",altitude+1,0,-15);
      builder.addOrientedBox(vehicle.x,vehicle.y,angle,55,6,5,"#59604c",altitude+1,0,15);
      return;
    }
    builder.addOrientedBox(vehicle.x,vehicle.y,angle,42,22,8,vehicle.color,altitude);
    builder.addOrientedBox(vehicle.x,vehicle.y,angle,20,16,7,"#34464b",altitude+8);
  }

  npc(builder,npc) {
    builder.addBox(npc.x-2,npc.y-2,4,4,13,npc.alert>0?"#d95d50":npc.color);
    builder.addBox(npc.x-3,npc.y-3,6,6,6,"#d1aa87",13);
  }

  render(state) {
    if(!this.gl) return;
    const gl=this.gl;
    const ratio=Math.min(window.devicePixelRatio||1,2);
    const width=Math.floor(this.canvas.clientWidth*ratio);
    const height=Math.floor(this.canvas.clientHeight*ratio);
    if(this.canvas.width!==width||this.canvas.height!==height) {
      this.canvas.width=width;this.canvas.height=height;
    }
    gl.viewport(0,0,width,height);
    gl.clearColor(.61,.72,.72,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.program);

    const vehicle=state.player.inCar;
    const x=vehicle?vehicle.x:state.player.x;
    const z=vehicle?vehicle.y:state.player.y;
    const angle=vehicle?vehicle.angle:state.player.angle;
    const altitude=vehicle?vehicle.altitude||0:0;
    const distance=vehicle?.type==="jet"?250:vehicle?.type==="tank"?190:155;
    const target=[x+Math.cos(angle)*22,altitude+8,z+Math.sin(angle)*22];
    const eye=[x-Math.cos(angle)*distance,altitude+250,z-Math.sin(angle)*distance];
    const matrix=multiply(perspective(Math.PI/3,width/Math.max(1,height),1,6500),lookAt(eye,target,[0,1,0]));

    this.drawBuffer(this.staticBuffer,this.staticCount,matrix);
    this.vertices=[];
    for(const car of state.cars) this.vehicle(this,car);
    if(!state.player.inCar) {
      this.addBox(state.player.x-4,state.player.y-4,8,8,16,"#ece4d6");
      this.addBox(state.player.x-3,state.player.y-3,6,6,5,"#cda98a",16);
    }
    for(const npc of state.npcs) this.npc(this,npc);
    for(const bullet of state.bullets) this.addBox(bullet.x-1,bullet.y-1,2,2,3,"#ffe17c",7);
    for(const item of state.collectibles) {
      if(!item.collected) this.addBox(item.x-4,item.y-4,8,8,9,"#ffd166",4);
    }
    for(const item of state.weaponPickups) {
      if(!item.collected) this.addBox(item.x-5,item.y-5,10,10,7,"#e3bd5a",.5);
    }
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER,this.dynamicBuffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER,new Float32Array(this.vertices),gl.DYNAMIC_DRAW);
    this.drawBuffer(this.dynamicBuffer,this.vertices.length/9,matrix);
  }

  drawBuffer(buffer,count,matrix) {
    const gl=this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    const stride=9*Float32Array.BYTES_PER_ELEMENT;
    gl.enableVertexAttribArray(this.locations.position);
    gl.vertexAttribPointer(this.locations.position,3,gl.FLOAT,false,stride,0);
    gl.enableVertexAttribArray(this.locations.normal);
    gl.vertexAttribPointer(this.locations.normal,3,gl.FLOAT,false,stride,3*Float32Array.BYTES_PER_ELEMENT);
    gl.enableVertexAttribArray(this.locations.color);
    gl.vertexAttribPointer(this.locations.color,3,gl.FLOAT,false,stride,6*Float32Array.BYTES_PER_ELEMENT);
    gl.uniformMatrix4fv(this.locations.matrix,false,matrix);
    gl.drawArrays(gl.TRIANGLES,0,count);
  }
}

function perspective(fov,aspect,near,far) {
  const f=1/Math.tan(fov/2),range=1/(near-far);
  return new Float32Array([
    f/aspect,0,0,0,
    0,f,0,0,
    0,0,(near+far)*range,-1,
    0,0,near*far*2*range,0
  ]);
}

function lookAt(eye,target,up) {
  const normalize=v=>{const length=Math.hypot(...v)||1;return v.map(n=>n/length);};
  const subtract=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((sum,value,i)=>sum+value*b[i],0);
  const z=normalize(subtract(eye,target));
  const x=normalize(cross(up,z));
  const y=cross(z,x);
  return new Float32Array([
    x[0],y[0],z[0],0,
    x[1],y[1],z[1],0,
    x[2],y[2],z[2],0,
    -dot(x,eye),-dot(y,eye),-dot(z,eye),1
  ]);
}

function multiply(a,b) {
  const result=new Float32Array(16);
  for(let column=0;column<4;column++) {
    for(let row=0;row<4;row++) {
      for(let k=0;k<4;k++) result[column*4+row]+=a[k*4+row]*b[column*4+k];
    }
  }
  return result;
}

window.World3DRenderer=World3DRenderer;
