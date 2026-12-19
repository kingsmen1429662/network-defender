import * as THREE from 'three';
import './style.css';

const $ = (id) => document.getElementById(id);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090713);
scene.fog = new THREE.FogExp2(0x090713, 0.018);

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 150);
camera.position.set(13, 17, 17);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xbba6ff, 0x171023, 1.5));
const keyLight = new THREE.DirectionalLight(0xd7b5ff, 2.2);
keyLight.position.set(8, 18, 10); keyLight.castShadow = true; keyLight.shadow.mapSize.set(1024,1024); scene.add(keyLight);
const violetLight = new THREE.PointLight(0x963cff, 55, 28); violetLight.position.set(-7,5,-5); scene.add(violetLight);
const cyanLight = new THREE.PointLight(0x6b4bff, 35, 24); cyanLight.position.set(7,4,6); scene.add(cyanLight);

const world = new THREE.Group(); scene.add(world);
const mat = (color, emissive=0x000000, intensity=0) => new THREE.MeshStandardMaterial({color, roughness:.48, metalness:.55, emissive, emissiveIntensity:intensity});
const floorMat = mat(0x171326,0x160d27,.3);
const gridMat = new THREE.LineBasicMaterial({color:0x583a7a,transparent:true,opacity:.45});
const purple = mat(0x7143a6,0x6123a0,.7), bright = mat(0xc18cff,0x9a4cff,1.8), dark = mat(0x21172f), cyan = mat(0x6b4cff,0x543cff,1.3);
const red = mat(0xb52e66,0x9e174e,1.4), white = mat(0xe6d9ff,0x9d71d6,.5);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(30,22), floorMat);
floor.rotation.x=-Math.PI/2; floor.position.y=-.18; floor.receiveShadow=true; world.add(floor);
for(let x=-15;x<=15;x++){const pts=[new THREE.Vector3(x,-.16,-11),new THREE.Vector3(x,-.16,11)];const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),gridMat);world.add(line)}
for(let z=-11;z<=11;z++){const pts=[new THREE.Vector3(-15,-.16,z),new THREE.Vector3(15,-.16,z)];world.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),gridMat))}
const perimeter = new THREE.Mesh(new THREE.BoxGeometry(30,.15,22),mat(0x35204d,0x572c85,.8));perimeter.position.y=-.25;world.add(perimeter);
const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.55,1.8,.35,8),dark);pad.position.set(0,.02,0);pad.castShadow=true;world.add(pad);
const core = new THREE.Mesh(new THREE.OctahedronGeometry(.9,1),bright);core.position.y=1.3;core.castShadow=true;world.add(core);
const coreRing = new THREE.Mesh(new THREE.TorusGeometry(1.25,.045,8,64),bright);coreRing.rotation.x=Math.PI/2;coreRing.position.y=.65;world.add(coreRing);
const coreLabel = makeTextSprite('OPTIMUM CORE');coreLabel.position.set(0,2.6,0);world.add(coreLabel);

function makeTextSprite(text){const c=document.createElement('canvas');c.width=512;c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='#d7b8ff';ctx.font='bold 34px Arial';ctx.textAlign='center';ctx.fillText(text,256,60);const t=new THREE.CanvasTexture(c);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true}));s.scale.set(3.3,.62,1);return s}
const gridTiles=[];
for(let x=-6;x<=6;x+=2)for(let z=-4;z<=4;z+=2){if(Math.abs(x)<1.5&&Math.abs(z)<1.5)continue;const tile=new THREE.Mesh(new THREE.BoxGeometry(1.75,.08,1.75),mat(0x211832));tile.position.set(x,-.04,z);tile.userData={x,z};tile.receiveShadow=true;world.add(tile);gridTiles.push(tile)}
const startPositions=[[-4,-2],[4,-2],[-4,2],[4,2]];
const structures=[],enemies=[],effects=[];
let credits=450,integrity=100,wave=1,score=0,selected=null,buildType='node',waveActive=false,spawnQueue=0,spawnTimer=0,gameOver=false;
let shieldUntil=0,boostUntil=0,recoveryCooldown=0,shieldCooldown=0,boostCooldown=0;
const costs={node:100,validator:200,firewall:150,relay:175,repair:125};
const names={node:'NETWORK NODE',validator:'VALIDATOR',firewall:'FIREWALL',relay:'PROPAGATION RELAY',repair:'RECOVERY STATION'};
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
const clock=new THREE.Clock();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

function makeStructure(type,x,z,starter=false){
  const group=new THREE.Group();group.position.set(x,0,z);group.userData={type,hp:100,maxHp:100,level:1,range:type==='firewall'?4.5:type==='validator'?3.5:0,fire:Math.random(),starter};
  const base=new THREE.Mesh(new THREE.CylinderGeometry(.55,.72,.28,6),dark);base.position.y=.12;base.castShadow=true;group.add(base);
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.19,.3,.9,6),type==='firewall'?red:type==='validator'?bright:purple);stem.position.y=.68;stem.castShadow=true;group.add(stem);
  const cap=new THREE.Mesh(type==='validator'?new THREE.OctahedronGeometry(.48):new THREE.BoxGeometry(.72,.22,.72),type==='firewall'?red:type==='relay'?cyan:bright);cap.position.y=1.2;cap.castShadow=true;group.add(cap);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.48,.035,8,32),type==='firewall'?red:bright);ring.rotation.x=Math.PI/2;ring.position.y=.55;group.add(ring);
  if(type==='validator'){const orb=new THREE.Mesh(new THREE.SphereGeometry(.18,16,12),white);orb.position.y=1.65;group.add(orb)}
  if(type==='relay'){const antenna=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.8,8),cyan);antenna.position.y=1.65;group.add(antenna)}
  const label=makeTextSprite(type==='validator'?'VALIDATOR':type.toUpperCase());label.position.y=2.05;label.scale.set(2,.38,1);group.add(label);
  const barBg=new THREE.Mesh(new THREE.BoxGeometry(1,.08,.06),mat(0x30182f));barBg.position.set(0,1.82,.5);group.add(barBg);
  const bar=new THREE.Mesh(new THREE.BoxGeometry(.96,.055,.065),mat(0xb75dff,0x9d3dff,1));bar.position.set(0,1.82,.54);group.add(bar);group.userData.hpBar=bar;
  world.add(group);structures.push(group);return group;
}
startPositions.forEach(([x,z],i)=>makeStructure(i===0?'validator':'node',x,z,true));
function connected(s){if(s.userData.starter)return true;return structures.some(o=>o!==s&&o.userData.starter&&o.position.distanceTo(s.position)<5.2)||structures.some(o=>o!==s&&o.userData.connected&&o.position.distanceTo(s.position)<4.3)}
function refreshConnectivity(){structures.forEach(s=>s.userData.connected=s.userData.starter||false);for(let pass=0;pass<structures.length;pass++){for(const s of structures){if(s.userData.connected)continue;if(structures.some(o=>o!==s&&o.userData.connected&&o.position.distanceTo(s.position)<4.3))s.userData.connected=true}}}
function linkLines(){world.children.filter(o=>o.userData.linkLine).forEach(o=>world.remove(o));refreshConnectivity();const linked=structures.filter(s=>s.userData.connected);for(let i=0;i<linked.length;i++)for(let j=i+1;j<linked.length;j++){const a=linked[i],b=linked[j];if(a.position.distanceTo(b.position)<4.4){const g=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a.position.x,.45,a.position.z),new THREE.Vector3(b.position.x,.45,b.position.z)]);const l=new THREE.Line(g,new THREE.LineBasicMaterial({color:0xb17aff,transparent:true,opacity:.75}));l.userData.linkLine=true;world.add(l)}}}
linkLines();

function spawnEnemy(kind='drone'){
 const group=new THREE.Group();const heavy=kind==='heavy'||kind==='boss',swarm=kind==='swarm',virus=kind==='virus';
 const body=new THREE.Mesh(heavy?new THREE.DodecahedronGeometry(.58,1):new THREE.OctahedronGeometry(swarm?.28:.4,1),virus?mat(0xff438b,0xff0055,2):red);body.castShadow=true;group.add(body);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(heavy?.7:.48,.045,8,24),red);ring.rotation.x=Math.PI/2;group.add(ring);
 const eye=new THREE.Mesh(new THREE.SphereGeometry(.13,10,10),white);eye.position.set(0,.05,.36);group.add(eye);
 const edge=Math.floor(Math.random()*4),p= edge===0?[-14,0,Math.random()*18-9]:edge===1?[14,0,Math.random()*18-9]:edge===2?[Math.random()*26-13,0,-10]:[Math.random()*26-13,0,10];
 group.position.set(p[0],.8,p[2]);world.add(group);
 const hp=virus?260:heavy?150:swarm?45:75;group.userData={kind,hp,maxHp:hp,speed:virus?.75:heavy?.55:swarm?1.5:1.05,attack:virus?15:heavy?9:swarm?3:5,target:null,attackTimer:0};
 enemies.push(group);
}
function addEffect(a,b,color=0xc58cff){const geo=new THREE.BufferGeometry().setFromPoints([a,b]);const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color,transparent:true,opacity:.95}));world.add(line);effects.push({obj:line,life:.12})}
function toast(msg){const el=$('toast');el.textContent=msg;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),1800)}
function setBuild(type){buildType=type;document.querySelectorAll('.build').forEach(b=>b.classList.toggle('active',b.dataset.build===type));toast(`${names[type]} SELECTED · ${costs[type]} CREDITS`)}
document.querySelectorAll('.build').forEach(b=>b.addEventListener('click',()=>setBuild(b.dataset.build)));
$('cancelBuild').onclick=()=>{selected=null;setBuild('node')};
function place(type,x,z){if(credits<costs[type])return toast('INSUFFICIENT CREDITS');if(structures.some(s=>Math.hypot(s.position.x-x,s.position.z-z)<1.25))return toast('BUILD AREA OCCUPIED');if(Math.abs(x)<1.5&&Math.abs(z)<1.5)return toast('CORE ZONE RESERVED');credits-=costs[type];const s=makeStructure(type,x,z);refreshConnectivity();if(!s.userData.connected){world.remove(s);structures.splice(structures.indexOf(s),1);credits+=costs[type];return toast('NO NETWORK LINK · BUILD CLOSER TO A CONNECTED NODE')}linkLines();select(s);updateHud()}
function select(s){selected=s;$('selectedType').textContent=s?names[s.userData.type]:'NONE';$('selectedInfo').textContent=s?`${names[s.userData.type]} · LEVEL ${s.userData.level}\nIntegrity: ${Math.round(s.userData.hp)}% · Link: ${s.userData.connected?'CONNECTED':'OFFLINE'}`:'Select a structure on the battlefield to inspect its status and upgrades.';$('upgradeBtn').disabled=!s||s.userData.level>=3;$('repairBtn').disabled=!s||s.userData.hp>=s.userData.maxHp}
$('upgradeBtn').onclick=()=>{if(!selected||selected.userData.level>=3||credits<120)return toast('CANNOT UPGRADE');credits-=120;selected.userData.level++;selected.userData.maxHp+=35;selected.userData.hp=Math.min(selected.userData.maxHp,selected.userData.hp+35);selected.scale.multiplyScalar(1.08);toast('STRUCTURE UPGRADED');select(selected);updateHud()};
$('repairBtn').onclick=()=>{if(!selected||credits<50)return toast('INSUFFICIENT CREDITS');credits-=50;selected.userData.hp=Math.min(selected.userData.maxHp,selected.userData.hp+45);select(selected);updateHud()};
function onPointerDown(e){if(e.target.closest('button,.panel,.topbar,.bottom-bar,.modal'))return;pointer.x=(e.clientX/innerWidth)*2-1;pointer.y=-(e.clientY/innerHeight)*2+1;raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(structures,true);if(hits.length){let o=hits[0].object;while(o.parent&&!o.userData.type)o=o.parent;select(o);return}const tileHits=raycaster.intersectObjects(gridTiles);if(tileHits.length){const p=tileHits[0].object.position;place(buildType,Math.round(p.x/2)*2,Math.round(p.z/2)*2)}}
renderer.domElement.addEventListener('pointerdown',onPointerDown);
let dragging=false,lastX=0,lastY=0;renderer.domElement.addEventListener('pointerdown',e=>{if(e.button===2){dragging=true;lastX=e.clientX;lastY=e.clientY}});addEventListener('pointerup',()=>dragging=false);addEventListener('pointermove',e=>{if(dragging){const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;camera.position.applyAxisAngle(new THREE.Vector3(0,1,0),-dx*.005);camera.position.y=clamp(camera.position.y+dy*.035,10,25);camera.lookAt(0,0,0)}});renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());addEventListener('keydown',e=>{if(e.key==='Escape')select(null);if(e.code==='Space'){e.preventDefault();startWave()}if(e.key.toLowerCase()==='p')togglePause()});
let paused=false;
function togglePause(){paused=!paused;toast(paused?'SIMULATION PAUSED':'SIMULATION RESUMED')}
$('waveButton').onclick=startWave;
function startWave(){if(waveActive||gameOver||paused)return;if(wave>7)return showVictory();waveActive=true;spawnQueue=5+wave*2;spawnTimer=.5;$('waveState').textContent='THREAT INBOUND';$('waveButton').textContent='WAVE ACTIVE';toast(`WAVE ${wave} INCOMING`)}
function updateEnemies(dt){for(let i=enemies.length-1;i>=0;i--){const e=enemies[i],d=e.userData;let target=world.position;let best=999;for(const s of structures){if(!s.userData.connected)continue;const dist=e.position.distanceTo(s.position);if(dist<best){best=dist;target=s.position}}if(best>999)target=new THREE.Vector3(0,0,0);const dir=new THREE.Vector3(target.x-e.position.x,0,target.z-e.position.z);if(dir.length()>best?.9:.7){dir.normalize();e.position.addScaledVector(dir,d.speed*dt);e.rotation.y+=dt*1.8}else{d.attackTimer-=dt;if(d.attackTimer<=0){const victim=structures.find(s=>s.position.distanceTo(e.position)<best+1);if(victim){victim.userData.hp-=d.attack;d.attackTimer=1.1;if(victim.userData.hp<=0){world.remove(victim);structures.splice(structures.indexOf(victim),1);if(selected===victim)select(null);linkLines();toast('NODE DESTROYED · NETWORK DEGRADED')}}else{integrity-=d.attack;d.attackTimer=1.2}}}if(d.hp<=0){world.remove(e);enemies.splice(i,1);score+=100;credits+=15;continue}const coreDist=Math.hypot(e.position.x,e.position.z);if(coreDist<1.7){integrity-=d.attack*dt;d.hp-=20*dt}if(integrity<=0){integrity=0;endGame(false)}}
}
function updateCombat(dt,t){for(const s of structures){const d=s.userData;d.fire-=dt*(d.type==='firewall'?1:0.7);if(d.type==='firewall'&&d.fire<=0&&d.connected){let target=null,dist=4.5+d.level*.5;for(const e of enemies){const q=s.position.distanceTo(e.position);if(q<dist){target=e;dist=q}}if(target){target.userData.hp-=22*d.level*(t<boostUntil?1.7:1);addEffect(new THREE.Vector3(s.position.x,1.1,s.position.z),target.position.clone(),0xd7a4ff);d.fire=.8}}if(d.type==='validator'&&d.connected){for(const e of enemies){if(e.position.distanceTo(s.position)<2.2){e.userData.hp-=4*d.level*dt}}}if(d.type==='repair'&&d.connected){for(const o of structures){if(o!==s&&o.position.distanceTo(s.position)<3.5)o.userData.hp=Math.min(o.userData.maxHp,o.userData.hp+2*dt)}}const bar=d.hpBar;bar.scale.x=clamp(d.hp/d.maxHp,.02,1);bar.position.x=-(1-clamp(d.hp/d.maxHp,.02,1))*.48}}
function updateAbilities(t){$('shieldCooldown').textContent=shieldCooldown>t?`${Math.ceil(shieldCooldown-t)}s`:'READY';$('recoveryCooldown').textContent=recoveryCooldown>t?`${Math.ceil(recoveryCooldown-t)}s`:'READY';$('boostCooldown').textContent=boostCooldown>t?`${Math.ceil(boostCooldown-t)}s`:'READY'}
$('shieldAbility').onclick=()=>{const t=clock.elapsedTime;if(shieldCooldown>t)return toast('SHIELD RECHARGING');shieldUntil=t+8;shieldCooldown=t+30;toast('NETWORK SHIELD ACTIVE · 8 SECONDS')};
$('recoveryAbility').onclick=()=>{const t=clock.elapsedTime;if(recoveryCooldown>t)return toast('RECOVERY RECHARGING');recoveryCooldown=t+35;structures.forEach(s=>s.userData.hp=Math.min(s.userData.maxHp,s.userData.hp+35));toast('RLNC RECOVERY · STRUCTURE INTEGRITY RESTORED')};
$('boostAbility').onclick=()=>{const t=clock.elapsedTime;if(boostCooldown>t)return toast('BOOST RECHARGING');boostUntil=t+10;boostCooldown=t+40;toast('EMERGENCY BOOST · DEFENSE OUTPUT INCREASED')};
function updateHud(){refreshConnectivity();const active=structures.filter(s=>s.userData.connected).length,validators=structures.filter(s=>s.userData.type==='validator'&&s.userData.connected).length,connect=structures.length?Math.round(active/structures.length*100):0;const latency=Math.round(28+(100-connect)*1.8+enemies.length*1.7);$('integrity').textContent=`${Math.round(integrity)}%`;$('nodes').textContent=String(active).padStart(2,'0');$('validators').textContent=String(validators).padStart(2,'0');$('credits').textContent=credits;$('score').textContent=String(score).padStart(6,'0');$('latency').textContent=`${latency} ms`;$('latencyBar').style.width=`${clamp(100-latency/2,5,100)}%`;$('connectivity').textContent=`${connect}%`;$('connectivityBar').style.width=`${connect}%`;$('threat').textContent=enemies.length>8?'CRITICAL':enemies.length>3?'ELEVATED':'LOW';$('threatBar').style.width=`${clamp(enemies.length*9,5,100)}%`;if(selected)select(selected)}
let hudTimer=0;
function endWave(){waveActive=false;$('waveState').textContent='SECTOR SECURED';$('waveButton').textContent=wave===7?'MISSION COMPLETE':'START NEXT WAVE';credits+=80+wave*20;score+=wave*500;showModal(`WAVE ${wave} CLEARED`,`Network integrity is holding. Your defenses survived this attack cycle. You earned a supply grant for the next wave.`,[{label:'SUPPLY GRANT',value:`+${80+wave*20}`},{label:'SCORE',value:`+${wave*500}`}],()=>{wave++;if(wave>7)showVictory();else{$('wave').textContent=`${String(wave).padStart(2,'0')} / 07`;$('waveState').textContent='PREPARE DEFENSE';$('waveButton').textContent='START WAVE ▶';updateHud()}})}
function showModal(title,text,stats,callback){$('modalTitle').textContent=title;$('modalText').textContent=text;$('modalStats').innerHTML=stats.map(s=>`<div>${s.label}<br><b>${s.value}</b></div>`).join('');$('modal').classList.remove('hidden');$('modalButton').onclick=()=>{$('modal').classList.add('hidden');callback?.()}}
function showVictory(){gameOver=true;showModal('NETWORK SECURED','All seven attack waves have been neutralized. The Optimum-inspired network remains operational. Mission accomplished.',[{label:'FINAL SCORE',value:score},{label:'INTEGRITY',value:`${Math.round(integrity)}%`}],()=>location.reload())}
function endGame(win){if(gameOver)return;gameOver=true;waveActive=false;showModal('NETWORK COMPROMISED','The central network integrity reached zero. Reconfigure your defenses and try another strategy.',[{label:'FINAL SCORE',value:score},{label:'WAVE REACHED',value:wave}],()=>location.reload())}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04),t=clock.elapsedTime;if(!paused&&!gameOver){core.rotation.y+=dt*.35;core.position.y=1.3+Math.sin(t*1.5)*.12;coreRing.rotation.z+=dt*.25;for(const s of structures){const cap=s.children[2];if(cap)cap.rotation.y+=dt*.35}if(waveActive){spawnTimer-=dt;if(spawnQueue>0&&spawnTimer<=0){const kind=wave>=7&&spawnQueue===1?'boss':wave>=5&&Math.random()<.2?'heavy':wave>=3&&Math.random()<.3?'swarm':'drone';spawnEnemy(kind);spawnQueue--;spawnTimer=Math.max(.35,1.35-wave*.1)}updateEnemies(dt);updateCombat(dt,t);if(spawnQueue===0&&enemies.length===0)endWave()}else updateCombat(dt,t);for(let i=effects.length-1;i>=0;i--){effects[i].life-=dt;if(effects[i].life<=0){world.remove(effects[i].obj);effects.splice(i,1)}}hudTimer-=dt;if(hudTimer<=0){updateHud();updateAbilities(t);hudTimer=.25}}renderer.render(scene,camera)}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
$('loading').style.opacity='0';setTimeout(()=>$('loading').remove(),550);
updateHud();animate();
