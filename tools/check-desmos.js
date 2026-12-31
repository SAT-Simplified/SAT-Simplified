/* Checks every Desmos method (js/desmos.js, js/desmos-hand.js) against the answer keys. Run it after touching either file, the generator or a math question:
     node tools/check-desmos.js 200
   "not in text" lines for answers with π (and rounded ones) are fine; anything else is a real mistake. */
const fs=require('fs'),vm=require('vm');const R=require('path').join(__dirname,'..')+'/';
const ctx={window:{},console,document:{}};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(R+'js/core.js','utf8'),ctx);vm.runInContext(fs.readFileSync(R+'js/desmos.js','utf8'),ctx);
vm.runInContext(fs.readFileSync(R+'js/desmos-hand.js','utf8'),ctx);
const S=ctx.window.SAT,D=ctx.window.Desmos,{tree,val,toLatex,tools}=D;
const near=(a,b,t=1e-6)=>Math.abs(a-b)<=t*Math.max(1,Math.abs(a),Math.abs(b));
const calls=new Set('fghpqN'.split(''));
function lines(m){const o=[];for(const s of m.s)if(s&&s.t)o.push(...s.t);return o;}
function env0(L){const env={};const T=L.map(l=>{try{return tree(l)}catch(e){throw Error('PARSE '+l+' :: '+e.message)}});
 for(const t of T){if(t.k==='rel'&&t.ops[0]==='='&&t.ops.length===1){const l=t.a[0];if(l.k==='call')env['@'+l.f]=t.a[1];else if(l.k==='v'&&l.v!=='x'&&l.v!=='y'){try{env[l.v]=val(t.a[1],env)}catch(e){}}}}return{env,T};}
const diff=(t,env)=>val(t.a[0],env)-val(t.a[1],env);
const yOf=(t)=>t.k==='cond'?yOf(t.a):t.k==='rel'?t.a[1]:t;
function check(q,m){const err=[];const L=lines(m);const{env,T}=env0(L);const kv=tools.numOf(tools.keyText(q));
 L.forEach(l=>{const x=toLatex(l);if(/undefined|NaN/.test(x))err.push('latex '+x)});
 for(const c of m.c||[]){const E=Object.assign({},env,c.env||{});
  if(c.v!=null){const t=T[c.v];const g=val(t.k==='rel'?t.a[1]:t,E);if(!near(g,c.e,1e-4))err.push(`value ${L[c.v]} = ${g}, said ${c.e}`);if(c.notin&&c.notin.some(z=>near(z,g)))err.push('is in list');}
  if(c.s!=null){const t=T[c.s];c.x.forEach((x,i)=>{const d=diff(t,Object.assign({},E,{x,y:c.y?c.y[i]:0}));if(!(Math.abs(d)<1e-6*(1+Math.abs(val(t.a[1],Object.assign({},E,{x,y:c.y?c.y[i]:0}))))))err.push(`not a solution: ${L[c.s]} at ${x},${c.y&&c.y[i]} d=${d}`)});}
  if(c.t!=null){const t=T[c.t];if(!t.ops||t.ops[0]!=='~')err.push('no ~');const ee=Object.assign({},E,c.e);const xs=c.list?[1,2,3.5,7]:[null];for(const x of xs){if(x!=null)ee.x_1=x;const d=diff(t,ee);if(!(Math.abs(d)<1e-6*(1+Math.abs(val(t.a[1],ee)))))err.push(`~ off: ${L[c.t]} with ${JSON.stringify(c.e)} d=${d}`);}}
  if(c.m){const[a,b]=c.m.map(s=>yOf(tree(s)));for(const x of c.dom?[1.3,2.2,3.7]:[1.3,-2.2,3.7,.4]){if(!near(val(a,{x}),val(b,{x})))err.push('graphs differ '+c.m);}
    if(q.c){const same=q.c.filter(ch=>{try{const t=yOf(tree('y='+tools.fromTex(ch.replace(/\$/g,''))));return[1.3,2.2,3.7].every(x=>near(val(a,{x}),val(t,{x})))}catch(e){return false}});if(same.length>1)err.push('several choices match');}}
  if(c.ext!=null){const g=x=>{const y=yOf(T[c.ext]);return val(y,Object.assign({},E,{x}))};const x0=c.at?c.at[0]:c.atx;const y0=g(x0);if(c.at&&!near(y0,c.at[1]))err.push(`ext y ${y0} vs ${c.at}`);const l=g(x0-.01),r=g(x0+.01);if(!((l>y0&&r>y0)||(l<y0&&r<y0)))err.push('not a turning point');if(c.kind==='max'&&l>y0)err.push('min not max');if(c.kind==='min'&&l<y0)err.push('max not min');}
  if(c.end!=null){if(!near(val(yOf(T[c.end]),{x:c.x}),c.e))err.push('end');}
  if(c.z!=null){const f=yOf(T[c.z]);c.yes.forEach(x=>{if(Math.abs(val(f,{x}))>1e-6)err.push('zero '+x)});c.no.forEach(x=>{if(Math.abs(val(f,{x}))<1e-6)err.push('nonzero '+x)});}
  if(c.q!=null){const t=T[c.q];const ok=x=>{const d=diff(t,{x});return{'<':d<-1e-12,'>':d>1e-12,'<=':d<=1e-12,'>=':d>=-1e-12}[t.ops[0]]};c.yes.forEach(x=>{if(!ok(x))err.push('ineq should hold '+x)});c.no.forEach(x=>{if(ok(x))err.push('ineq should fail '+x)});}
  if(c.reg){const f=c.reg===1?x=>c.e[0]*x+c.e[1]:x=>c.e[0]*x*x+c.e[1]*x+c.e[2];c.pts.forEach(p=>{if(!near(f(p[0]),p[1]))err.push('reg '+p)});}
  if(c.circ){c.pts.forEach(p=>{if(!near((p[0]-c.e[0])**2+(p[1]-c.e[1])**2,c.e[2]**2))err.push('circ')});}
  if(c.on!=null){const pt=T[c.pt];for(const a of c.a){const x=val(pt.a,{a}),y=val(pt.b,{a});if(Math.abs(diff(T[c.on],{x,y}))>1e-6)err.push('off line');}}
  if(c.cnt){const f=x=>val(tree(c.l[0]),{x})-val(tree(c.l[1]),{x});const k=near(f(0),0)&&near(f(1),0)?'inf':near(f(0),f(1))?'none':'one';if(k!==c.cnt)err.push('count');}
 }
 // the key itself must appear in the text (numbers only)
 const txt=m.s.map(s=>typeof s==='string'?s:s.x+' '+(s.t||[]).join(' ')).join(' ').replace(/<\/?[bi]>/g,'').replace(/−/g,'-');
 if(isFinite(kv)&&(m.k==='go'||m.k==='calc')){const nums=(txt.match(/-?\d+(?:\.\d+)?(?:\/\d+)?/g)||[]).map(z=>{const[a,b]=z.split('/');return b?a/b:+a});if(!nums.some(z=>Math.abs(z-kv)<6e-5||Math.abs(Math.abs(z)-Math.abs(kv))<6e-5||Math.abs(Math.round(z)-kv)<1e-9))err.push('key '+kv+' not in text');}
 if(/undefined|NaN|\[object|null/.test(txt))err.push('bad text');
 return err;}
{let n=0,bad=0;const cnt={};
 for(const t of S.GEN.templates){const F=D.GEN[t.id];if(!F){console.log('MISSING',t.id);continue}let shown=0;const N=+process.argv[2]||60;for(let s=1;s<=N;s++){const g=S.GEN.make(t.id,s);if(!g)continue;const q={id:g.id,q:g.prompt,p:g.passage||'',c:g.choices||null,a:g.answer,gen:true};n++;let e;try{const m=F(g._p,q,tools.maths(g.prompt),tools.numOf(tools.keyText(q)));e=check(q,m);if(s===1)cnt[m.k]=(cnt[m.k]||0)+1;}catch(x){e=['THROW '+x.message]}
  if(e.length){bad++;if(shown++<2)console.log(t.id,s,e.slice(0,3).join(' | '),'::',g.prompt.replace(/<fig>.*?<\/fig>/g,'').slice(0,150),'=>',tools.keyText(q));}}}
 console.log('generated',n,'bad',bad,cnt);
}
{
const b=JSON.parse(fs.readFileSync(R+'data/bank.json'));
const Q=b.math.concat(...Object.values(b.mocks).flatMap(m=>[m.m1,m.m2]));
const cnt={};let bad=0;const ids=new Set(Q.map(q=>q.id));
for(const id of Object.keys(D.HAND))if(!ids.has(id))console.log('EXTRA',id);
for(const q0 of Q){const q=Object.assign({},q0,{s:'Math'});if(!D.HAND[q.id]){console.log('MISSING',q.id);bad++;continue}
 let e=[];try{const m=D.HAND[q.id](q,tools.maths(q.q),tools.numOf(tools.keyText(q)));cnt[m.k]=(cnt[m.k]||0)+1;e=check(q,m);
  for(const c of m.c||[]){if(c.slope){const L=lines(m).map(l=>tree(l));const env={};L.forEach(t=>{if(t.k==='rel'&&t.a[0].k==='v'&&t.a[0].v==='k')env.k=val(t.a[1])});const s=c.slope.map(i=>{const f=(x,y)=>val(L[i].a[0],{...env,x,y})-val(L[i].a[1],{...env,x,y});return [f(1,0)-f(0,0),f(0,1)-f(0,0),f(0,0)]});if(Math.abs(s[0][0]*s[1][1]-s[0][1]*s[1][0])>1e-9)e.push('not parallel');if(Math.abs(s[0][0]*s[1][2]-s[0][2]*s[1][0])<1e-9)e.push('same line');}
   if(c.inside){const f=(x,y)=>val(tree(c.inside[0]),{x,y});if(!(f(...c.yes)<c.inside[1]))e.push('not inside');c.no.forEach(p=>{if(f(...p)<c.inside[1])e.push('inside '+p)});}
   if(c.sign){let n=0,p=null;for(let x=-10;x<10;x+=.01){const s=Math.sign(val(tree(c.sign[0]),{x}));if(p!=null&&s!==p&&s)n++;if(s)p=s;}if(n!==c.roots)e.push('roots '+n);}}
  if((m.k==='go'||m.k==='calc')&&!(m.c||[]).length)e.push('NO CHECK');
 }catch(x){e=['THROW '+x.message]}
 if(e.length){bad++;console.log(q.id,e.slice(0,3).join(' | '),'=>',tools.keyText(q));}}
console.log('hand',Q.length,'bad',bad,cnt);
}
