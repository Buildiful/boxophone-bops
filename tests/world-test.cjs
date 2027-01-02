const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
const source=p=>fs.readFileSync(path.join(root,p),'utf8');
const adapter=require('../js/world-progress.js');
function fixture(){
  const data=new Map(), storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
  const window={localStorage:storage};
  const ctx=vm.createContext({window,TextEncoder});
  for(const f of ['js/world-sdk.js','src/songs.js','src/round.js','js/world-progress.js'])vm.runInContext(source(f),ctx);
  // Create payloads in the same JS realm as the SDK (which validates plain objects).
  return {window,ctx,storage,run:code=>vm.runInContext(code,ctx)};
}
function completed(song='twinkle',speed=1,mode='perfect'){
  const f=fixture();
  f.ctx.songId=song;f.ctx.speed=speed;f.ctx.mode=mode;
  return f.run(`(()=>{
    const r=new window.BopsModel.Round(window.BopsSongs.find(s=>s.id===songId),speed);
    if(mode!=='empty')for(const [i,e] of r.events.entries()){
      if(mode==='partial'&&i>0)break;
      if(mode==='late'&&i===0){r.press(e.midi,'test',e.at+250);}
      else r.press(e.midi,'test',e.at);
      r.release('test');
    }
    r.tick(r.endAt+1000);return r;
  })()`);
}
test('start is record-only, no page-view save',async()=>{
  const f=fixture();
  assert.equal(f.window.BuildifulWorld.readWorld(),null);
  await f.run('window.BopsWorld.createAdapter(window.BuildifulWorld).start()');
  const w=f.window.BuildifulWorld.readWorld(),v=w.games['boxophone-bops'].versions['1.0.2'];
  assert.ok(w.firstPlayedAt);assert.equal(Object.keys(v.scores).length,0);assert.equal(Object.keys(v.achievements).length,0);
});
test('good performances retain per-song and per-speed score definitions',()=>{
  const r=completed(), a=adapter.completedEntry(r,1), b=adapter.completedEntry(completed('twinkle',1.3),1.3), c=adapter.completedEntry(completed('mary',1),1);
  assert.equal(a.scores[0].value,100);
  assert.equal(a.scores[0].id,'score-twinkle-normal');assert.equal(b.scores[0].id,'score-twinkle-fast');assert.equal(c.scores[0].id,'score-mary-normal');
  assert.equal(a.scores[1].value,r.events.length);
  assert.ok(a.achievements.some(a=>a.id==='perfect-normal'));
  assert.ok(b.achievements.some(a=>a.id==='perfect-fast'));
  assert.ok(!a.achievements.some(a=>a.id==='perfect-fast'));
});
test('full melody late hit earns full but not perfect',()=>{
  const e=adapter.completedEntry(completed('twinkle',1,'late'),1);
  assert.ok(e.achievements.some(a=>a.id==='full-twinkle'));
  assert.ok(!e.achievements.some(a=>a.id==='perfect-performance'));
});
test('partial played performance earns no full or perfect achievement',()=>{
  const e=adapter.completedEntry(completed('twinkle',1,'partial'),1);
  assert.deepEqual(e.achievements.map(a=>a.id),['first-performance']);
});
test('empty performance earns no score or achievement',()=>assert.equal(adapter.completedEntry(completed('twinkle',1,'empty'),1),null));
test('abandoned and invalid result rejection',()=>{
  const r=completed();r.finished=false;assert.throws(()=>adapter.completedEntry(r,1),/Unfinished/);
  r.finished=true;assert.throws(()=>adapter.completedEntry(r,0.5),/Invalid/);
  r.stats.miss=-1;assert.throws(()=>adapter.completedEntry(r,1),/Invalid/);
});
test('wrong note prevents perfect achievement even if all notes hit',()=>{
  const r=completed();r.stats.wrong=1;
  const e=adapter.completedEntry(r,1);
  assert.ok(e.achievements.some(a=>a.id==='full-twinkle'));assert.ok(!e.achievements.some(a=>a.id==='perfect-performance'));
});
test('all 12 supplied charts and 3 speeds have safe unique score IDs',()=>{
  const f=fixture(), ids=new Set();
  for(const song of f.window.BopsSongs)for(const speed of [.7,1,1.3]){
    const e=adapter.completedEntry(completed(song.id,speed),speed);
    assert.ok(!ids.has(e.scores[0].id));ids.add(e.scores[0].id);assert.equal(e.scores[0].value,100);
  }
  assert.equal(ids.size,36);
});
test('SDK retains better results and achievements across worse runs, export and merge',async()=>{
  const f=fixture();
  await f.run(`(async()=>{
    const W=window.BuildifulWorld,A=window.BopsWorld.createAdapter(W);
    const song=window.BopsSongs[0], play=(s,perfect)=>{
      const r=new window.BopsModel.Round(song,s);
      for(const e of r.events){r.press(e.midi,'test',e.at);r.release('test');if(!perfect)break;}
      r.tick(r.endAt+1000);return r;
    };
    await A.start();await A.complete(play(1,true),1);await A.complete(play(1,false),1);
    const backup=W.parse(W.serialize(W.readWorld()));
    await W.importWorld(backup,'merge');
    await A.complete(play(1.3,true),1.3);
    await W.recordProgress({gameId:'another-game',title:'Another Game',version:'1.0.0'});
    await W.recordProgress({gameId:'boxophone-bops',title:'Boxophone Bops',version:'1.0.1'});
    await W.importWorld(backup,'merge');
  })()`);
  const w=f.window.BuildifulWorld.readWorld(),g=w.games['boxophone-bops'],v=g.versions['1.0.2'];
  assert.equal(v.scores['score-twinkle-normal'].value,100);
  assert.equal(v.scores['score-twinkle-fast'].value,100);assert.ok(v.achievements['perfect-performance']);assert.ok(g.versions['1.0.1']);assert.ok(w.games['another-game']);
  assert.ok(w.firstPlayedAt);
});
test('replacing World does not resurrect previous performance records',async()=>{
  const f=fixture();
  await f.run(`(async()=>{
    const W=window.BuildifulWorld,A=window.BopsWorld.createAdapter(W),r=new window.BopsModel.Round(window.BopsSongs[0]);
    for(const e of r.events){r.press(e.midi,'test',e.at);r.release('test');}r.tick(r.endAt+1000);
    await A.complete(r,1);await W.importWorld(W.createWorld('New'),'replace');await A.start();
  })()`);
  const w=f.window.BuildifulWorld.readWorld(),v=w.games['boxophone-bops'].versions['1.0.2'];
  assert.equal(w.player.name,'New');assert.equal(Object.keys(v.scores).length,0);
});
test('missing SDK rejects without blocking subsequent standalone play',async()=>assert.rejects(adapter.createAdapter(null).start(),/unavailable/));
test('storage failure is surfaced and queue recovers',async()=>{
  const f=fixture();const original=f.storage.setItem;f.storage.setItem=()=>{throw Error('quota');};
  f.run('window.testAdapter=window.BopsWorld.createAdapter(window.BuildifulWorld)');
  await assert.rejects(f.run('window.testAdapter.start()'),/quota/);
  f.storage.setItem=original;await f.run('window.testAdapter.start()');assert.ok(f.window.BuildifulWorld.readWorld());
});
test('write queue preserves start-before-result even on delayed storage',async()=>{
  const writes=[];
  let release;
  const wait=new Promise(r=>{release=r;});
  const a=adapter.createAdapter({recordProgress:async e=>{
    writes.push(e);if(writes.length===1)await wait;return e;
  }});
  const started=a.start(), result=a.complete(completed(),1);
  await Promise.resolve();assert.equal(writes.length,1);
  assert.equal(writes[0].scores,undefined);
  release();await Promise.all([started,result]);
  assert.equal(writes.length,2);assert.equal(writes[1].scores[0].value,100);
});
test('malformed storage is not overwritten and standalone save can recover',async()=>{
  const f=fixture();f.storage.setItem(f.window.BuildifulWorld.KEY,'{bad');
  await assert.rejects(f.run('window.BopsWorld.createAdapter(window.BuildifulWorld).start()'));
  assert.equal(f.storage.getItem(f.window.BuildifulWorld.KEY),'{bad');
  f.storage.removeItem(f.window.BuildifulWorld.KEY);
  await f.run('window.BopsWorld.createAdapter(window.BuildifulWorld).start()');
  assert.ok(f.window.BuildifulWorld.readWorld());
});
