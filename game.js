const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const mapCanvas = document.getElementById("map");
const mctx = mapCanvas.getContext("2d");

const WORLD = { w: 2400, h: 1800 };
let dpr = 1;
let running = false;
let lastTime = 0;
let gameTime = 12 * 60;

const keys = {};
const mouse = { x: 0, y: 0, down: false };

const player = {
  x: 1180, y: 1040, r: 12, angle: 0,
  speed: 190, health: 100, armor: 35,
  inCar: null, money: 1250, ammo: 48, mag: 12,
  shootCooldown: 0, invincible: 0
};

const camera = { x: 0, y: 0 };

const roads = [
  { x: 0, y: 980, w: WORLD.w, h: 72, name: "Quay Street" },
  { x: 0, y: 760, w: WORLD.w, h: 58, name: "East Street" },
  { x: 0, y: 1280, w: WORLD.w, h: 62, name: "Berserker Street" },
  { x: 500, y: 0, w: 64, h: WORLD.h, name: "William Street" },
  { x: 820, y: 0, w: 68, h: WORLD.h, name: "Denham Street" },
  { x: 1120, y: 0, w: 72, h: WORLD.h, name: "Bolsover Street" },
  { x: 1460, y: 0, w: 66, h: WORLD.h, name: "William Street" },
  { x: 1780, y: 0, w: 64, h: WORLD.h, name: "George Street" },
  { x: 2100, y: 0, w: 68, h: WORLD.h, name: "Elphinstone Street" },
];

const river = { x: 0, y: 1160, w: 2400, h: 240 };
const buildings = [
  { x: 580, y: 820, w: 190, h: 105, name: "Post Office", color:"#d6c5a5" },
  { x: 910, y: 650, w: 150, h: 80, name: "Rockhampton Club", color:"#ad9a77" },
  { x: 1205, y: 650, w: 180, h: 85, name: "Customs House", color:"#c5b786" },
  { x: 1535, y: 820, w: 175, h: 130, name: "Arena", color:"#999989" },
  { x: 1840, y: 650, w: 190, h: 100, name: "Botanic Gallery", color:"#b6b095" },
  { x: 580, y: 1060, w: 200, h: 85, name: "Riverside Hotel", color:"#a88d68" },
  { x: 900, y: 1060, w: 150, h: 88, name: "Quay Wharf", color:"#867864" },
  { x: 1195, y: 1060, w: 235, h: 82, name: "CBD Centre", color:"#aeb0a3" },
  { x: 1510, y: 1060, w: 210, h: 82, name: "City Markets", color:"#c59c73" },
  { x: 2150, y: 820, w: 170, h: 115, name: "East Garage", color:"#9a9a8a" },
  { x: 2160, y: 1340, w: 150, h: 110, name: "Rail Depot", color:"#826d54" },
  { x: 120, y: 1360, w: 260, h: 170, name: "Archer Park", color:"#a7a184" },
];

const trees = [];
for (let i = 0; i < 150; i++) {
  const x = (i * 193 + 70) % WORLD.w;
  const y = (i * 317 + 90) % WORLD.h;
  if (!roadAt(x, y) && !(x > 0 && x < 650 && y > 1430)) {
    trees.push({ x, y, r: 12 + (i * 7) % 10 });
  }
}

const cars = [
  { x: 1060, y: 998, r: 18, angle: 0, color:"#c83a37", speed:0, ai:false, stolen:false, name:"Hatch" },
  { x: 1490, y: 1310, r: 19, angle: Math.PI/2, color:"#e5c24c", speed:0, ai:false, stolen:false, name:"Comet" },
  { x: 860, y: 780, r: 18, angle: Math.PI, color:"#4e74a8", speed:0, ai:false, stolen:false, name:"Sedan" },
  { x: 2120, y: 1016, r: 19, angle: 0, color:"#e4e3dc", speed:0, ai:false, stolen:false, name:"UTE" },
  { x: 530, y: 1310, r: 19, angle: Math.PI/2, color:"#3b8f67", speed:0, ai:true, stolen:false, name:"Cruiser" },
  { x: 2130, y: 790, r: 19, angle: -Math.PI/2, color:"#c56834", speed:0, ai:true, stolen:false, name:"Utility" },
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
let missionStage = 0;
let missionTarget = { x: 2150, y: 1460 };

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
  if (!running) return;
  gameTime = (gameTime + dt * 8) % (24 * 60);
  player.shootCooldown -= dt;
  player.invincible -= dt;

  if (player.inCar) {
    const car = player.inCar;
    const forward = (keys.KeyW || mobileVector.y < -0.25) ? 1 : 0;
    const backward = (keys.KeyS || mobileVector.y > 0.25) ? 1 : 0;
    const left = (keys.KeyA || mobileVector.x < -0.25) ? 1 : 0;
    const right = (keys.KeyD || mobileVector.x > 0.25) ? 1 : 0;
    car.speed += (forward ? 260 : backward ? -150 : 0) * dt;
    car.speed *= Math.pow(0.985, dt * 60);
    car.speed = Math.max(-120, Math.min(300, car.speed));
    if (Math.abs(car.speed) > 8) car.angle += (right-left) * 1.8 * dt * Math.sign(car.speed);
    car.x += Math.cos(car.angle) * car.speed * dt;
    car.y += Math.sin(car.angle) * car.speed * dt;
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

  if (missionStage === 0) {
    missionStage = 1;
  }
  if (missionStage === 1 && player.inCar) {
    missionStage = 2;
    missionTarget = { x: 2150, y: 1460 };
    document.getElementById("missionTitle").textContent = "Park It";
    document.getElementById("missionText").textContent = "Take the vehicle to the East Garage.";
  }
  if (missionStage === 2 && player.inCar) {
    if (Math.hypot(player.inCar.x-missionTarget.x,player.inCar.y-missionTarget.y)<130) {
      missionStage = 3;
      player.money += 1500;
      player.inCar = null;
      showToast("MISSION COMPLETE  •  + $1,500");
      document.querySelector(".mission").classList.add("hidden");
    }
  }

  if (wanted > 0) {
    wantedDecay += dt;
    if (wantedDecay > 12) { wanted = Math.max(0,wanted-1); wantedDecay=0; }
  }

  camera.x += (player.x - innerWidth/2 - camera.x) * Math.min(1,dt*6);
  camera.y += (player.y - innerHeight/2 - camera.y) * Math.min(1,dt*6);
  camera.x = Math.max(0,Math.min(WORLD.w-innerWidth,camera.x));
  camera.y = Math.max(0,Math.min(WORLD.h-innerHeight,camera.y));

  updateHUD();
  updatePrompt();
}

function updatePrompt() {
  const prompt = document.getElementById("prompt");
  let text = "";
  if (!player.inCar) {
    const near = cars.find(c => Math.hypot(c.x-player.x,c.y-player.y)<55);
    if (near) text = `Press E to enter ${near.name}`;
  } else {
    text = "Press E to exit vehicle";
  }
  prompt.textContent=text;
  prompt.classList.toggle("visible",!!text);
}

function shoot() {
  if (!running || player.shootCooldown > 0) return;
  if (player.mag <= 0) {
    if (player.ammo > 0) { player.mag=12; player.ammo-=12; showToast("Reloaded"); }
    else { showToast("Out of ammo"); }
    player.shootCooldown=.5;
    return;
  }
  player.mag--;
  player.shootCooldown=.16;

  const sx = player.x, sy = player.y;
  let angle;
  if (player.inCar) {
    angle = player.inCar.angle;
  } else {
    angle = mouse.down ? Math.atan2(mouse.y-innerHeight/2,mouse.x-innerWidth/2) : player.angle;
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
    const side = car.angle + Math.PI/2;
    player.x = car.x + Math.cos(side)*38;
    player.y = car.y + Math.sin(side)*38;
    player.inCar = null;
  } else {
    const near = cars.find(c => Math.hypot(c.x-player.x,c.y-player.y)<55);
    if (near) {
      player.inCar=near;
      near.stolen=true;
      near.ai=false;
      if (!near.warned) { wanted=Math.min(5,wanted+2); near.warned=true; }
    }
  }

  function reloadWeapon() {
    if (player.mag >= 12 || player.ammo <= 0) return;
    const needed = 12 - player.mag;
    const loaded = Math.min(needed, player.ammo);
    player.mag += loaded;
    player.ammo -= loaded;
    showToast("Reloaded");
  }
}

function restartMission() {
  missionStage=0;
  missionTarget={x:2150,y:1460};
  document.querySelector(".mission").classList.remove("hidden");
  document.getElementById("missionTitle").textContent="Riverfront Run";
  document.getElementById("missionText").textContent="Steal a vehicle and reach the marked garage.";
  showToast("JOB RESTARTED");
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
  if (player.x<550) district="WEST ROCKHAMPTON";
  else if (player.x>2050) district="KAWANA";
  else if (player.y>1400) district="THE RANGE";
  else if (player.y>1120) district="RIVERFRONT";
  document.getElementById("district").textContent=district;

  const nearbyRoad=[...roads].sort((a,b)=>Math.abs(a.y-player.y)-Math.abs(b.y-player.y))[0];
  const nearbyVertical=[...roads].sort((a,b)=>Math.abs(a.x-player.x)-Math.abs(b.x-player.x))[0];
  document.getElementById("street").textContent =
    Math.abs(nearbyRoad.y-player.y)<Math.abs(nearbyVertical.x-player.x) ? nearbyRoad.name : nearbyVertical.name;
}

let toastTimer=0;
function showToast(text) {
  const toast=document.getElementById("toast");
  toast.textContent=text;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toast.classList.remove("visible"),2200);
}

function draw() {
  ctx.clearRect(0,0,innerWidth,innerHeight);
  ctx.save();
  ctx.translate(-camera.x,-camera.y);

  drawGround();
  drawRiver();
  drawRoads();
  drawLandmarks();
  drawCollectibles();
  drawCars();
  drawNPCs();
  drawBullets();
  drawPlayer();
  if (missionStage===1 || missionStage===2) drawMissionMarker();

  ctx.restore();
  drawMinimap();
}

function drawGround() {
  ctx.fillStyle="#718052";
  ctx.fillRect(0,0,WORLD.w,WORLD.h);

  ctx.fillStyle="#87955f";
  ctx.fillRect(1900,1360,500,440);
  ctx.fillStyle="#9a8758";
  ctx.fillRect(80,1480,380,230);

  ctx.strokeStyle="rgba(55,72,42,.18)";
  ctx.lineWidth=2;
  for(let x=0;x<WORLD.w;x+=80) {
    ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,WORLD.h);ctx.stroke();
  }

  for (const t of trees) {
    ctx.fillStyle="rgba(35,65,35,.35)";
    ctx.beginPath();ctx.arc(t.x+5,t.y+7,t.r*.8,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#3f683d";
    ctx.beginPath();ctx.arc(t.x,t.y,t.r,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#5d8249";
    ctx.beginPath();ctx.arc(t.x-t.r*.25,t.y-t.r*.2,t.r*.65,0,Math.PI*2);ctx.fill();
  }
}

function drawRiver() {
  ctx.fillStyle="#486d62";
  ctx.fillRect(river.x,river.y,river.w,river.h);
  ctx.fillStyle="#6e8f78";
  ctx.fillRect(0,1155,2400,8);
  ctx.fillRect(0,1392,2400,8);

  ctx.fillStyle="rgba(210,225,210,.12)";
  ctx.lineWidth=3;
  for(let y=1180;y<1390;y+=24) {
    ctx.beginPath();
    for(let x=0;x<2400;x+=20) {
      const yy=y+Math.sin(x*.02+y)*4;
      x===0?ctx.moveTo(x,yy):ctx.lineTo(x,yy);
    }
    ctx.stroke();
  }
  ctx.fillStyle="#d0bf72";
  ctx.fillRect(1080,1148,180,252);
  ctx.fillStyle="#4c4b43";
  ctx.fillRect(1090,1158,160,232);
  ctx.fillStyle="#9b9a83";
  ctx.fillRect(1120,1158,100,232);

  ctx.fillStyle="#ead8a4";
  ctx.font="700 16px Arial";
  ctx.fillText("FITZROY RIVER",1560,1245);
}

function drawRoads() {
  for (const r of roads) {
    ctx.fillStyle="#9a9a91";
    ctx.fillRect(r.x,r.y,r.w,r.h);
    ctx.fillStyle="#b8b5a7";
    ctx.fillRect(r.x,r.y+4,r.w,r.h-8);
    ctx.strokeStyle="rgba(255,255,220,.55)";
    ctx.lineWidth=3;
    ctx.setLineDash([18,16]);
    if (r.w>r.h) {ctx.beginPath();ctx.moveTo(r.x,r.y+r.h/2);ctx.lineTo(r.x+r.w,r.y+r.h/2);ctx.stroke();}
    else {ctx.beginPath();ctx.moveTo(r.x+r.w/2,r.y);ctx.lineTo(r.x+r.w/2,r.y+r.h);ctx.stroke();}
    ctx.setLineDash([]);
  }
}

function drawLandmarks() {
  ctx.fillStyle="#b8ad8e";
  ctx.fillRect(1860,300,430,300);
  ctx.fillStyle="#d6c8a3";
  ctx.fillRect(1900,340,350,220);
  ctx.fillStyle="#6b7754";
  ctx.beginPath();ctx.arc(2075,450,85,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#d8e3b3";
  ctx.font="900 18px Arial";
  ctx.fillText("ROCKHAMPTON",1975,330);
  ctx.fillText("BOTANIC GARDENS",1945,575);

  ctx.fillStyle="#695d4d";
  ctx.beginPath();ctx.moveTo(190,1480);ctx.lineTo(430,1480);ctx.lineTo(490,1710);ctx.lineTo(130,1710);ctx.closePath();ctx.fill();
  ctx.fillStyle="#847b65";
  ctx.beginPath();ctx.moveTo(230,1430);ctx.lineTo(390,1430);ctx.lineTo(430,1480);ctx.lineTo(190,1480);ctx.closePath();ctx.fill();

  for (const b of buildings) {
    ctx.fillStyle="rgba(0,0,0,.25)";
    ctx.fillRect(b.x+12,b.y+12,b.w,b.h);
    ctx.fillStyle=b.color;
    ctx.fillRect(b.x,b.y,b.w,b.h);
    ctx.fillStyle="rgba(255,255,255,.18)";
    ctx.fillRect(b.x,b.y,b.w,10);
    ctx.fillStyle="#55584f";
    for(let x=b.x+14;x<b.x+b.w-10;x+=34) ctx.fillRect(x,b.y+24,18,18);
    ctx.fillStyle="#302f29";
    ctx.font="900 12px Arial";
    ctx.textAlign="center";
    ctx.fillText(b.name,b.x+b.w/2,b.y+b.h/2+38);
    ctx.textAlign="left";
  }

  ctx.fillStyle="#f5d36e";
  ctx.font="900 13px Arial";
  ctx.fillText("ARCHER PARK",145,1540);
  ctx.fillText("RAILWAY",145,1560);
}

function drawCollectibles() {
  for(const c of collectibles) {
    if(c.collected) continue;
    ctx.fillStyle="#ffd166";
    ctx.beginPath();
    ctx.moveTo(c.x,c.y-9);ctx.lineTo(c.x+7,c.y);ctx.lineTo(c.x,c.y+9);ctx.lineTo(c.x-7,c.y);ctx.closePath();
    ctx.fill();
  }
}

function drawCars() {
  for(const car of cars) {
    ctx.save();
    ctx.translate(car.x,car.y);
    ctx.rotate(car.angle);
    ctx.fillStyle="rgba(0,0,0,.28)";
    ctx.fillRect(-20,-11,42,26);
    ctx.fillStyle=car.color;
    ctx.fillRect(-22,-13,44,26);
    ctx.fillStyle="#1d2b31";
    ctx.fillRect(-10,-10,17,20);
    ctx.fillStyle="#dfe8df";
    ctx.fillRect(-18,-10,5,20);
    ctx.fillStyle="#f1df89";
    ctx.fillRect(19,-9,3,6);ctx.fillRect(19,3,3,6);
    ctx.restore();
  }
}

function drawNPCs() {
  for(const npc of npcs) {
    ctx.fillStyle="rgba(0,0,0,.24)";
    ctx.beginPath();ctx.arc(npc.x+3,npc.y+4,npc.r,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=npc.alert>0?"#ff5d55":npc.color;
    ctx.beginPath();ctx.arc(npc.x,npc.y,npc.r,0,Math.PI*2);ctx.fill();
  }
}

function drawBullets() {
  ctx.fillStyle="#ffe17c";
  for(const b of bullets) {
    ctx.beginPath();ctx.arc(b.x,b.y,3,0,Math.PI*2);ctx.fill();
  }
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x,player.y);
  ctx.rotate(player.angle);
  ctx.fillStyle="rgba(0,0,0,.32)";
  ctx.beginPath();ctx.ellipse(3,5,14,10,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=player.inCar?"#70aeb3":"#f0ece2";
  ctx.beginPath();ctx.arc(0,0,player.r,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#cda98a";
  ctx.beginPath();ctx.arc(4,-1,7,0,Math.PI*2);ctx.fill();
  ctx.restore();
}

function drawMissionMarker() {
  const pulse=(Math.sin(performance.now()*0.006)+1)*6;
  ctx.strokeStyle="#ffd166";
  ctx.lineWidth=5;
  ctx.beginPath();ctx.arc(missionTarget.x,missionTarget.y,32+pulse,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle="rgba(255,209,102,.18)";
  ctx.beginPath();ctx.arc(missionTarget.x,missionTarget.y,32+pulse,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#ffd166";
  ctx.beginPath();ctx.moveTo(missionTarget.x,missionTarget.y-55);ctx.lineTo(missionTarget.x-12,missionTarget.y-77);ctx.lineTo(missionTarget.x+12,missionTarget.y-77);ctx.closePath();ctx.fill();
}

function drawMinimap() {
  const w=mapCanvas.width,h=mapCanvas.height;
  mctx.clearRect(0,0,w,h);
  mctx.fillStyle="#718052";mctx.fillRect(0,0,w,h);
  mctx.fillStyle="#486d62";mctx.fillRect(0,h*.64,w,h*.12);
  mctx.fillStyle="#aaa9a0";
  for(const r of roads) {
    mctx.fillRect(r.x/WORLD.w*w,r.y/WORLD.h*h,r.w/WORLD.w*w,r.h/WORLD.h*h);
  }
  const px=player.x/WORLD.w*w,py=player.y/WORLD.h*h;
  mctx.fillStyle="#ffd166";
  mctx.beginPath();mctx.arc(px,py,4,0,Math.PI*2);mctx.fill();
  mctx.strokeStyle="#fff";mctx.lineWidth=2;mctx.beginPath();mctx.arc(px,py,6,0,Math.PI*2);mctx.stroke();
  if(missionStage===1||missionStage===2) {
    mctx.fillStyle="#ffd166";
    mctx.beginPath();mctx.arc(missionTarget.x/WORLD.w*w,missionTarget.y/WORLD.h*h,5,0,Math.PI*2);mctx.fill();
  }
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
  keys[e.code]=true;
  if(e.code==="KeyE") enterExit();
  if(e.code==="KeyR") restartMission();
  if(e.code==="KeyQ") reloadWeapon();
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

resize();
requestAnimationFrame(loop);
