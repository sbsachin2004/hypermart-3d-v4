// Original procedural geometry. Not imported photogrammetry or licensed automotive assets.
const PI=Math.PI,TAU=2*PI;
export const trafficAt=(t,i)=>{let dir=i%2?1:-1;let x=(((t*(2.2+i*.35)+i*16)%48)+48)%48-24;return {x:dir*x,z:42+i%2*4,yaw:dir===1?-PI/2:PI/2,color:['#75818b','#942b2d','#d9d7cf'][i]}};
export function carV3(m,x,z,yaw=0,color='#8594a4',kind='sedan',spin=0){
 const c=Math.cos(yaw),s=Math.sin(yaw),P=(a,b,d)=>[x+a*c+d*s,b,z-a*s+d*c],B=(a,b,d,w,h,l,col,tex=0)=>m.box(...P(a,b,d),w,h,l,col,tex,yaw),R=(a,b,r,rad,len,col)=>m.rod(P(a-len/2,b,r),P(a+len/2,b,r),rad,col,14);
 let tall=kind==='suv'||kind==='van',length=kind==='hatch'?1.72:2.03,roof=tall?1.62:1.36;
 // Ring cross-sections form a curved body with sloping bonnet, wheel-arch contours and tapered bumpers.
 const sections=[[-length,.69,.32,.65],[-length+.2,.91,.25,.82],[-1.15,.92,.25,.86],[-.52,.93,.27,.91],[.62,.94,.27,.92],[1.30,.90,.26,.84],[length-.12,.84,.30,.72],[length,.66,.35,.61]];
 const shape=([zz,w,lo,hi])=>[[-w*.78,lo],[-w,lo+.15],[-w,hi-.10],[-w*.77,hi],[w*.77,hi],[w,hi-.10],[w,lo+.15],[w*.78,lo]].map(([a,b])=>P(a,b,zz));
 m.loft(sections.map(shape),color); // solid shell
 const cabin=[[-1.20,.76,.83],[-.58,.71,roof-.08],[-.34,.67,roof],[.65,.67,roof],[1.14,.72,roof-.13],[1.52,.78,.84]];
 if(kind==='hatch')cabin[5][0]=1.42;
 const ca=([zz,w,h])=>[P(-w,.84,zz),P(-w*.96,h-.025,zz),P(-w*.76,h,zz),P(w*.76,h,zz),P(w*.96,h-.025,zz),P(w,.84,zz)];
 m.loft(cabin.map(ca),'#263d4c');
 m.loft(cabin.slice(1,5).map(([zz,w,h])=>[P(-w*.79,h-.015,zz),P(-w*.70,h+.025,zz),P(w*.70,h+.025,zz),P(w*.79,h-.015,zz)]),color);
 for(let side of [-1,1]){for(let d of [-.57,.42,1.09])m.rod(P(side*.72,.87,d),P(side*.66,roof-.09,d),.035,color,6);for(let d of [-.16,.85]){B(side*.935,.73,d,.035,.055,.17,'#c2c5c4');B(side*.936,.50,d+.24,.013,.39,.014,'#303b42')}
  m.rod(P(side*.82,.98,-.69),P(side*1.04,.98,-.69),.04,'#252d32',6);B(side*1.06,1,-.69,.16,.10,.25,color);
  for(let d of [-1.23,1.23]){R(side*.92,.34,d,.34,.23,'#15191d');R(side*1.045,.34,d,.235,.035,'#a3a9ac');R(side*1.067,.34,d,.17,.02,'#303940');for(let k=0;k<5;k++){let a=k*TAU/5+spin;m.rod(P(side*1.083,.34,d),P(side*1.083,.34+Math.cos(a)*.19,d+Math.sin(a)*.19),.021,'#c2c7c8',5)}R(side*1.09,.34,d,.057,.025,'#747d85')}
  B(side*.63,.65,-length+.025,.43,.16,.07,'#fff0d1',92);B(side*.64,.66,length-.025,.39,.13,.07,'#de2528',93);
 }
 B(0,.45,-length,.94,.25,.075,'#141c23');for(let i=0;i<5;i++)B(0,.37+i*.038,-length-.045,.86,.012,.013,'#7a858b');B(0,.29,-length-.065,.43,.11,.015,'#e0e2db',94);B(0,.47,length+.015,.43,.11,.02,'#e0e2db',94);B(0,.25,length+.01,1.22,.10,.11,'#23292e');
 if(kind==='van'){B(0,1.52,.55,1.65,.50,2.3,color);B(0,1.56,1.73,1.32,.37,.03,'#ededdf',86)}
}
export function motorcycle(m,x,z,yaw=0){let c=Math.cos(yaw),s=Math.sin(yaw),P=(a,b,d)=>[x+a*c+d*s,b,z-a*s+d*c];for(let d of [-.66,.66]){m.rod(P(-.08,.31,d),P(.08,.31,d),.30,'#151a1d',16);m.rod(P(-.09,.31,d),P(.09,.31,d),.19,'#9ba1a4',12)}m.rod(P(0,.38,.63),P(0,.85,-.28),.055,'#5b6063');m.rod(P(0,.36,-.64),P(0,.93,-.39),.035,'#adb5bc');m.sphere(...P(0,.74,-.15),.22,.16,.37,'#a12b31',14);m.box(...P(0,.78,.39),.27,.12,.59,'#28292b',0,yaw);m.rod(P(-.32,1.04,-.39),P(.32,1.04,-.39),.025,'#343c41');m.sphere(...P(0,.91,-.56),.12,.12,.10,'#fff0d0',12)}
export function facadeV3(m,g,obstacles){const b=(...args)=>m.box(...args);let seed=172;const r=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 // Actual tiled pavement and asphalt mesh, never a reference-image plane.
 for(let x=-23;x<24;x+=2)for(let z=23;z<50;z+=2)b(x,-.11,z,2,.19,2,'#ffffff',83,0,true);
 for(let x=-17.5;x<18;x+=1)for(let z=21.65;z<26;z+=.8)b(x,.018,z,.994,.10,.793,'#ffffff',84,0,true);
 for(let x=-23;x<24;x+=.6){b(x,.075,26.2,.59,.18,.30,Math.round(x/.6)%2?'#353a3f':'#d3d0c3');b(x,.07,39,.59,.16,.28,'#989c9c',84,0,true)}
 for(let x=-22;x<23;x+=4)b(x,.003,44,2.2,.02,.13,'#d4cbb5');for(let z=40;z<49;z+=.9)b(0,.015,z,3.8,.022,.48,'#d7d7cf');for(let x of [-16,-8,8,16]){b(x,.07,26.04,.6,.012,.23,'#303539');for(let j=0;j<8;j++)b(x-.25+j*.07,.078,26.04,.025,.012,.20,'#9a9b98')}
 for(let x of [-15,-11,-7,7,11,15]){b(x-1.8,.01,32,.08,.02,5.8,'#c6c4b7');b(x,.01,35,3.5,.02,.08,'#c6c4b7');if(x!==-7&&x!==7){carV3(m,x,32,0,['#a3a8ac','#415265','#982f31','#e5e1d6'][Math.floor(r()*4)],x===15?'suv':x===-15?'hatch':'sedan');obstacles.push({x,z:32,w:2.1,d:4.4})}}
 motorcycle(m,18.6,31,0);motorcycle(m,20,31,0);obstacles.push({x:19.3,z:31,w:2.6,d:1.9});carV3(m,-20,32,0,'#e0ddcf','van');obstacles.push({x:-20,z:32,w:2.3,d:4.5});
 // Full-height facade: continuous glazed bays, real mullions, projecting canopy and panels.
 b(0,6.15,20.85,36.6,1.65,.8,'#33383e',90,0,true);for(let x=-17.7;x<18;x+=2.1)b(x,6.15,21.27,.023,1.61,.035,'#777a7d');b(0,6.99,21.29,36.4,.045,.06,'#ffe4ae',92);b(0,6.10,21.31,10.6,1.30,.075,'#24282c');m.panel(0,6.10,21.49,10.35,1.23,'#ffffff',240,5.75);
 b(0,4.36,21.8,10.4,.29,2.65,'#3b3b3a',90,0,true);b(0,4.20,23.12,10.4,.045,.055,'#fff0d1',92);for(let x=-4.5;x<5;x+=1.5)b(x,4.17,22.25,1.13,.035,.12,'#fff0d1',92);
 for(let side of [-1,1]){for(let x=3.8;x<17.5;x+=2.5){let xx=x*side;g.box(xx,2.49,21.06,2.42,4.82,.025,'#a2c5d8',87);b(xx-1.24,2.51,21.11,.085,5,.15,'#30383d',85,0,true);b(xx,1.24,21.13,2.45,.045,.1,'#41474a',85);b(xx,3.85,21.13,2.45,.055,.1,'#41474a',85)}b(side*17.72,2.6,21.2,.58,5.2,.8,'#b4b1a5',84,0,true);b(side*12.8,3.30,21.30,4.25,5.50,.30,'#45423d',90,0,true);b(side*12.8,4.3,21.51,3.9,2.0,.12,'#22272c');b(side*12.8,4.3,21.73,3.75,1.85,.03,'#ffffff',side<0?88:91);b(side*5.7,1.85,22.1,.14,3.65,.14,'#41484a',85,0,true);for(let x of [4.5,8.0,14.6]){let xx=x*side;b(xx,.36,23.7,.72,.70,.72,'#777875',84,0,true);for(let j=0;j<5;j++)m.sphere(xx+(r()-.5)*.58,.78+r()*.36,23.7+(r()-.5)*.58,.25,.30,.23,'#4b7542',10)}}
 b(0,.09,20.75,5.5,.035,1.55,'#333a3b',95,0,true);b(0,3.90,21.12,5.65,.28,.21,'#a1a5a6',85,0,true);b(0,3.99,21.26,5.25,.17,.04,'#ffffff',96);
 // sheltered trolley bay; real tube railings and canopy.
 b(-8.5,3.15,23.4,4.5,.16,2.65,'#343b3e',85,0,true);for(let x of [-10.65,-6.35])for(let z of [22.2,24.6])m.rod([x,.1,z],[x,3.10,z],.046,'#7d888c',10);b(-8.5,2.8,24.68,3.6,.4,.07,'#ffffff',97);for(let x of [-10.5,-6.5])m.rod([x,.75,22.1],[x,.75,24.6],.04,'#a3adb0',10);
 for(let x of [-20,-10,0,10,20]){m.rod([x,.15,38],[x,5.7,38],.075,'#60686c',12);m.rod([x,5.7,38],[x,6.0,37.2],.055,'#60686c',10);b(x,5.93,36.9,.43,.12,.74,'#343d43');b(x,5.85,36.9,.32,.03,.58,'#fff0ca',92);b(x,.16,38,.35,.28,.35,'#868b89',84,0,true)}
 for(let side of [-1,1])for(let z of [28,37,48]){let x=side*21.5;b(x,.26,z,1.8,.5,1.8,'#99958a',84,0,true);m.rod([x,.45,z],[x,3.3,z],.15,'#695343',10);for(let j=0;j<7;j++){let a=r()*TAU,ex=x+Math.cos(a)*(.6+r()),ez=z+Math.sin(a)*(.6+r());m.rod([x,2.1,z],[ex,3.5,ez],.04,'#77604c',6);for(let k=0;k<3;k++)m.sphere(ex+(r()-.5),3.4+r(),ez+(r()-.5),.55+r()*.4,.45+r()*.4,.65,['#37593c','#466643','#58734b'][k],10)}obstacles.push({x,z,w:1.8,d:1.8})}
 for(let x=-24;x<=24;x+=8){let h=7+r()*6;b(x,h/2,53,7.55,h,5,'#686d73',90,0,true);b(x,.9,50.43,6.9,1.4,.04,'#bfa682',87);for(let y=2.6;y<h-.5;y+=1.6)for(let xx=-2.6;xx<3;xx+=1.55){b(x+xx,y,50.43,1.15,.9,.05,'#252f3b');if(r()>.5)b(x+xx,y,50.38,1.0,.76,.03,'#d0ba8b',92)}}
 for(let x of [-19,19]){m.rod([x,0,40],[x,3.1,40],.065,'#60686c');b(x,3.22,40,.34,.95,.23,'#272b31');for(let i=0;i<3;i++)m.sphere(x,3.54-i*.3,39.85,.095,.095,.045,['#c33d35','#967538','#72a779'][i],10)}
}
export function dynamicV3(m,g,pos,now){let t=now/1000;for(let i=0;i<3;i++){let v=trafficAt(t,i);carV3(m,v.x,v.z,v.yaw,v.color,i===1?'hatch':'sedan',t*6)}let open=Math.max(0,1-Math.hypot(pos.x/2.8,(pos.z-21)/3));for(let side of [-1,1]){let x=side*(1.38+open*2.45);g.box(x,1.9,21,2.68,3.8,.025,'#a2c5d8',87);for(let xx of [-1.34,1.34])m.box(x+xx,1.9,21.05,.065,3.8,.10,'#a0a8ad',85);m.box(x,.045,21.05,2.68,.08,.10,'#a0a8ad',85);m.box(x,1.13,21.07,2.24,.075,.025,'#e5b845',98)}return open}
