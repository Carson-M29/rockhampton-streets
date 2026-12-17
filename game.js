const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const mapCanvas = document.getElementById("map");
const mctx = mapCanvas.getContext("2d");
const worldMapCanvas = document.getElementById("worldMap");
const worldMapCtx = worldMapCanvas.getContext("2d");
let worldRenderer = null;

const WORLD = { w: 4800, h: 3200 };
const TOWN = { w: 2400, h: 1800 };
const MILITARY_BASE = { x: 3900, y: 680, w: 650, h: 600 };
const AIRPORT = { x: 3250, y: 2000, w: 1400, h: 900 };
const ISO_X = 0.62;
const ISO_Y = 0.34;
const ISO_Z = 0.86;
let dpr = 1;
let running = false;
let mapOpen = false;
let lastTime = 0;
let gameTime = 12 * 60;

const keys = {};
const mouse = { x: 0, y: 0, down: false };

const player = {
  x: 980, y: 940, r: 12, angle: 0,
  speed: 190, health: 100, armor: 35,
  inCar: null, money: 1250, ammo: 48, mag: 12,
  magSize: 12, weapon: "Pistol",
  shootCooldown: 0, invincible: 0, insideBase: false
};

const camera = { x: player.x, y: player.y };

const roads = [
  { x: 0, y: 980, w: TOWN.w, h: 72, name: "Quay Street" },
  { x: 0, y: 760, w: TOWN.w, h: 58, name: "East Street" },
  { x: 0, y: 1280, w: TOWN.w, h: 62, name: "Berserker Street" },
  { x: 0, y: 420, w: TOWN.w, h: 48, name: "Murray Street" },
  { x: 0, y: 590, w: TOWN.w, h: 48, name: "Denham Street" },
  { x: 0, y: 1590, w: TOWN.w, h: 50, name: "Allenstown Road" },
  { x: 500, y: 0, w: 64, h: TOWN.h, name: "William Street" },
  { x: 820, y: 0, w: 68, h: TOWN.h, name: "Denham Street" },
  { x: 1120, y: 0, w: 72, h: TOWN.h, name: "Bolsover Street" },
  { x: 1460, y: 0, w: 66, h: TOWN.h, name: "William Street" },
  { x: 1780, y: 0, w: 64, h: TOWN.h, name: "George Street" },
  { x: 2100, y: 0, w: 68, h: TOWN.h, name: "Elphinstone Street" },
];

const river = { x: 0, y: 1160, w: 2400, h: 240 };
const highway = { x: 2250, y: 940, w: 1650, h: 78 };
const airportRoad = { x: 2950, y: 1580, w: 510, h: 56 };
const buildings = [
  { x: 580, y: 820, w: 190, h: 105, z: 58, name: "Post Office", color:"#d6c5a5" },
  { x: 910, y: 650, w: 150, h: 80, z: 78, name: "Rockhampton Club", color:"#ad9a77" },
  { x: 1205, y: 650, w: 180, h: 85, z: 92, name: "Customs House", color:"#c5b786" },
  { x: 1535, y: 820, w: 175, h: 130, z: 45, name: "Arena", color:"#999989" },
  { x: 1840, y: 650, w: 190, h: 100, z: 52, name: "Botanic Gallery", color:"#b6b095" },
  { x: 580, y: 1060, w: 200, h: 85, z: 64, name: "Riverside Hotel", color:"#a88d68" },
  { x: 900, y: 1060, w: 150, h: 88, z: 38, name: "Quay Wharf", color:"#867864" },
  { x: 1195, y: 1060, w: 235, h: 82, z: 110, name: "CBD Centre", color:"#aeb0a3" },
  { x: 1510, y: 1060, w: 210, h: 82, z: 56, name: "City Markets", color:"#c59c73" },
  { x: 2150, y: 820, w: 170, h: 115, z: 42, name: "East Garage", color:"#9a9a8a" },
  { x: 2160, y: 1340, w: 150, h: 110, z: 54, name: "Rail Depot", color:"#826d54" },
  { x: 120, y: 1360, w: 260, h: 170, z: 24, name: "Archer Park", color:"#a7a184" },
];

const houseColors = ["#c9b58e","#d3c7a6","#b7b69d","#c28f69","#aab49b","#d1b988"];
const houseNames = ["Corner Store","Queenslander","Bakery","Workshop","Terrace House","Local Shops"];
for(let y=120,row=0;y<1760;y+=170,row++) {
  for(let x=95,col=0;x<2310;x+=175,col++) {
    const lotX=x+((row*37+col*19)%32);
    const lotY=y+((row*23+col*31)%28);
    const lotW=62+(row*13+col*17)%35;
    const lotH=48+(row*19+col*11)%34;
    const crossesRoad=roads.some(r=>lotX<r.x+r.w&&lotX+lotW>r.x&&lotY<r.y+r.h&&lotY+lotH>r.y);
    const inRiver=lotY<river.y+river.h&&lotY+lotH>river.y;
    const overlaps=buildings.some(b=>lotX<b.x+b.w+16&&lotX+lotW>b.x-16&&lotY<b.y+b.h+16&&lotY+lotH>b.y-16);
    if(crossesRoad||inRiver||overlaps) continue;
    buildings.push({
      x:lotX,y:lotY,w:lotW,h:lotH,z:18+(row*7+col*9)%25,
      name:houseNames[(row*3+col)%houseNames.length],
      color:houseColors[(row+col*2)%houseColors.length]
    });
  }
}

const trees = [];
for (let i = 0; i < 150; i++) {
  const x = (i * 193 + 70) % TOWN.w;
  const y = (i * 317 + 90) % TOWN.h;
  if (!roadAt(x, y) && !collidesBuilding(x,y,10) && !(x > 0 && x < 650 && y > 1430)) {
    trees.push({ x, y, r: 12 + (i * 7) % 10 });
  }
}

const cars = [
  { x: 1060, y: 998, r: 18, angle: 0, color:"#c83a37", speed:0, ai:false, stolen:false, name:"Hatch", type:"car" },
  { x: 1490, y: 1310, r: 19, angle: Math.PI/2, color:"#e5c24c", speed:0, ai:false, stolen:false, name:"Comet", type:"car" },
  { x: 860, y: 780, r: 18, angle: Math.PI, color:"#4e74a8", speed:0, ai:false, stolen:false, name:"Sedan", type:"car" },
  { x: 2120, y: 1016, r: 19, angle: 0, color:"#e4e3dc", speed:0, ai:false, stolen:false, name:"UTE", type:"car" },
  { x: 530, y: 1310, r: 19, angle: Math.PI/2, color:"#3b8f67", speed:0, ai:true, stolen:false, name:"Cruiser", type:"car" },
  { x: 2130, y: 790, r: 19, angle: -Math.PI/2, color:"#c56834", speed:0, ai:true, stolen:false, name:"Utility", type:"car" },
  { x: 4190, y: 880, r: 26, angle: 0, color:"#66734b", speed:0, ai:false, stolen:false, name:"M1 Tank", type:"tank" },
  { x: 4325, y: 1080, r: 32, angle: 0, color:"#82907a", speed:0, ai:false, stolen:false, name:"Fighter Jet", type:"jet", altitude:0 },
  { x: 4210, y: 2180, r: 32, angle: Math.PI/2, color:"#bbc3bd", speed:0, ai:false, stolen:false, name:"Airport Jet", type:"jet", altitude:0 },
];

const weaponPickups = [
  { x: 4025, y: 835, name:"Service rifle", collected:false },
  { x: 4090, y: 1150, name:"Ammo crate", collected:false },
  { x: 4410, y: 920, name:"Rifle", collected:false },
];

const npcs = [];
for (let i = 0; i < 25; i++) {
  npcs.push({
    x: 380 + (i * 137) % 1800,
    y: 220 + (i * 239) % 1400,
    r: 7, angle: i * 1.7, speed: 18 + i % 4 * 5,
    health: 100, alert:0, color:["#d8a45b","#5a8ea4","#b66e58","#718d55"][i%4]
  });
}

const bullets = [];
const collectibles = [];
for (let i = 0; i < 12; i++) {
  collectibles.push({
    x: 320 + (i * 211) % 1900,
    y: 340 + (i * 173) % 1200,
    collected: false
  });
}

let wanted = 0;
let wantedDecay = 0;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  canvas.style.width = innerWidth + "px";
  canvas.style.height = innerHeight + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function roadAt(x, y) {
  return roads.some(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
}

function collidesBuilding(x, y, r) {
  return buildings.some(b => x+r > b.x && x-r < b.x+b.w && y+r > b.y && y-r < b.y+b.h);
}

function inputVector() {
  let x = (keys.KeyD ? 1:0) - (keys.KeyA ? 1:0);
  let y = (keys.KeyS ? 1:0) - (keys.KeyW ? 1:0);
  if (mobileVector.x || mobileVector.y) { x = mobileVector.x; y = mobileVector.y; }
  const len = Math.hypot(x,y);
  return len ? {x:x/len,y:y/len} : {x:0,y:0};
}

const mobileVector = { x:0, y:0 };

function update(dt) {
  if (!running || mapOpen) return;
  gameTime = (gameTime + dt * 8) % (24 * 60);
  player.shootCooldown -= dt;
  player.invincible -= dt;

  if (player.inCar) {
    const car = player.inCar;
    const forward = (keys.KeyW || mobileVector.y < -0.25) ? 1 : 0;
    const backward = (keys.KeyS || mobileVector.y > 0.25) ? 1 : 0;
    const left = (keys.KeyA || mobileVector.x < -0.25) ? 1 : 0;
    const right = (keys.KeyD || mobileVector.x > 0.25) ? 1 : 0;
    const acceleration=car.type==="jet"?420:car.type==="tank"?150:260;
    const maxSpeed=car.type==="jet"?760:car.type==="tank"?145:300;
    car.speed += (forward ? acceleration : backward ? -acceleration*.58 : 0) * dt;
    car.speed *= Math.pow(0.985, dt * 60);
    car.speed = Math.max(-maxSpeed*.4, Math.min(maxSpeed, car.speed));
    if (Math.abs(car.speed) > 8) car.angle += (right-left) * 1.8 * dt * Math.sign(car.speed);
    car.x += Math.cos(car.angle) * car.speed * dt;
    car.y += Math.sin(car.angle) * car.speed * dt;
    if(car.type==="jet") {
      if(keys.Space&&car.speed>190) car.altitude=Math.min(260,car.altitude+130*dt);
      else if(car.altitude>0) car.altitude=Math.max(0,car.altitude-(keys.ShiftLeft||keys.ShiftRight?170:26)*dt);
    }
    car.x = Math.max(30, Math.min(WORLD.w-30, car.x));
    car.y = Math.max(30, Math.min(WORLD.h-30, car.y));
    player.x = car.x;
    player.y = car.y;
  } else {
    const v = inputVector();
    if (v.x || v.y) {
      const nx = player.x + v.x * player.speed * dt;
      const ny = player.y + v.y * player.speed * dt;
      if (!collidesBuilding(nx, player.y, player.r)) player.x = nx;
      if (!collidesBuilding(player.x, ny, player.r)) player.y = ny;
      player.angle = Math.atan2(v.y,v.x);
    }
  }

  player.x = Math.max(15, Math.min(WORLD.w-15, player.x));
  player.y = Math.max(15, Math.min(WORLD.h-15, player.y));

  for (const car of cars) {
    if (car.ai && !car.stolen) {
      car.angle += Math.sin((gameTime + car.x)*0.002) * dt * 0.3;
      car.x += Math.cos(car.angle) * 45 * dt;
      car.y += Math.sin(car.angle) * 45 * dt;
      if (car.x < 30 || car.x > WORLD.w-30) car.angle += Math.PI;
      if (car.y < 30 || car.y > WORLD.h-30) car.angle += Math.PI;
    }
  }

  for (const npc of npcs) {
    npc.alert -= dt;
    if (npc.alert > 0) {
      const dx = npc.x - player.x, dy = npc.y - player.y;
      const d = Math.hypot(dx,dy) || 1;
      npc.angle = Math.atan2(dy,dx);
      npc.x += dx/d * npc.speed * 1.5 * dt;
      npc.y += dy/d * npc.speed * 1.5 * dt;
    } else {
      npc.x += Math.cos(npc.angle) * npc.speed * dt;
      npc.y += Math.sin(npc.angle) * npc.speed * dt;
      if (Math.random() < dt*.12) npc.angle += (Math.random()-0.5)*1.2;
    }
    npc.x = Math.max(20, Math.min(WORLD.w-20,npc.x));
    npc.y = Math.max(20, Math.min(WORLD.h-20,npc.y));
  }

  for (const b of bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
  }
  for (let i=bullets.length-1;i>=0;i--) {
    const b=bullets[i];
    if (b.life <= 0) bullets.splice(i,1);
  }

  for (const c of collectibles) {
    if (!c.collected && Math.hypot(c.x-player.x,c.y-player.y)<28) {
      c.collected=true;
      player.money += 250;
      showToast("+ $250");
    }
  }

  const insideBase=player.x>=MILITARY_BASE.x&&player.x<=MILITARY_BASE.x+MILITARY_BASE.w
    &&player.y>=MILITARY_BASE.y&&player.y<=MILITARY_BASE.y+MILITARY_BASE.h;
  if(insideBase&&!player.insideBase) {
    wanted=5;
    wantedDecay=0;
    showToast("RESTRICTED AREA  •  MAXIMUM WANTED");
  }
  player.insideBase=insideBase;

  if(wanted>0&&player.insideBase) {
    wantedDecay=0;
  } else if (wanted > 0) {
    wantedDecay += dt;
    if (wantedDecay > 12) { wanted = Math.max(0,wanted-1); wantedDecay=0; }
  }

  camera.x += (player.x - camera.x) * Math.min(1,dt*6);
  camera.y += (player.y - camera.y) * Math.min(1,dt*6);

  updateHUD();
  updatePrompt();
}

function updatePrompt() {
  const prompt = document.getElementById("prompt");
  let text = "";
  if (!player.inCar) {
    const near = cars.find(c => Math.hypot(c.x-player.x,c.y-player.y)<Math.max(55,c.r*2.5));
    const pickup=weaponPickups.find(item=>!item.collected&&Math.hypot(item.x-player.x,item.y-player.y)<50);
    if (near) text = `Press E to enter ${near.name}`;
    else if(pickup) text=`Press E to take ${pickup.name}`;
  } else {
    text = player.inCar.type==="jet"&&player.inCar.altitude>4
      ? "Land before exiting the jet"
      : player.inCar.type==="jet" ? "WASD fly • Space take off • Shift descend • E exit"
      : "WASD drive • E exit vehicle";
  }
  prompt.textContent=text;
  prompt.classList.toggle("visible",!!text);
}

function shoot() {
  if (!running || player.shootCooldown > 0) return;
  if (player.mag <= 0) {
    if (player.ammo > 0) {
      player.mag=Math.min(player.magSize,player.ammo);
      player.ammo-=player.mag;
      showToast("Reloaded");
    }
    else { showToast("Out of ammo"); }
    player.shootCooldown=.5;
    return;
  }
  player.mag--;
  player.shootCooldown=player.weapon==="Rifle"?.095:.16;

  const sx = player.x, sy = player.y;
  let angle;
  if (player.inCar) {
    angle = player.inCar.angle;
  } else {
    if (mouse.down) {
      const sx = mouse.x-innerWidth/2;
      const sy = mouse.y-innerHeight*.49;
      const dx = sx/(2*ISO_X) + sy/(2*ISO_Y);
      const dy = -sx/(2*ISO_X) + sy/(2*ISO_Y);
      angle = Math.atan2(dy,dx);
    } else {
      angle = player.angle;
    }
  }
  bullets.push({ x:sx+Math.cos(angle)*24, y:sy+Math.sin(angle)*24, vx:Math.cos(angle)*760, vy:Math.sin(angle)*760, life:1.2 });

  wanted = Math.min(5,wanted+1);
  wantedDecay=0;

  for (const npc of npcs) {
    const d=Math.hypot(npc.x-sx,npc.y-sy);
    if (d<420) npc.alert=8;
  }
}

function enterExit() {
  if (player.inCar) {
    const car = player.inCar;
    if(car.type==="jet"&&car.altitude>4) {
      showToast("LAND BEFORE EXITING");
      return;
    }
    const side = car.angle + Math.PI/2;
    player.x = car.x + Math.cos(side)*38;
    player.y = car.y + Math.sin(side)*38;
    player.inCar = null;
  } else {
    const near = cars.find(c => Math.hypot(c.x-player.x,c.y-player.y)<Math.max(55,c.r*2.5));
    if (near) {
      player.inCar=near;
      near.stolen=true;
      near.ai=false;
      if (!near.warned) { wanted=Math.min(5,wanted+2); near.warned=true; }
      if(near.type==="tank") showToast("TANK TAKEN  •  DRIVE WITH WASD");
      if(near.type==="jet") showToast("JET TAKEN  •  BUILD SPEED, THEN HOLD SPACE");
    } else {
      const pickup=weaponPickups.find(item=>!item.collected&&Math.hypot(item.x-player.x,item.y-player.y)<50);
      if(pickup) {
        pickup.collected=true;
        if(pickup.name==="Service rifle") {
          player.weapon="Rifle";
          player.magSize=30;
          player.mag=30;
          player.ammo+=90;
          showToast("SERVICE RIFLE TAKEN");
        } else {
          player.ammo+=45;
          showToast("AMMO COLLECTED");
        }
        updateHUD();
      }
    }
  }
}

function reloadWeapon() {
  if (player.mag >= player.magSize || player.ammo <= 0) return;
  const needed = player.magSize - player.mag;
  const loaded = Math.min(needed, player.ammo);
  player.mag += loaded;
  player.ammo -= loaded;
  showToast("Reloaded");
}

function updateHUD() {
  document.getElementById("money").textContent=player.money.toLocaleString();
  document.getElementById("healthBar").style.width=player.health+"%";
  document.getElementById("armorBar").style.width=player.armor+"%";
  document.getElementById("wanted").textContent="★".repeat(wanted)+"☆".repeat(5-wanted);
  document.getElementById("ammo").textContent=`${player.mag} / ${player.ammo}`;

  const hours=Math.floor(gameTime/60)%24;
  const minutes=Math.floor(gameTime%60);
  document.getElementById("clock").textContent=`${String(hours).padStart(2,"0")}:${String(minutes).padStart(2,"0")}`;

  let district="CENTRAL ROCKHAMPTON";
  if(player.x>=MILITARY_BASE.x&&player.x<=MILITARY_BASE.x+MILITARY_BASE.w
    &&player.y>=MILITARY_BASE.y&&player.y<=MILITARY_BASE.y+MILITARY_BASE.h) district="MILITARY BASE";
  else if(player.x>=AIRPORT.x&&player.x<=AIRPORT.x+AIRPORT.w
    &&player.y>=AIRPORT.y&&player.y<=AIRPORT.y+AIRPORT.h) district="ROCKHAMPTON AIRPORT";
  else if(player.x>TOWN.w) district="CAPRICORN HIGHWAY";
  else if (player.x<550) district="WEST ROCKHAMPTON";
  else if (player.x>2050) district="KAWANA";
  else if (player.y>1400) district="THE RANGE";
  else if (player.y>1120) district="RIVERFRONT";
  document.getElementById("district").textContent=district;

  document.getElementById("weaponIcon").textContent=player.weapon==="Rifle"?"▰":"◉";
  if(player.x>TOWN.w) {
    document.getElementById("street").textContent=player.x> MILITARY_BASE.x?"Base Access Road":"Capricorn Highway";
  } else {
    const nearbyRoad=[...roads].sort((a,b)=>Math.abs(a.y-player.y)-Math.abs(b.y-player.y))[0];
    const nearbyVertical=[...roads].sort((a,b)=>Math.abs(a.x-player.x)-Math.abs(b.x-player.x))[0];
    document.getElementById("street").textContent =
      Math.abs(nearbyRoad.y-player.y)<Math.abs(nearbyVertical.x-player.x) ? nearbyRoad.name : nearbyVertical.name;
  }
}

let toastTimer=0;
function showToast(text) {
  const toast=document.getElementById("toast");
  toast.textContent=text;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toast.classList.remove("visible"),2200);
}

function project(x,y,z=0) {
  return {
    x: innerWidth/2 + ((x-camera.x)-(y-camera.y))*ISO_X,
    y: innerHeight*.49 + ((x-camera.x)+(y-camera.y))*ISO_Y - z*ISO_Z
  };
}

function polygon(points,fill,stroke=null,lineWidth=1) {
  if (!points.length) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length;i++) ctx.lineTo(points[i].x,points[i].y);
  ctx.closePath();
  ctx.fillStyle=fill;
  ctx.fill();
  if(stroke) {ctx.strokeStyle=stroke;ctx.lineWidth=lineWidth;ctx.stroke();}
}

function projectedRect(x,y,w,h,fill) {
  polygon([project(x,y),project(x+w,y),project(x+w,y+h),project(x,y+h)],fill);
}

function worldPoint(x,y,angle,forward,side) {
  return {
    x:x+Math.cos(angle)*forward-Math.sin(angle)*side,
    y:y+Math.sin(angle)*forward+Math.cos(angle)*side
  };
}

function draw() {
  if(worldRenderer) {
    ctx.clearRect(0,0,innerWidth,innerHeight);
    worldRenderer.render({player,cars,npcs,bullets,collectibles,weaponPickups});
    drawMinimap();
    if(mapOpen) drawWorldMap();
    return;
  }
  ctx.clearRect(0,0,innerWidth,innerHeight);
  const sky=ctx.createLinearGradient(0,0,0,innerHeight);
  sky.addColorStop(0,"#a9c7c1");
  sky.addColorStop(.52,"#d4d0ad");
  sky.addColorStop(1,"#718052");
  ctx.fillStyle=sky;
  ctx.fillRect(0,0,innerWidth,innerHeight);
  drawGround();
  drawRiver();
  drawRoads();
  drawLandmarks();
  drawTrees();
  drawCollectibles();
  drawCars();
  drawNPCs();
  drawBullets();
  drawPlayer();
  drawMinimap();
}

function drawGround() {
  polygon([
    project(0,0),project(WORLD.w,0),project(WORLD.w,WORLD.h),project(0,WORLD.h)
  ],"#718052");
  projectedRect(1900,1360,500,440,"#87955f");
  projectedRect(80,1480,380,230,"#9a8758");
  for(let x=0;x<WORLD.w;x+=240) {
    const a=project(x,0),b=project(x,WORLD.h);
    ctx.strokeStyle="rgba(55,72,42,.16)";
    ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  }
}

function drawRiver() {
  projectedRect(river.x,river.y,river.w,river.h,"#486d62");
  polygon([project(0,1155),project(WORLD.w,1155),project(WORLD.w,1163),project(0,1163)],"#91a27a");
  polygon([project(0,1392),project(WORLD.w,1392),project(WORLD.w,1400),project(0,1400)],"#91a27a");
  for(let y=1180;y<1390;y+=28) {
    ctx.beginPath();
    for(let x=0;x<=WORLD.w;x+=40) {
      const p=project(x,y+Math.sin(x*.02+y)*4);
      x===0?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y);
    }
    ctx.strokeStyle="rgba(210,225,210,.16)";
    ctx.lineWidth=2;ctx.stroke();
  }
  projectedRect(1080,1148,180,252,"#d0bf72");
  projectedRect(1090,1158,160,232,"#4c4b43");
  projectedRect(1120,1158,100,232,"#9b9a83");
  const label=project(1560,1245,3);
  ctx.fillStyle="#ead8a4";ctx.font="700 14px Arial";
  ctx.fillText("FITZROY RIVER",label.x,label.y);
}

function drawRoads() {
  for(const r of roads) {
    projectedRect(r.x,r.y,r.w,r.h,"#8d8e86");
    const inset=Math.min(5,r.h/8,r.w/8);
    projectedRect(r.x+inset,r.y+inset,r.w-inset*2,r.h-inset*2,"#b8b5a7");
    ctx.setLineDash([12,10]);
    ctx.strokeStyle="rgba(255,255,220,.7)";ctx.lineWidth=2;
    const a=r.w>r.h?project(r.x,r.y+r.h/2):project(r.x+r.w/2,r.y);
    const b=r.w>r.h?project(r.x+r.w,r.y+r.h/2):project(r.x+r.w/2,r.y+r.h);
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawBuildingWindow(start,end,t,z,width=9,height=11) {
  const wx=start.x+(end.x-start.x)*t;
  const wy=start.y+(end.y-start.y)*t;
  polygon([
    project(wx-width/2,wy,z),project(wx+width/2,wy,z),
    project(wx+width/2,wy,z+height),project(wx-width/2,wy,z+height)
  ],"#526264","#c3b991",1);
}

function drawBuilding(b) {
  const a={x:b.x,y:b.y},bb={x:b.x+b.w,y:b.y},c={x:b.x+b.w,y:b.y+b.h},d={x:b.x,y:b.y+b.h};
  const base=[project(a.x,a.y),project(bb.x,bb.y),project(c.x,c.y),project(d.x,d.y)];
  const roof=[project(a.x,a.y,b.z),project(bb.x,bb.y,b.z),project(c.x,c.y,b.z),project(d.x,d.y,b.z)];
  const shadow=base.map(p=>({x:p.x+9,y:p.y+12}));
  polygon(shadow,"rgba(25,33,26,.28)");
  polygon([base[0],base[1],roof[1],roof[0]],"#887c69");
  polygon([base[1],base[2],roof[2],roof[1]],"#756d5d");
  polygon(roof,b.color,"#615f54",2);

  const columns=Math.max(2,Math.floor(b.w/42));
  const rows=Math.max(1,Math.floor(b.z/30));
  for(let row=0;row<rows;row++) {
    const level=12+row*24;
    if(level+13>=b.z) break;
    for(let i=0;i<columns;i++) {
      drawBuildingWindow(a,bb,(i+1)/(columns+1),level);
      drawBuildingWindow(bb,c,(i+1)/(Math.max(2,Math.floor(b.h/42))+1),level,8,11);
    }
  }
  const center=project(b.x+b.w/2,b.y+b.h/2,b.z+4);
  ctx.fillStyle="#292d29";ctx.font="900 10px Arial";ctx.textAlign="center";
  ctx.fillText(b.name,center.x,center.y);
  ctx.textAlign="left";
}

function drawLandmarks() {
  projectedRect(1860,300,430,300,"#b8ad8e");
  projectedRect(1900,340,350,220,"#d6c8a3");
  const garden=project(2075,450,3);
  ctx.fillStyle="#60784b";ctx.beginPath();ctx.ellipse(garden.x,garden.y,55,26,0,0,Math.PI*2);ctx.fill();
  const title=project(2075,330,4);
  ctx.fillStyle="#344333";ctx.font="900 13px Arial";ctx.textAlign="center";
  ctx.fillText("ROCKHAMPTON BOTANIC GARDENS",title.x,title.y);
  ctx.textAlign="left";
  for(const b of buildings) drawBuilding(b);
  const park=project(145,1540,4);
  ctx.fillStyle="#f5d36e";ctx.font="900 12px Arial";
  ctx.fillText("ARCHER PARK",park.x,park.y);
}

function drawTrees() {
  for(const t of trees) {
    const foot=project(t.x,t.y);
    const top=project(t.x,t.y,28+t.r*.7);
    ctx.strokeStyle="#624d36";ctx.lineWidth=Math.max(3,t.r*.28);
    ctx.beginPath();ctx.moveTo(foot.x,foot.y);ctx.lineTo(top.x,top.y);ctx.stroke();
    ctx.fillStyle="rgba(20,38,28,.25)";
    ctx.beginPath();ctx.ellipse(foot.x+4,foot.y+4,t.r*.8,t.r*.42,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#315b38";
    ctx.beginPath();ctx.arc(top.x,top.y,t.r,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#63824a";
    ctx.beginPath();ctx.arc(top.x-t.r*.24,top.y-t.r*.25,t.r*.68,0,Math.PI*2);ctx.fill();
  }
}

function drawCollectibles() {
  for(const item of collectibles) {
    if(item.collected) continue;
    const bob=Math.sin(performance.now()*.004+item.x)*4;
    const p=project(item.x,item.y,14+bob);
    const foot=project(item.x,item.y);
    ctx.strokeStyle="rgba(255,209,102,.5)";ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(foot.x,foot.y);ctx.lineTo(p.x,p.y+5);ctx.stroke();
    polygon([{x:p.x,y:p.y-7},{x:p.x+6,y:p.y},{x:p.x,y:p.y+7},{x:p.x-6,y:p.y}],"#ffd166");
  }
}

function drawCar(car) {
  const body=[
    worldPoint(car.x,car.y,car.angle,22,-11),worldPoint(car.x,car.y,car.angle,22,11),
    worldPoint(car.x,car.y,car.angle,-22,11),worldPoint(car.x,car.y,car.angle,-22,-11)
  ];
  const base=body.map(p=>project(p.x,p.y));
  const top=body.map(p=>project(p.x,p.y,8));
  polygon(base,"rgba(0,0,0,.3)");
  polygon([base[0],base[1],top[1],top[0]],"#42433c");
  polygon([base[1],base[2],top[2],top[1]],"#303632");
  polygon(top,car.color,"#242b29",1);
  const roof=[
    worldPoint(car.x,car.y,car.angle,9,-7),worldPoint(car.x,car.y,car.angle,9,7),
    worldPoint(car.x,car.y,car.angle,-9,7),worldPoint(car.x,car.y,car.angle,-9,-7)
  ].map(p=>project(p.x,p.y,11));
  polygon(roof,"#304247","#d3d5c9",1);
  for(const forward of [-14,15]) for(const side of [-12,12]) {
    const wheel=worldPoint(car.x,car.y,car.angle,forward,side);
    const p=project(wheel.x,wheel.y,2);
    ctx.fillStyle="#1d2423";ctx.beginPath();ctx.ellipse(p.x,p.y,4,2,0,0,Math.PI*2);ctx.fill();
  }
}

function drawCars() {
  for(const car of cars) drawCar(car);
}

function drawNPCs() {
  for(const npc of npcs) {
    const foot=project(npc.x,npc.y);
    const head=project(npc.x,npc.y,18);
    ctx.strokeStyle="#343b32";ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(foot.x,foot.y);ctx.lineTo(head.x,head.y);ctx.stroke();
    ctx.fillStyle=npc.alert>0?"#ff5d55":npc.color;
    ctx.beginPath();ctx.arc(head.x,head.y,5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#d1aa87";
    ctx.beginPath();ctx.arc(head.x,head.y-6,3,0,Math.PI*2);ctx.fill();
  }
}

function drawBullets() {
  ctx.fillStyle="#ffe17c";
  for(const bullet of bullets) {
    const p=project(bullet.x,bullet.y,7);
    ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fill();
  }
}

function drawPlayer() {
  if(player.inCar) return;
  const foot=project(player.x,player.y);
  const torso=project(player.x,player.y,17);
  const head=project(player.x,player.y,23);
  ctx.fillStyle="rgba(0,0,0,.3)";
  ctx.beginPath();ctx.ellipse(foot.x+3,foot.y+3,10,5,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle="#34403b";ctx.lineWidth=7;
  ctx.beginPath();ctx.moveTo(foot.x,foot.y);ctx.lineTo(torso.x,torso.y);ctx.stroke();
  ctx.fillStyle="#f0ece2";ctx.beginPath();ctx.arc(torso.x,torso.y,6,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#cda98a";ctx.beginPath();ctx.arc(head.x,head.y,4,0,Math.PI*2);ctx.fill();
  const weapon=project(player.x+Math.cos(player.angle)*14,player.y+Math.sin(player.angle)*14,18);
  ctx.strokeStyle="#272c2a";ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(torso.x,torso.y);ctx.lineTo(weapon.x,weapon.y);ctx.stroke();
}

function drawMinimap() {
  const w=mapCanvas.width,h=mapCanvas.height;
  mctx.clearRect(0,0,w,h);
  mctx.fillStyle="#718052";mctx.fillRect(0,0,w,h);
  mctx.fillStyle="#486d62";mctx.fillRect(0,river.y/WORLD.h*h,w,river.h/WORLD.h*h);
  mctx.fillStyle="#aaa9a0";
  for(const r of roads) {
    mctx.fillRect(r.x/WORLD.w*w,r.y/WORLD.h*h,r.w/WORLD.w*w,r.h/WORLD.h*h);
  }
  mctx.fillStyle="#d6b66e";
  mctx.fillRect(highway.x/WORLD.w*w,highway.y/WORLD.h*h,highway.w/WORLD.w*w,highway.h/WORLD.h*h);
  mctx.fillRect(airportRoad.x/WORLD.w*w,airportRoad.y/WORLD.h*h,airportRoad.w/WORLD.w*w,airportRoad.h/WORLD.h*h);
  mctx.fillStyle="#887a62";
  mctx.fillRect(MILITARY_BASE.x/WORLD.w*w,MILITARY_BASE.y/WORLD.h*h,MILITARY_BASE.w/WORLD.w*w,MILITARY_BASE.h/WORLD.h*h);
  mctx.fillStyle="#d7d0bd";
  mctx.fillRect(AIRPORT.x/WORLD.w*w,AIRPORT.y/WORLD.h*h,AIRPORT.w/WORLD.w*w,AIRPORT.h/WORLD.h*h);
  mctx.fillStyle="#d6c5a5";
  for(const b of buildings) {
    mctx.fillRect(b.x/WORLD.w*w,b.y/WORLD.h*h,Math.max(1,b.w/WORLD.w*w),Math.max(1,b.h/WORLD.h*h));
  }
  for(const pickup of weaponPickups) {
    if(pickup.collected) continue;
    mctx.fillStyle="#ffd166";
    mctx.fillRect(pickup.x/WORLD.w*w-1,pickup.y/WORLD.h*h-1,3,3);
  }
  const px=player.x/WORLD.w*w,py=player.y/WORLD.h*h;
  mctx.fillStyle="#ffd166";
  mctx.beginPath();mctx.arc(px,py,4,0,Math.PI*2);mctx.fill();
  mctx.strokeStyle="#fff";mctx.lineWidth=2;mctx.beginPath();mctx.arc(px,py,6,0,Math.PI*2);mctx.stroke();
}

function drawWorldMap() {
  const map=worldMapCtx;
  const width=worldMapCanvas.width;
  const height=worldMapCanvas.height;
  const rotation=Math.PI/6;
  const cos=Math.cos(rotation),sin=Math.sin(rotation);
  const worldCorners=[[0,0],[WORLD.w,0],[WORLD.w,WORLD.h],[0,WORLD.h]].map(([x,y])=>({
    x:(x-WORLD.w/2)*cos-(y-WORLD.h/2)*sin,
    y:(x-WORLD.w/2)*sin+(y-WORLD.h/2)*cos
  }));
  const minX=Math.min(...worldCorners.map(point=>point.x));
  const maxX=Math.max(...worldCorners.map(point=>point.x));
  const minY=Math.min(...worldCorners.map(point=>point.y));
  const maxY=Math.max(...worldCorners.map(point=>point.y));
  const scale=Math.min((width-80)/(maxX-minX),(height-80)/(maxY-minY));
  const offsetX=(width-(maxX-minX)*scale)/2-minX*scale;
  const offsetY=(height-(maxY-minY)*scale)/2-minY*scale;
  const screenPoint=(x,y)=>({
    x:offsetX+((x-WORLD.w/2)*cos-(y-WORLD.h/2)*sin)*scale,
    y:offsetY+((x-WORLD.w/2)*sin+(y-WORLD.h/2)*cos)*scale
  });
  const rect=(x,y,w,h)=>{
    const points=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([a,b])=>screenPoint(a,b));
    map.beginPath();map.moveTo(points[0].x,points[0].y);
    for(let i=1;i<points.length;i++) map.lineTo(points[i].x,points[i].y);
    map.closePath();map.fill();
    map.strokeStyle="rgba(104,91,67,.35)";map.lineWidth=1;map.stroke();
  };

  map.clearRect(0,0,width,height);
  map.fillStyle="#d8d1b3";
  map.fillRect(0,0,width,height);
  map.fillStyle="#c6bc99";
  rect(0,0,WORLD.w,WORLD.h);

  map.fillStyle="#87b9bd";
  rect(river.x,river.y,river.w,river.h);
  map.strokeStyle="rgba(235,249,230,.65)";
  map.lineWidth=2;
  for(let y=river.y+22;y<river.y+river.h;y+=32) {
    const start=screenPoint(0,y),end=screenPoint(WORLD.w,y);
    map.beginPath();map.moveTo(start.x,start.y);map.lineTo(end.x,end.y);map.stroke();
  }

  map.fillStyle="#a5bb83";
  rect(1860,300,430,300);
  rect(80,1430,380,280);
  rect(180,620,230,160);
  map.fillStyle="#668054";
  for(let i=0;i<34;i++) {
    const x=1880+(i*83)%380,y=320+(i*137)%250;
    const point=screenPoint(x,y);
    map.beginPath();map.arc(point.x,point.y,3.2,0,Math.PI*2);map.fill();
  }

  for(const road of roads) {
    map.fillStyle="#e0a454";
    rect(road.x,road.y,road.w,road.h);
    map.fillStyle="#f2d9a8";
    const margin=6;
    rect(road.x+margin,road.y+margin,road.w-margin*2,road.h-margin*2);
  }

  map.fillStyle="#505452";
  rect(3000,highway.y+highway.h,58,562);
  map.fillStyle="#505452";
  rect(highway.x,highway.y,highway.w,highway.h);
  map.fillStyle="#d6b66e";
  rect(airportRoad.x,airportRoad.y,airportRoad.w,airportRoad.h);
  rect(2900,1580,80,480);
  rect(2900,2010,520,55);
  map.fillStyle="#77745f";
  rect(MILITARY_BASE.x,MILITARY_BASE.y,MILITARY_BASE.w,MILITARY_BASE.h);
  map.strokeStyle="#4c514a";map.lineWidth=3;
  const baseOutline=[
    [MILITARY_BASE.x,MILITARY_BASE.y],
    [MILITARY_BASE.x+MILITARY_BASE.w,MILITARY_BASE.y],
    [MILITARY_BASE.x+MILITARY_BASE.w,MILITARY_BASE.y+MILITARY_BASE.h],
    [MILITARY_BASE.x,MILITARY_BASE.y+MILITARY_BASE.h]
  ].map(([x,y])=>screenPoint(x,y));
  map.beginPath();map.moveTo(baseOutline[0].x,baseOutline[0].y);
  for(let i=1;i<baseOutline.length;i++) map.lineTo(baseOutline[i].x,baseOutline[i].y);
  map.closePath();map.stroke();
  map.fillStyle="#aaa594";
  rect(AIRPORT.x,AIRPORT.y,AIRPORT.w,AIRPORT.h);
  map.fillStyle="#454b4b";
  rect(AIRPORT.x+95,AIRPORT.y+365,AIRPORT.w-170,130);
  map.fillStyle="#e9e4d1";
  for(let x=AIRPORT.x+150;x<AIRPORT.x+AIRPORT.w-120;x+=100) rect(x,AIRPORT.y+426,48,3);

  map.fillStyle="#8e7c63";
  for(const b of buildings) {
    const points=[[b.x,b.y],[b.x+b.w,b.y],[b.x+b.w,b.y+b.h],[b.x,b.y+b.h]].map(([x,y])=>screenPoint(x,y));
    map.beginPath();map.moveTo(points[0].x,points[0].y);
    for(let i=1;i<points.length;i++) map.lineTo(points[i].x,points[i].y);
    map.closePath();map.fill();
    map.strokeStyle="#f0e2bd";
    map.lineWidth=1;
    map.stroke();
  }

  map.fillStyle="#38523e";
  map.font="bold 11px Arial";
  for(const [text,x,y] of [
    ["FITZROY RIVER",1330,1268],
    ["BOTANIC GARDENS",1900,330],
    ["QUEENS PARK",1830,690],
    ["SHOWGROUNDS",170,800],
    ["ARCHER PARK",135,1530]
  ]) {
    const point=screenPoint(x,y);
    map.fillText(text,point.x,point.y);
  }
  map.fillStyle="#594c3b";
  map.font="bold 9px Arial";
  for(const road of roads) {
    if(!["Quay Street","East Street","Berserker Street","Bolsover Street","George Street","Elphinstone Street"].includes(road.name)) continue;
    const label=road.name.toUpperCase();
    map.save();
    if(road.w>road.h) {
      const point=screenPoint(road.x+road.w*.55,road.y+road.h*.72);
      map.translate(point.x,point.y);
      map.rotate(rotation);
      map.fillText(label,0,0);
    } else {
      const point=screenPoint(road.x+road.w*.72,road.y+road.h*.52);
      map.translate(point.x,point.y);
      map.rotate(rotation-Math.PI/2);
      map.fillText(label,0,0);
    }
    map.restore();
  }
  map.fillStyle="#435849";
  map.font="900 20px Arial";
  const city=screenPoint(1020,900);
  map.fillText("ROCKHAMPTON",city.x,city.y);
  map.font="bold 15px Arial";
  for(const [text,x,y] of [
    ["WANDAL",280,500],
    ["KAWANA",2050,700],
    ["ALLENSTOWN",250,1660],
    ["NORTH ROCKHAMPTON",610,250],
    ["CAPRICORN HIGHWAY",2800,890],
    ["MILITARY BASE",MILITARY_BASE.x+75,MILITARY_BASE.y+550],
    ["ROCKHAMPTON AIRPORT",AIRPORT.x+430,AIRPORT.y+100]
  ]) {
    const point=screenPoint(x,y);
    map.fillText(text,point.x,point.y);
  }

  const playerPoint=screenPoint(player.x,player.y);
  map.save();
  map.translate(playerPoint.x,playerPoint.y);
  map.rotate(player.angle+rotation);
  map.fillStyle="#d84e3e";
  map.strokeStyle="#fff";
  map.lineWidth=3;
  map.beginPath();map.moveTo(0,-12);map.lineTo(8,9);map.lineTo(0,5);map.lineTo(-8,9);map.closePath();
  map.fill();map.stroke();
  map.restore();

  map.fillStyle="#38523e";
  map.font="900 16px Arial";
  map.fillText("N",width-41,50);
  map.strokeStyle="#38523e";map.lineWidth=3;
  map.beginPath();map.moveTo(width-57,89);map.lineTo(width-41,61);map.stroke();
  map.beginPath();map.moveTo(width-41,59);map.lineTo(width-51,65);map.lineTo(width-37,68);map.closePath();map.fill();
}

function setMapOpen(open) {
  mapOpen=open;
  const overlay=document.getElementById("mapOverlay");
  overlay.classList.toggle("open",open);
  overlay.setAttribute("aria-hidden",String(!open));
  if(open) drawWorldMap();
}

function loop(time) {
  const dt=Math.min((time-lastTime)/1000,.05)||0;
  lastTime=time;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("resize",resize);
window.addEventListener("keydown",e=>{
  if(e.code==="KeyM"&&!e.repeat) {
    e.preventDefault();
    setMapOpen(!mapOpen);
    return;
  }
  if(e.code==="Escape"&&mapOpen) {
    e.preventDefault();
    setMapOpen(false);
    return;
  }
  keys[e.code]=true;
  if(e.code==="KeyE") enterExit();
  if(e.code==="KeyQ") reloadWeapon();
  if(e.code==="Space"&&running) e.preventDefault();
});
window.addEventListener("keyup",e=>keys[e.code]=false);
canvas.addEventListener("mousemove",e=>{mouse.x=e.clientX;mouse.y=e.clientY;});
canvas.addEventListener("mousedown",()=>{mouse.down=true;shoot();});
window.addEventListener("mouseup",()=>mouse.down=false);

setInterval(()=>{
  if(running && mouse.down) shoot();
},100);

document.getElementById("startButton").addEventListener("click",()=>{
  document.getElementById("startScreen").classList.add("hidden");
  running=true;
  showToast("WELCOME TO ROCKY");
});
document.getElementById("closeMap").addEventListener("click",()=>setMapOpen(false));

document.getElementById("mobileAction").addEventListener("touchstart",e=>{e.preventDefault();enterExit();});
document.getElementById("mobileShoot").addEventListener("touchstart",e=>{e.preventDefault();mouse.down=true;shoot();});
document.getElementById("mobileShoot").addEventListener("touchend",()=>mouse.down=false);

const joystick=document.getElementById("joystick");
const stick=document.getElementById("stick");
function moveStick(e) {
  const touch=e.touches[0];
  const rect=joystick.getBoundingClientRect();
  let dx=touch.clientX-(rect.left+46),dy=touch.clientY-(rect.top+46);
  const len=Math.hypot(dx,dy)||1;
  if(len>35){dx=dx/len*35;dy=dy/len*35;}
  stick.style.left=(29+dx)+"px";stick.style.top=(29+dy)+"px";
  mobileVector.x=dx/35;mobileVector.y=dy/35;
}
joystick.addEventListener("touchstart",moveStick,{passive:false});
joystick.addEventListener("touchmove",e=>{e.preventDefault();moveStick(e);},{passive:false});
joystick.addEventListener("touchend",()=>{mobileVector.x=0;mobileVector.y=0;stick.style.left="29px";stick.style.top="29px";});

if(window.World3DRenderer) {
  const renderer=new World3DRenderer(document.getElementById("world3d"),{WORLD,TOWN,MILITARY_BASE,AIRPORT,roads,river,highway,airportRoad,buildings,trees,cars,weaponPickups});
  if(renderer.gl) worldRenderer=renderer;
}
resize();
requestAnimationFrame(loop);
