'use strict';
(() => {
 const {server,host,brokers}=globalThis.quizConfig;
 const txt=s=>new TextEncoder().encode(s);
 const encode=b=>btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
 const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const random=n=>encode(nacl.randomBytes(n));
 const keys=nacl.box.keyPair(), remote=decode(server), peer=encode(keys.publicKey);
 const root='pankov/v3/'+server+'/', box=root+peer;
 const active=new Set(), pending=new Map(), prefix='pk3:'+server;
 let boot='',offset=0, session='', version=0, prompted=0;
 try{session=sessionStorage.getItem(prefix)||localStorage.getItem(prefix)||''}catch{}
 function save(t,role){
   session=t||'';
   try{
     sessionStorage.removeItem(prefix);
     if(role!=='host')localStorage.removeItem(prefix);
     if(session)(role==='host'?sessionStorage:localStorage).setItem(prefix,session);
   }catch{}
 }
 function send(p){
   for(const conn of active)if(conn.connected)conn.publish(root+'in',p.raw,{qos:0,retain:false});
 }
 function receive(topic,buffer){
   if(topic!==box||buffer.length>16000)return;
   try{
     const [iv,body]=new TextDecoder().decode(buffer).split('.');
     const bytes=nacl.box.open(decode(body),decode(iv),remote,keys.secretKey);
     if(!bytes)return;
     const r=JSON.parse(new TextDecoder().decode(bytes));
     if(r.kind==='change'){
        if(r.boot===boot&&r.version>version&&r.version>prompted){
           prompted=r.version;
           globalThis.dispatchEvent(new Event('quiz-update'));
        }
        return;
     }
     if(r.kind!=='response')return;
     const p=pending.get(r.id);
     if(!p)return;
     if(r.boot!==boot){version=0;prompted=0}
     boot=r.boot;offset=r.now-Date.now();
     if(r.data.version)version=Math.max(version,r.data.version);
     p.finish(r);
   }catch{}
 }
 for(const url of brokers){
   const conn=mqtt.connect(url,{clientId:'pk-'+random(9),timerVariant:'native',connectTimeout:9000,keepalive:25,reconnectPeriod:2300,queueQoSZero:false,clean:true,resubscribe:false});
   conn.on('error',()=>{});
   conn.on('close',()=>active.delete(conn));
   conn.on('message',receive);
   conn.on('connect',()=>conn.subscribe(box,{qos:0},(e,g)=>{
     if(e||g?.[0]?.qos!==0)return;
     active.add(conn);
     for(const p of pending.values())send(p);
   }));
 }
 function transact(action,payload,signal,signingKey){
   if(signal.aborted)return Promise.reject(new Error('timeout'));
   const id=random(16),time=Date.now()+offset;
   const body={kind:'request',id,boot,time,action,payload,session};
   if(signingKey)body.proof=encode(nacl.sign.detached(txt([server,boot,peer,id,time].join('.')),signingKey));
   const nonce=nacl.randomBytes(24);
   const raw=[peer,encode(nonce),encode(nacl.box(txt(JSON.stringify(body)),nonce,remote,keys.secretKey))].join('.');
   return new Promise((resolve,reject)=>{
     const clear=()=>{pending.delete(id);clearInterval(retry);signal.removeEventListener('abort',cancel)};
     const cancel=()=>{clear();reject(new Error('timeout'))};
     const p={raw,finish(r){clear();resolve(r)}};
     const retry=setInterval(()=>send(p),1900);
     signal.addEventListener('abort',cancel,{once:true});
     pending.set(id,p);send(p);
   });
 }
 globalThis.quizFetch=async function(path,options){
   const action=path.split('/').pop(),signal=options.signal;
   let payload=JSON.parse(options.body||'{}'),signingKey;
   if(action==='host'){
     try{
       const pair=nacl.sign.keyPair.fromSeed(decode(payload.key.trim()));
       if(encode(pair.publicKey)!==host)throw Error();
       signingKey=pair.secretKey;payload={};
     }catch{return {ok:false,json:async()=>({error:'Неверный ключ ведущего.'})}}
   }
   if(!boot)await transact('hello',{},signal);
   let r=await transact(action,payload,signal,signingKey);
   if(r.status===428)r=await transact(action,payload,signal,signingKey);
   if(signingKey)signingKey.fill(0);
   if(r.session!==undefined)save(r.session,r.data.role);
   return {ok:r.status===200,json:async()=>r.data};
 };
})();

