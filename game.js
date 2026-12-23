import * as THREE from "three";

const $ = id => document.getElementById(id);
const menu = $("menu"), game = $("game"), menuMessage = $("menuMessage");
let selectedMode = "ai", scene, camera, renderer, clock, player, weapon, raycaster;
let keys = {}, bots = [], remotePlayers = new Map(), bullets = [], obstacles = [];
let socket = null, online = false, roomCode = "", selfId = "", playerName = "Phantom";
let health = 100, ammo = 30, reserve = 120, reloading = false, alive = true;
let yaw = 0, pitch = 0, cameraMode = "third", crouching = false, velocityY = 0;
let lastShot = 0, lastNetUpdate = 0, difficulty = "normal", mapType = "city";
const settings = {
  easy:{count:3,speed:1.7,accuracy:.28,damage:5,rate:1250},
  normal:{count:4,speed:2.15,accuracy:.48,damage:8,rate:950},
  hard:{count:5,speed:2.55,accuracy:.68,damage:12,rate:720},
  extreme:{count:6,speed:2.9,accuracy:.82,damage:16,rate:550}
};

$("aiMode").onclick = () => selectMode("ai");
$("onlineMode").onclick = () => selectMode("online");
function selectMode(mode){
  selectedMode=mode;
  $("aiMode").classList.toggle("selected",mode==="ai");
  $("onlineMode").classList.toggle("selected",mode==="online");
  $("aiOptions").classList.toggle("hidden",mode!=="ai");
  $("onlineOptions").classList.toggle("hidden",mode!=="online");
  menuMessage.textContent="";
}
$("startAI").onclick=()=>{difficulty=$("difficulty").value;mapType=$("mapSelect").value;startGame(false);};
$("createRoom").onclick=()=>connectOnline("create");
$("joinRoom").onclick=()=>connectOnline("join");
$("exitGame").onclick=()=>location.reload();
$("viewToggle").onclick=toggleCamera;
$("respawnBtn").onclick=()=>{health=100;alive=true;$("respawn").classList.add("hidden");updateHealth();if(online)socket.emit("game:respawn");else{player.position.set(0,1,7);}};
$("reloadBtn").onclick=reload;
$("fireBtn").addEventListener("pointerdown",e=>{e.preventDefault();fire();});
$("jumpBtn").onclick=()=>{if(Math.abs(player.position.y-1)<.05)velocityY=6.2;};
$("crouchBtn").onclick=()=>{crouching=!crouching;};
document.addEventListener("keydown",e=>{keys[e.code]=true;if(e.code==="KeyR")reload();if(e.code==="KeyV")toggleCamera();if(e.code==="Space")e.preventDefault();});
document.addEventListener("keyup",e=>keys[e.code]=false);
document.addEventListener("mousemove",e=>{if(game.classList.contains("hidden")||document.pointerLockElement!==renderer?.domElement)return;yaw-=e.movementX*.0022;pitch=Math.max(-.8,Math.min(.8,pitch-e.movementY*.0018));});
document.addEventListener("mousedown",e=>{if(e.button===0&&!game.classList.contains("hidden")){if(document.pointerLockElement!==renderer?.domElement)renderer?.domElement.requestPointerLock?.();else fire();}});
document.addEventListener("contextmenu",e=>{if(!game.classList.contains("hidden"))e.preventDefault();});

async function connectOnline(action){
  playerName=$("playerName").value.trim()||"Phantom";
  if(!window.io){menuMessage.textContent="Online connection library did not load. Check your internet and refresh.";return;}
  menuMessage.textContent="Connecting to battle server...";
  const serverUrl=$("serverUrl").value.trim();
  if(!serverUrl){menuMessage.textContent="Enter the multiplayer server URL first. AI Training works without it.";return;}
  socket=io(serverUrl,{transports:["websocket","polling"]});
  socket.on("connect",()=>{
    const payload={name:playerName};
    socket.emit(action==="create"?"room:create":"room:join",action==="join"?{...payload,code:$("roomCode").value}:payload,result=>{
      if(!result?.ok){menuMessage.textContent=result?.error||"Could not join room.";socket.disconnect();return;}
      roomCode=result.code;selfId=result.selfId;online=true;startGame(true,result.players);
    });
  });
  socket.on("connect_error",()=>menuMessage.textContent="Could not reach the game server. Make sure the deployed server is running.");
  socket.on("room:players",list=>syncPlayers(list));
  socket.on("player:moved",p=>{const obj=remotePlayers.get(p.id);if(obj){obj.position.set(p.x,1,p.z);obj.rotation.y=p.rot;}});
  socket.on("player:health",d=>{if(d.id===selfId){health=d.hp;updateHealth();if(health<=0)die();}else{const obj=remotePlayers.get(d.id);if(obj)obj.userData.hp=d.hp;}});
  socket.on("game:notice",msg=>notice(msg));
}
function startGame(isOnline,initialPlayers=[]){
  playerName=$("playerName").value.trim()||"Phantom";online=isOnline;
  menu.classList.add("hidden");game.classList.remove("hidden");
  $("modeLabel").textContent=online?"ONLINE DUEL":"AI TRAINING";
  $("roomLabel").textContent=online?`ROOM ${roomCode}`:"SOLO DEPLOYMENT";
  $("mobileControls").style.display=""; $("respawn").classList.add("hidden");
  initScene(); if(online)syncPlayers(initialPlayers);else spawnBots();
  clock=new THREE.Clock();renderer.setAnimationLoop(animate);
}
function initScene(){
  const host=$("gameCanvas");scene=new THREE.Scene();scene.background=new THREE.Color(0x8296a2);scene.fog=new THREE.Fog(0x8296a2,28,75);
  camera=new THREE.PerspectiveCamera(75,innerWidth/innerHeight,.1,150);
  renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;host.innerHTML="";host.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xdcecff,0x39433a,2));
  const sun=new THREE.DirectionalLight(0xffe2b6,2.2);sun.position.set(-12,22,8);sun.castShadow=true;scene.add(sun);
  buildMap();player=new THREE.Group();player.position.set(0,1,8);scene.add(player);
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.38,.9,4,8),new THREE.MeshStandardMaterial({color:0x263b39,roughness:.85}));body.position.y=-.1;body.castShadow=true;player.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.22,12,10),new THREE.MeshStandardMaterial({color:0x9b795d}));head.position.y=.65;player.add(head);
  weapon=new THREE.Group();const gun=new THREE.Mesh(new THREE.BoxGeometry(.12,.13,.75),new THREE.MeshStandardMaterial({color:0x20282c,metalness:.65,roughness:.4}));gun.position.set(.3,-.18,-.5);weapon.add(gun);
  const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.42,8),new THREE.MeshStandardMaterial({color:0x101416,metalness:.7}));barrel.rotation.x=Math.PI/2;barrel.position.set(.3,-.16,-.99);weapon.add(barrel);camera.add(weapon);scene.add(camera);
  raycaster=new THREE.Raycaster();window.addEventListener("resize",onResize);
}
function buildMap(){
  const floorMat=new THREE.MeshStandardMaterial({color:mapType==="desert"?0x9a875f:mapType==="base"?0x53645d:0x596267,roughness:1});
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(100,100),floorMat);floor.rotation.x=-Math.PI/2;floor.position.y=-.03;floor.receiveShadow=true;scene.add(floor);
  const grid=new THREE.GridHelper(100,50,0x718078,0x718078);grid.position.y=0;grid.material.transparent=true;grid.material.opacity=.12;scene.add(grid);
  const colors=mapType==="desert"?[0x8e7854,0x76694f]:mapType==="base"?[0x46544e,0x68736c]:[0x515d63,0x39474e];
  const rand=(a,b)=>a+Math.random()*(b-a);
  for(let i=0;i<30;i++){
    const x=rand(-22,22),z=rand(-22,22);if(Math.abs(x)<5&&Math.abs(z)<5)continue;
    const w=rand(2,5),h=rand(1.5,7),d=rand(2,5);
    const mat=new THREE.MeshStandardMaterial({color:colors[i%2],roughness:.95});
    const box=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);box.position.set(x,h/2,z);box.castShadow=true;box.receiveShadow=true;scene.add(box);obstacles.push({x,z,w,d});
    if(mapType==="city"&&i%3===0){const win=new THREE.Mesh(new THREE.BoxGeometry(w*.7,.12,.03),new THREE.MeshStandardMaterial({color:0x9bb2b3,emissive:0x253d40}));win.position.set(x,h*.65,z-d/2-.02);scene.add(win);}
  }
  for(let i=0;i<18;i++){const x=rand(-23,23),z=rand(-23,23);const crate=new THREE.Mesh(new THREE.BoxGeometry(1.4,1.2,1.4),new THREE.MeshStandardMaterial({color:0x665b42}));crate.position.set(x,.6,z);crate.castShadow=true;scene.add(crate);obstacles.push({x,z,w:1.4,d:1.4});}
}
function makeSoldier(color=0x8c3932){
  const g=new THREE.Group();const mat=new THREE.MeshStandardMaterial({color,roughness:.9});
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.35,.8,4,8),mat);torso.position.y=0;g.add(torso);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.2,12,10),new THREE.MeshStandardMaterial({color:0x98765b}));head.position.y=.58;g.add(head);
  const helmet=new THREE.Mesh(new THREE.SphereGeometry(.23,12,8,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:0x26332c}));helmet.position.y=.68;g.add(helmet);
  return g;
}
function spawnBots(){const cfg=settings[difficulty];for(let i=0;i<cfg.count;i++){const bot=makeSoldier();bot.position.set((Math.random()-.5)*30,1,(Math.random()-.5)*30-5);bot.userData={hp:100,fireAt:0,strafe:Math.random()>.5?1:-1};scene.add(bot);bots.push(bot);}}
function syncPlayers(list){
  if(!scene)return;
  const ids=new Set(list.map(p=>p.id));
  for(const [id,obj] of remotePlayers){if(!ids.has(id)){scene.remove(obj);remotePlayers.delete(id);}}
  list.forEach(p=>{if(p.id===selfId){player.position.set(p.x,1,p.z);return;}let obj=remotePlayers.get(p.id);if(!obj){obj=makeSoldier(0x385e9b);scene.add(obj);remotePlayers.set(p.id,obj);}obj.position.set(p.x,1,p.z);obj.rotation.y=p.rot;obj.userData.hp=p.hp;});
  if(list.length===1)notice("Waiting for your friend to join...");
}
function animate(){
  if(!player)return;const dt=Math.min(clock.getDelta(),.04);
  updateMovement(dt);updateBots(dt);updateCamera();updateBullets(dt);
  if(online&&socket?.connected&&performance.now()-lastNetUpdate>50){lastNetUpdate=performance.now();socket.emit("player:update",{x:player.position.x,z:player.position.z,rot:yaw});}
  renderer.render(scene,camera);
}
function updateMovement(dt){
  if(!alive)return;
  const forward=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0);
  const side=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
  let mx=side,mz=-forward;
  if(window.joyX!==undefined){mx+=window.joyX;mz-=window.joyY;}
  const len=Math.hypot(mx,mz);if(len>1){mx/=len;mz/=len;}
  const speed=(crouching?2.1:5.3)*dt;
  const dx=(mx*Math.cos(yaw)+mz*Math.sin(yaw))*speed;
  const dz=(-mx*Math.sin(yaw)+mz*Math.cos(yaw))*speed;
  const nx=THREE.MathUtils.clamp(player.position.x+dx,-24,24),nz=THREE.MathUtils.clamp(player.position.z+dz,-24,24);
  if(!blocked(nx,player.position.z))player.position.x=nx;if(!blocked(player.position.x,nz))player.position.z=nz;
  if(keys.Space&&Math.abs(player.position.y-1)<.05)velocityY=6.2;
  velocityY-=17*dt;player.position.y=Math.max(1,player.position.y+velocityY*dt);if(player.position.y===1)velocityY=0;
  player.rotation.y=yaw;
}
function blocked(x,z){return obstacles.some(o=>Math.abs(x-o.x)<o.w/2+.55&&Math.abs(z-o.z)<o.d/2+.55);}
function updateCamera(){
  const target=new THREE.Vector3(player.position.x,player.position.y+(crouching?1.15:1.55),player.position.z);
  const dir=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
  if(cameraMode==="first"){camera.position.copy(target);camera.rotation.order="YXZ";camera.rotation.set(pitch,yaw,0);weapon.visible=true;}
  else{const desired=target.clone().addScaledVector(dir,-5).add(new THREE.Vector3(0,1.4,0));camera.position.lerp(desired,.2);camera.lookAt(target.clone().addScaledVector(dir,8));weapon.visible=false;}
}
function toggleCamera(){cameraMode=cameraMode==="first"?"third":"first";notice(cameraMode==="first"?"FIRST-PERSON VIEW":"THIRD-PERSON VIEW");}
function fire(){
  if(!player||!alive||reloading||ammo<=0||performance.now()-lastShot<160)return;
  lastShot=performance.now();ammo--;updateAmmo();
  const dir=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
  const origin=camera.position.clone();raycaster.set(origin,dir);raycaster.far=65;
  const targets=[...bots,...remotePlayers.values()];
  const hits=raycaster.intersectObjects(targets,true);
  if(hits.length){let obj=hits[0].object;while(obj.parent&&!targets.includes(obj))obj=obj.parent;const target=targets.find(t=>t===obj||t===obj.parent||obj.parent===t);if(target){if(bots.includes(target)){target.userData.hp-=34;if(target.userData.hp<=0){scene.remove(target);bots=bots.filter(b=>b!==target);notice("TARGET ELIMINATED");if(bots.length===0&&!online)notice("AREA CLEARED — VICTORY");}}else if(online){socket.emit("player:hit",{targetId:[...remotePlayers.entries()].find(([,v])=>v===target)?.[0],damage:20});}}}
  const tracer=new THREE.Mesh(new THREE.SphereGeometry(.045,6,6),new THREE.MeshBasicMaterial({color:0xffdf88}));tracer.position.copy(origin).addScaledVector(dir,1.2);scene.add(tracer);bullets.push({mesh:tracer,life:.09});
}
function updateBullets(dt){bullets=bullets.filter(b=>{b.life-=dt;if(b.life<=0){scene.remove(b.mesh);return false;}return true;});}
function reload(){if(reloading||ammo===30||reserve<=0)return;reloading=true;notice("RELOADING...");setTimeout(()=>{const n=Math.min(30-ammo,reserve);ammo+=n;reserve-=n;reloading=false;updateAmmo();notice("WEAPON READY");},1300);}
function updateAmmo(){$("ammoText").textContent=`${ammo} / ${reserve}`;}
function updateBots(dt){
  if(online)return;const cfg=settings[difficulty];const now=performance.now();
  bots.forEach(bot=>{const dx=player.position.x-bot.position.x,dz=player.position.z-bot.position.z,dist=Math.hypot(dx,dz);if(dist>3){const step=cfg.speed*dt;const nx=bot.position.x+dx/dist*step,nz=bot.position.z+dz/dist*step;if(!blocked(nx,bot.position.z))bot.position.x=nx;if(!blocked(bot.position.x,nz))bot.position.z=nz;}else{bot.position.x+=Math.sin(now*.001*bot.userData.strafe)*dt*.6;}bot.rotation.y=Math.atan2(dx,dz);
    if(dist<17&&now>bot.userData.fireAt){bot.userData.fireAt=now+cfg.rate+(1-cfg.accuracy)*600;if(Math.random()<cfg.accuracy*.55){health=Math.max(0,health-cfg.damage);updateHealth();if(health<=0)die();}}
  });
}
function updateHealth(){$("healthText").textContent=health;$("healthFill").style.width=health+"%";$("healthFill").style.background=health<30?"#ff5b55":"#a8e34b";}
function die(){if(!alive)return;alive=false;$("respawn").classList.remove("hidden");notice("YOU HAVE BEEN ELIMINATED");}
function notice(msg){$("notice").textContent=msg;}
function onResize(){if(!camera||!renderer)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
updateAmmo();updateHealth();

// Touch joystick: drag the thumb to move.
const joystick=$("joystick"),stick=$("stick");
joystick.addEventListener("pointerdown",e=>{joystick.setPointerCapture(e.pointerId);moveStick(e);});
joystick.addEventListener("pointermove",e=>{if(joystick.hasPointerCapture(e.pointerId))moveStick(e);});
function moveStick(e){const r=joystick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let x=e.clientX-cx,y=e.clientY-cy;const m=Math.hypot(x,y),max=34;if(m>max){x=x/m*max;y=y/m*max;}stick.style.transform=`translate(${x}px,${y}px)`;window.joyX=x/max;window.joyY=y/max;}
function resetStick(){window.joyX=0;window.joyY=0;stick.style.transform="translate(0,0)";}
joystick.addEventListener("pointerup",resetStick);joystick.addEventListener("pointercancel",resetStick);
