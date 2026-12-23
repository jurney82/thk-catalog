// 계산기 회귀 검사: 제조사 검토서·카탈로그 예제 숫자와 비교. 사용: node tools/regress.js [앱폴더...]
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const apps=process.argv.slice(2).length?process.argv.slice(2):[path.join(__dirname,'..')];let cur='';
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);const p=path.join(cur,u);if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){r.writeHead(404);return r.end()}
 let b=fs.readFileSync(p);if(u==='/index.html')b=Buffer.from(b.toString().replace('if(s&&n&&a>0&&Date.now()-a<2592e6&&await ce(s,n))return ie=s','if(!0)return ie="test"'));
 r.writeHead(200,{'content-type':{'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8'}[path.extname(p)]||'application/octet-stream'});r.end(b)}).listen(8130);
(async()=>{const b=await chromium.launch();let bad=0,ok=0;const N=s=>+String(s).replace(/,/g,'');
for(cur of apps){cur=path.resolve(cur);console.log('#####',path.basename(cur));
 const c=await b.newContext({viewport:{width:1200,height:1000}});await c.route('**/*',r=>r.request().url().startsWith('http://localhost:8130')?r.continue():r.abort());
 await c.addInitScript(()=>{try{sessionStorage.setItem('thk_auth2','1')}catch(e){}});const g=await c.newPage();const errs=[];g.on('pageerror',e=>errs.push(e.message));
 await g.goto('http://localhost:8130/index.html');await g.waitForTimeout(2500);await g.click('#t-calc');await g.waitForTimeout(500);
 const run=async(id,model,v,pick)=>{await g.evaluate(id=>document.querySelector(`[data-cp=${id}]`).click(),id);await g.fill('#cf-model',model||'');if(model)await g.waitForTimeout(650);
  const set=async()=>{for(const[k,x]of Object.entries(v)){const e=await g.$('#cf-'+k);if(!e)throw id+' 칸없음 '+k;(await e.evaluate(e=>e.tagName))==='SELECT'?await g.selectOption('#cf-'+k,String(x)):await g.fill('#cf-'+k,String(x))}};
  await set();if(pick){const n=await g.$$('[data-dynpick]');let hit=null;for(const x of n)if(pick.test(await x.innerText()))hit=hit||x;if(!hit)throw model+' 고를 것 없음';await hit.click();await set()}
  return g.evaluate(()=>({ver:(document.querySelector('#calc-out .verdict')||document.querySelector('#calc-out')).innerText,bad:!!document.querySelector('#calc-out .verdict.bad'),pick:document.querySelectorAll('[data-dynpick]').length,st:[...document.querySelectorAll('#calc-out .res')].map(x=>x.innerText)}))};
 const t=(n,a,x,tol=.004)=>{const k=typeof x==='boolean'?a===x:Math.abs(a/x-1)<=tol;k?ok++:bad++;console.log(k?'  OK':'  NG',n,a,'기준',x)};
 const km=r=>N(r.ver.match(/정격수명 ([\d,.]+) km/)[1]),fs_=r=>N(r.ver.match(/fS = ([\d.,]+)/)[1]),bkm=r=>{const m=r.ver.match(/주행거리 ([\d,.]+)(?:×10(\d+))? km/);return N(m[1])*10**(m[2]||0)};
 let r;
 // LM가이드: 제조사 선정 프로그램·검토서
 const A={lmode:2,Wm:250,l0:300,l1:330,l2:300,l3:355,V:400,ta:.1,hF:1050,yF:355};
 t('SR35W 수명',km(await run('lm_life','SR35W',{...A,fW:1,ls:2200,n1:5})),193000,.006);t('SR35W 안전',fs_(await run('lm_static','SR35W',A)),9.3,.01);
 t('HSR35C 수직 안전',fs_(await run('lm_static','HSR35C',{lmode:2,pose:1,Wm:600,l0:300,l1:250,l2:671,l3:0,V:500,ta:1,hF:671,yF:0})),10.15);
 t('HSR35A 편심 안전',fs_(await run('lm_static','HSR35A',{lmode:2,Wm:1640,l0:294,l1:300,l2:500.7317,l3:0})),3.962);
 r=await run('lm_life','HSR35A',{lmode:2,Wm:1640,l0:294,l1:300,l2:500,l3:0,ls:50,n1:2});t('짧은 이동 경고',/2배 이하라/.test(r.ver),true);
 const L1={lmode:2,Wm:1300,l0:600,l1:400,l2:73.846,l3:30.769,V:500,ta:.05,td:.15,hF:292.3};t('THK 예제 수명',km(await run('lm_life','',{C:65,...L1,ls:1450,fW:2})),44900,.005);t('THK 예제 안전',fs_(await run('lm_static','',{C0:91.7,...L1})),11.5,.005);
 // 볼나사: 제조사 검토서 (전조)
 const H={fmode:1,bpose:0,Mkg:400,V:300,ta:.1,mu:.005,fr:150},V={fmode:1,bpose:1,Mkg:80,V:300,ta:.1,fr:150},P1=o=>N(o.st.find(x=>/^P1 =/.test(x)).match(/= ([\d,]+)/)[1]);
 for(const[m,k,n,p]of[['BLK3232-7.2',3.81e7,615,18476],['BLK3636-7.2',9.36e7,689,29087],['BLK4040-3.6',3.44e7,765,44222]]){
  const pk=m==='BLK4040-3.6'?/전조/:0;if(pk){r=await run('bs_life',m,{...H,ls:2200,lb:2635,fW:1});t(m+' 고르라고 나옴',r.pick>1&&!r.st.length,true)}
  r=await run('bs_life',m,{...H,ls:2200,lb:2635,fW:1},pk);t(m+' 수명',bkm(r),k,.006);t(m+' 사용가능',!/사용 불가/.test(r.ver)&&/사용 가능/.test(r.ver),true);
  r=await run('bs_speed',m,{lb:2635,mount:2,V:.3});t(m+' 위험속도',N(r.st[0].match(/= ([\d,.]+)/)[1]),n,.002);r=await run('bs_axial',m,{...H,la:2635});t(m+' 좌굴',P1(r),p,.001);}
 r=await run('bs_life','BTK2510V-5.3',{...V,ls:1221,lb:1610,fW:1});t('BTK2510V 사용 불가',/^사용 불가/.test(r.ver)&&r.bad,true);
 r=await run('bs_life','BTK2510V-5.3',{...V,ls:1221,fW:1});t('장착거리 없으면 경고',/장착간 거리를 넣어야/.test(r.ver),true);
 r=await run('bs_life','BLK2525-7.2',{...V,ls:1221,lb:1610,fW:1});t('BLK2525 수명',bkm(r),2.81e5,.006);t('BLK2525 가능',/사용 가능/.test(r.ver),true);
 r=await run('bs_life','HBN5010V-7.5',{Fakg:4366.4,fW:2,mode:1,n:.066667,ls:250});t('HBN 수명시간',N(r.ver.match(/수명시간 ([\d,]+)/)[1]),14.54*8760,.002);
 r=await run('bs_axial','HBN5010V-7.5',{la:400,Fakg:5821.8});t('HBN Fp 안전율',N(r.ver.match(/Fp\/Fa = ([\d.]+)/)[1]),1.243,.003);t('HBN 좌굴 4685120',/4\.69×10/.test(r.st.join()),true);
 r=await run('bs_axial','HBN5010V-7.5',{la:400,Fakg:10197});t('HBN 100kN 사용 불가',/^사용 불가/.test(r.ver)&&r.bad,true);
 r=await run('bs_life','HBN5010V-7.5',{fmode:1,bpose:1,Mkg:8000,V:50,ta:.5,ls:500,lb:1000});t('HBN 과하중 수명 사용 불가',/^사용 불가/.test(r.ver),true);
 // 카탈로그 예제
 r=await run('bs_life','',{fmode:1,Mkg:80,V:1000,ta:.15,Ca:5.4,fW:2,mode:1,n:8,ls:1000,Ph:40});t('B15-77',N(r.ver.match(/수명시간 ([\d,]+)/)[1]),171000,.015);
 r=await run('bs_life','',{fmode:1,bpose:1,Mkg:50,V:300,ta:.2,fr:20,Ca:9.8,fW:2,mode:1,n:5,ls:600,Ph:10});t('B15-89',N(r.ver.match(/수명시간 ([\d,]+)/)[1]),65000,.01);
 r=await run('bs_axial','',{d1:12.5,la:700,C0a:25.2,fS:2});t('B15-86 좌굴',P1(r),9960,.002);
 r=await run('bs_axial','BLK2020-3.6',{la:1100,d1:17.5});if(!r.pick)t('B15-73 좌굴',P1(r),15500,.002);
 // 데이터: BNK 리드, MTF 이름, 틈새별 값
 for(const[m,l]of[['BNK1510-5.6',10],['BNK2020-3.6',20],['BNK0810-3',10]]){r=await run('bs_life',m,{});if(r.pick)await(await g.$('[data-dynpick]')).click();t(m+' 리드',N(await g.inputValue('#cf-Ph')),l)}
 r=await run('bs_life','BNK1010-1.5',{});t('BNK 틈새별 선택',r.pick,2);r=await run('bs_life','BNK1010-1.5',{},/2\.1 kN/);t('고른 값 적용',await g.inputValue('#cf-Ca')==='2.1'&&!r.pick,true);
 r=await run('bs_life','BLK3232-7.2',{});await g.fill('#cf-model','BNK1202-3RRG0+154LC5Y');await g.waitForTimeout(650);t('앞 형번 값 안 남음',await g.inputValue('#cf-Ca')!=='31.3'&&await g.inputValue('#cf-Ph')!=='32',true);
 r=await run('bs_life','MTF0601-3.7',{});t('MTF0601 Ca',N(await g.inputValue('#cf-Ca')),.7);
 for(const[id,m]of[['cf','CF10'],['rr','RB2008']]){r=await run(id,m,{});t(id+' 동작',r.st.length>2||r.pick>0,true)}
 t('화면 오류 없음',errs.length===0,true);if(errs.length)console.log(errs)}
console.log(`합격 ${ok} · 불합격 ${bad}`);await b.close();srv.close();process.exit(bad?1:0)})().catch(e=>{console.log('FAIL',e);process.exit(2)});
