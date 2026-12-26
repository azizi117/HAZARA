(()=>{'use strict';
const canvas=document.getElementById('carCanvas');if(!canvas)return;
const ctx=canvas.getContext('2d'),scoreEl=document.getElementById('carScore'),statusEl=document.getElementById('carStatus'),startBtn=document.getElementById('carStart'),wheel=document.getElementById('carWheel');
const W=360,H=520,lanes=[105,180,255];let lane=1,playerX=180,obstacles=[],score=0,running=false,raf=0,last=0,spawn=0,speed=3,audio=null,engine=null,engineGain=null,wheelAngle=0;
function audioOn(){if(!audio){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audio=new AC();engine=audio.createOscillator();engine.type='sawtooth';engine.frequency.value=58;engineGain=audio.createGain();engineGain.gain.value=0;engine.connect(engineGain);engineGain.connect(audio.destination);engine.start()}if(audio.state==='suspended')audio.resume()}
function sound(kind){if(!audio)return;const o=audio.createOscillator(),g=audio.createGain();o.connect(g);g.connect(audio.destination);const now=audio.currentTime;o.type=kind==='crash'?'sawtooth':'triangle';o.frequency.setValueAtTime(kind==='crash'?150:520,now);o.frequency.exponentialRampToValueAtTime(kind==='crash'?38:180,now+.28);g.gain.setValueAtTime(kind==='crash'?.22:.09,now);g.gain.exponentialRampToValueAtTime(.001,now+.3);o.start(now);o.stop(now+.31)}
function engineSound(){if(engineGain&&audio){engineGain.gain.setTargetAtTime(running?.025:0,audio.currentTime,.12);engine.frequency.setTargetAtTime(55+speed*13,audio.currentTime,.1)}}
function lambo(x,y,scale=1){ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
ctx.shadowColor='#0009';ctx.shadowBlur=8;ctx.shadowOffsetY=5;
ctx.fillStyle='#f4c928';ctx.beginPath();ctx.moveTo(-18,-37);ctx.lineTo(-13,-48);ctx.lineTo(12,-48);ctx.lineTo(19,-35);ctx.lineTo(22,27);ctx.lineTo(14,43);ctx.lineTo(-14,43);ctx.lineTo(-22,27);ctx.closePath();ctx.fill();
ctx.shadowColor='transparent';ctx.fillStyle='#202a36';ctx.beginPath();ctx.moveTo(-12,-34);ctx.lineTo(-8,-44);ctx.lineTo(8,-44);ctx.lineTo(14,-34);ctx.lineTo(12,-19);ctx.lineTo(-12,-19);ctx.closePath();ctx.fill();
ctx.fillStyle='#b6e5ef';ctx.beginPath();ctx.moveTo(-10,-32);ctx.lineTo(-7,-41);ctx.lineTo(7,-41);ctx.lineTo(11,-32);ctx.lineTo(10,-22);ctx.lineTo(-10,-22);ctx.closePath();ctx.fill();
ctx.fillStyle='#292d32';ctx.fillRect(-22,-25,5,15);ctx.fillRect(17,-25,5,15);ctx.fillRect(-22,17,5,15);ctx.fillRect(17,17,5,15);
ctx.fillStyle='#fff4b0';ctx.fillRect(-14,-46,8,3);ctx.fillRect(7,-46,8,3);ctx.fillStyle='#d93424';ctx.fillRect(-13,37,8,3);ctx.fillRect(5,37,8,3);
ctx.fillStyle='#b68a08';ctx.beginPath();ctx.moveTo(-17,4);ctx.lineTo(0,10);ctx.lineTo(17,4);ctx.lineTo(15,20);ctx.lineTo(-15,20);ctx.closePath();ctx.fill();
ctx.restore()}
function trafficCar(x,y){ctx.save();ctx.translate(x,y);ctx.fillStyle='#d94b42';ctx.beginPath();ctx.roundRect(-15,-24,30,48,6);ctx.fill();ctx.fillStyle='#a9d8e7';ctx.fillRect(-10,-17,20,10);ctx.fillStyle='#17191d';ctx.fillRect(-18,-16,5,12);ctx.fillRect(13,-16,5,12);ctx.fillRect(-18,9,5,12);ctx.fillRect(13,9,5,12);ctx.restore()}
function draw(){ctx.clearRect(0,0,W,H);ctx.fillStyle='#245c36';ctx.fillRect(0,0,W,H);ctx.fillStyle='#343a40';ctx.fillRect(48,0,264,H);ctx.fillStyle='#f5f0d0';ctx.fillRect(52,0,4,H);ctx.fillRect(304,0,4,H);ctx.strokeStyle='#e8e8e8';ctx.lineWidth=3;ctx.setLineDash([24,22]);ctx.lineDashOffset=-(score*2)%46;ctx.beginPath();ctx.moveTo(130,0);ctx.lineTo(130,H);ctx.moveTo(230,0);ctx.lineTo(230,H);ctx.stroke();ctx.setLineDash([]);obstacles.forEach(o=>trafficCar(lanes[o.lane],o.y));lambo(playerX,H-72,1)}
function end(){running=false;cancelAnimationFrame(raf);statusEl.textContent='تصادف کردی! امتیاز: '+score;startBtn.textContent='دوباره بازی کن';sound('crash');engineSound();draw()}
function frame(t){if(!running)return;const dt=Math.min(32,t-last||16);last=t;spawn+=dt;if(spawn>Math.max(420,1050-score*3)){obstacles.push({lane:Math.floor(Math.random()*3),y:-35});spawn=0}obstacles.forEach(o=>o.y+=speed*dt/16);obstacles=obstacles.filter(o=>o.y<H+40);score+=Math.floor(dt/55);scoreEl.textContent=String(score);speed=3+Math.min(5,score/90);const target=lanes[lane];playerX+=(target-playerX)*Math.min(1,dt/95);engineSound();if(obstacles.some(o=>Math.abs(lanes[o.lane]-playerX)<29&&o.y>H-112&&o.y<H-25)){end();return}draw();raf=requestAnimationFrame(frame)}
function start(){audioOn();cancelAnimationFrame(raf);lane=1;playerX=180;obstacles=[];score=0;spawn=0;speed=3;last=0;running=true;scoreEl.textContent='۰';statusEl.textContent='با فرمان هدایت کن!';startBtn.textContent='شروع دوباره';engineSound();draw();raf=requestAnimationFrame(frame)}
function steer(v){if(!running)return;lane=Math.max(0,Math.min(2,lane+v));wheelAngle=Math.max(-55,Math.min(55,wheelAngle+v*24));wheel.style.transform='rotate('+wheelAngle+'deg)';}
startBtn.addEventListener('click',start);
let dragging=false,lastX=0;function down(e){if(!running)return;dragging=true;lastX=e.clientX;if(wheel.setPointerCapture)wheel.setPointerCapture(e.pointerId)}
function move(e){if(!dragging)return;const dx=e.clientX-lastX;if(Math.abs(dx)>8){steer(dx>0?1:-1);lastX=e.clientX}}
function up(){dragging=false;wheelAngle=0;wheel.style.transform='rotate(0deg)'}
wheel.addEventListener('pointerdown',down);wheel.addEventListener('pointermove',move);wheel.addEventListener('pointerup',up);wheel.addEventListener('pointercancel',up);
document.addEventListener('keydown',e=>{if(!document.getElementById('page-wordgame').classList.contains('active'))return;if(['ArrowLeft','ArrowRight','a','d'].includes(e.key)){e.preventDefault();steer(e.key==='ArrowLeft'||e.key==='a'?-1:1)}});
draw();
})();