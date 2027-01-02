/* Boxophone Bops — local game, shared Boxophone piano and input mappings. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const {Round,name,LOOKAHEAD}=window.BopsModel, songs=window.BopsSongs;
  const pitch=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
  const natural={KeyC:0,KeyD:2,KeyE:4,KeyF:5,KeyG:7,KeyA:9,KeyB:11};
  const accidental={Minus:-1,NumpadSubtract:-1,Equal:1,NumpadAdd:1};
  const engine=new window.BoxophoneAudio();
  const held=new Map(), active=new Set(), pointerNotes=new Map(), modifiers=new Map(), sustainSources=new Set();
  let octave=4, round=null, startAt=0, clock=null, pausedAt=null, phase='ready', midi=null, starting=false, launchId=0;
  let roundSpeed=1;
  let lastFeedback='', lastProgress=-1, lastTime='', lastScore=-1, lastStreak=-1, noteNodes=new Map();
  const world=window.BopsWorld?.createAdapter(window.BuildifulWorld);
  let pendingWorld=Promise.resolve(), worldBusy=false, worldRequest=0;
  function saveWorld(action,ok){
    const request=++worldRequest;
    worldBusy=true;$('worldStatus').textContent='Saving to your World…';
    pendingWorld=pendingWorld.then(()=>{
      if(!world)throw Error('Buildiful® World unavailable.');
      return action(world);
    }).then(result=>{
      if(request===worldRequest)$('worldStatus').textContent=result?ok:'No score saved';
    }).catch(()=>{
      if(request===worldRequest)$('worldStatus').textContent='World save unavailable';
    }).finally(()=>{if(request===worldRequest)worldBusy=false;});
    return pendingWorld;
  }
  $('worldLink').addEventListener('click',async event=>{
    if(!worldBusy||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    // Await the queued start/result write before same-tab navigation.
    do {await pendingWorld;} while(worldBusy);
    window.location.assign($('worldLink').href);
  });
  const track=event=>window.BuildifulAnalytics?.track(event);
  const selected=()=>songs.find(s=>s.id===$('song').value)||songs[0];
  const speed=()=>Number($('speed').value)||1;
  const elapsed=()=>Math.max(0,(pausedAt??performance.now())-startAt);
  const fmt=ms=>{const sec=Math.max(0,Math.ceil(ms/1000));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');};
  const offset=()=>[...modifiers.values()].at(-1)||0;
  function audioError(err){$('audioStatus').hidden=false;$('audioStatus').textContent=err?.message||'Audio unavailable.';}
  function audioSafe(fn){try{fn();}catch(err){audioError(err);}}
  function updateKeys(){
    const pressed=new Set([...held.values(),...active]);
    for(const key of $('keybed').querySelectorAll('[data-note]'))key.classList.toggle('active',pressed.has(Number(key.dataset.note)));
    $('flat').classList.toggle('active',offset()===-1);$('sharp').classList.toggle('active',offset()===1);
    $('sustain').setAttribute('aria-pressed',String(sustainSources.size>0));
  }
  function soundOn(note,velocity){
    active.add(note);
    const play=()=>{if(active.has(note))audioSafe(()=>engine.noteOn(note,velocity));};
    if(engine.ctx?.state==='running')play();else engine.unlock().then(play).catch(audioError);
  }
  function soundOff(note){active.delete(note);audioSafe(()=>engine.noteOff(note));}
  function noteOn(note,velocity,source){
    if(!Number.isInteger(note)||note<21||note>127||held.has(source))return;
    held.set(source,note);
    if(phase==='running'&&pausedAt===null)round.press(note,source,elapsed());
    if(!active.has(note))soundOn(note,velocity);
    else if([...held.values()].filter(n=>n===note).length===1)soundOn(note,velocity); // re-articulate a sustained note
    updateKeys();
  }
  function noteOff(source){
    if(!held.has(source))return;const n=held.get(source);held.delete(source);round?.release(source);
    if(![...held.values()].includes(n)&&!sustainSources.size)soundOff(n);
    updateKeys();
  }
  function sustain(source,on){
    if(on)sustainSources.add(source);else sustainSources.delete(source);
    if(!sustainSources.size)for(const n of [...active])if(![...held.values()].includes(n))soundOff(n);
    updateKeys();
  }
  function allOff(){
    held.clear();pointerNotes.clear();modifiers.clear();sustainSources.clear();active.clear();round?.releaseAll();audioSafe(()=>engine.allNotesOff());updateKeys();
  }
  function renderKeys(){
    const el=$('keybed');el.replaceChildren();const compact=matchMedia('(max-width:680px)').matches;
    const first=12*(octave+1), count=compact?13:25, whiteCount=compact?8:15;
    let wi=0;const whites=[],blacks=[];
    for(let i=0;i<count;i++){
      const n=first+i;if([1,3,6,8,10].includes(n%12)){const w=100/whiteCount*.62;blacks.push({n,x:wi*100/whiteCount-w/2,w,black:true});}
      else{whites.push({n,x:wi*100/whiteCount,w:100/whiteCount,black:false});wi++;}
    }
    for(const k of [...whites,...blacks]){
      const b=document.createElement('button');b.type='button';b.className='key '+(k.black?'black':'white');b.style.left=k.x+'%';b.style.width=k.w+'%';b.dataset.note=k.n;b.setAttribute('aria-label','Play '+name(k.n));
      b.textContent=k.black?pitch[k.n%12]:name(k.n);el.append(b);
    }
    $('octaveLabel').textContent='Octave '+octave;$('octaveDown').disabled=octave===1;$('octaveUp').disabled=octave===7;updateKeys();
  }
  function setOctave(n,analytics=true){
    n=Math.max(1,Math.min(7,n));if(n===octave)return;
    for(const pid of pointerNotes.keys())noteOff('pointer:'+pid);pointerNotes.clear();octave=n;renderKeys();if(analytics)track('keyboard_octave_change');
  }
  function bindKeys(){
    const bed=$('keybed');
    const point=(x,y)=>{const k=document.elementFromPoint(x,y)?.closest('[data-note]');return k&&bed.contains(k)?Number(k.dataset.note):null;};
    const move=(pid,n)=>{const prev=pointerNotes.get(pid);if(prev===n)return;noteOff('pointer:'+pid);pointerNotes.set(pid,n);if(n!==null)noteOn(n,105,'pointer:'+pid);};
    bed.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;const k=e.target.closest('[data-note]');if(!k)return;e.preventDefault();try{bed.setPointerCapture(e.pointerId);}catch{}move(e.pointerId,Number(k.dataset.note));});
    bed.addEventListener('pointermove',e=>{if(pointerNotes.has(e.pointerId)){e.preventDefault();move(e.pointerId,point(e.clientX,e.clientY));}});
    const up=e=>{if(pointerNotes.has(e.pointerId)){noteOff('pointer:'+e.pointerId);pointerNotes.delete(e.pointerId);}};
    for(const event of ['pointerup','pointercancel','lostpointercapture'])bed.addEventListener(event,up);
    document.addEventListener('keydown',e=>{
      if(e.target.closest?.('input,select,textarea,[contenteditable]')||document.querySelector('#analyticsConsentRoot [role=dialog]')||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
      if(Object.hasOwn(accidental,e.code)){e.preventDefault();if(!e.repeat){modifiers.set(e.code,accidental[e.code]);updateKeys();}return;}
      if(e.code==='Space'){
        if(e.target.closest?.('button:not(.key),a,summary'))return;
        e.preventDefault();if(!e.repeat)sustain('space',true);return;
      }
      if(e.code==='BracketLeft'||e.code==='BracketRight'){e.preventDefault();if(!e.repeat)setOctave(octave+(e.code==='BracketLeft'?-1:1));return;}
      const digit=/^(?:Digit|Numpad)([1-7])$/.exec(e.code);if(digit){e.preventDefault();if(!e.repeat)setOctave(+digit[1]);return;}
      if(Object.hasOwn(natural,e.code)){e.preventDefault();if(!e.repeat)noteOn(12*(octave+1)+natural[e.code]+offset(),105,'key:'+e.code);return;}
      if(e.code==='Enter'&&e.target.closest?.('.key')){e.preventDefault();if(!e.repeat)noteOn(Number(e.target.dataset.note),105,'key:Enter');}
    });
    document.addEventListener('keyup',e=>{
      if(Object.hasOwn(accidental,e.code)){modifiers.delete(e.code);updateKeys();}
      if(e.code==='Space')sustain('space',false);
      noteOff('key:'+e.code);
    });
    window.addEventListener('blur',allOff);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){allOff();if(phase==='running'&&pausedAt===null)pausedAt=performance.now();}
      else if(pausedAt!==null){startAt+=performance.now()-pausedAt;pausedAt=null;}
    });
    let compact=matchMedia('(max-width:680px)').matches;
    window.addEventListener('resize',()=>{const next=matchMedia('(max-width:680px)').matches;if(next!==compact){compact=next;for(const pid of pointerNotes.keys())noteOff('pointer:'+pid);pointerNotes.clear();renderKeys();}});
  }
  function setupMidi(){
    for(const id of ['lowOctave','highOctave']){for(let i=1;i<=6;i++)$(id).add(new Option('C'+i,i));$(id).value=id==='lowOctave'?'3':'5';}
    $('connectMidi').addEventListener('click',async()=>{
      try{
        await engine.unlock();if(midi?.access){midi.refresh();return;}
        midi=new window.BoxophoneMidiInputs({noteOn:(n,v,s)=>noteOn(n,v,'midi:'+s),noteOff:(_n,s)=>noteOff('midi:'+s),sustain:(v,s)=>sustain('midi-pedal:'+s,v),allOff,update:(inputs)=>{$('midiStatus').textContent=inputs.length?inputs.length+' connected':'No MIDI controllers found';$('connectMidi').textContent='Refresh MIDI';},getOctave:role=>Number($(role+'Octave').value),getSplit:()=>$('splitMidi').checked});
        await midi.connect();track('midi_connected');
      }catch(err){$('midiStatus').textContent=err.message||'MIDI unavailable';}
    });
    $('swapMidi').addEventListener('click',()=>midi?.swap());
  }
  function renderLanes(){
    for(let i=0;i<12;i++){const el=document.createElement('div');el.className='lane'+([1,3,6,8,10].includes(i)?' black-lane':'');const label=document.createElement('span');label.textContent=pitch[i];el.append(label);$('lanes').append(el);}
  }
  function clearFalling(){noteNodes.clear();$('falling').replaceChildren();}
  function renderNotes(t){
    if(t<round.countdownEnd)return;
    const lookahead=LOOKAHEAD, visible=new Set();
    for(const ev of round.events){
      const dt=ev.at-t;if(dt>lookahead||dt< -650)continue;
      visible.add(ev.id);let el=noteNodes.get(ev.id);
      if(!el){el=document.createElement('div');el.className='fall-note';el.textContent=name(ev.midi);el.style.left=((ev.midi%12+.5)/12*100)+'%';$('falling').append(el);noteNodes.set(ev.id,el);}
      el.style.top=(80-dt/lookahead*76)+'%';
      const cls='fall-note'+(ev.judgment?' '+ev.judgment:'');if(el.className!==cls)el.className=cls;
    }
    for(const [id,el] of noteNodes){if(!visible.has(id)){el.remove();noteNodes.delete(id);}}
  }
  function hud(t){
    if(lastScore!==round.score){lastScore=round.score;$('score').textContent=lastScore;}
    if(lastStreak!==round.streak){lastStreak=round.streak;$('streak').textContent=lastStreak;}
    const time=fmt(round.endAt-Math.max(t,round.leadIn));if(time!==lastTime){lastTime=time;$('time').textContent=time;}
    const progress=Math.floor(100*Math.max(0,Math.min(1,(t-round.leadIn)/(round.endAt-round.leadIn))));if(progress!==lastProgress){lastProgress=progress;$('progressFill').style.width=progress+'%';$('progress').setAttribute('aria-valuenow',String(progress));}
    const fb=round.feedback;let label='',type='';
    if(t<round.countdownEnd){type='countdown';label=String(Math.min(5,Math.max(1,Math.ceil((round.countdownEnd-t)/round.beatMs))));}
    else if(fb&&t-fb.at<850){type=fb.type;label={perfect:'PERFECT',late:'LATE',wrong:'WRONG NOTE',miss:'MISSED'}[type];}
    if(lastFeedback!==label){lastFeedback=label;$('feedback').textContent=label;$('feedback').dataset.type=type;}
  }
  function tick(){
    if(phase!=='running'||pausedAt!==null)return;
    const t=elapsed();round.tick(t);renderNotes(t);hud(t);if(round.finished)finish();
  }
  function stopClock(){clearInterval(clock);clock=null;pausedAt=null;}
  function controls(running){$('song').disabled=running;$('speed').disabled=running;$('start').hidden=running;$('stop').hidden=!running;}
  function ready(){
    launchId++;starting=false;stopClock();allOff();round=null;phase='ready';clearFalling();$('result').hidden=true;$('message').hidden=false;$('feedback').textContent='';$('score').textContent='100';$('streak').textContent='0';$('time').textContent=fmt(selected().totalBeats*60000/(selected().bpm*speed()));$('progressFill').style.width='0%';$('progress').setAttribute('aria-valuenow','0');controls(false);$('start').disabled=false;
  }
  async function start(retry=false){
    if(starting||phase==='running')return;starting=true;const id=++launchId;$('start').disabled=true;$('audioStatus').hidden=true;
    try{await engine.unlock();}catch(err){audioError(err);}
    if(id!==launchId)return;starting=false;$('start').disabled=false;allOff();stopClock();clearFalling();setOctave(4,false);
    roundSpeed=speed();round=new Round(selected(),roundSpeed);phase='running';startAt=performance.now();lastScore=-1;lastStreak=-1;lastTime='';lastFeedback='';lastProgress=-1;
    $('result').hidden=true;$('message').hidden=true;controls(true);document.activeElement?.blur();track(retry?'battle_retry':'battle_start');if(retry)track('battle_start');
    saveWorld(w=>w.start(),'Play recorded in your World');
    tick();clock=setInterval(tick,1000/30);
  }
  function finish(){
    if(phase!=='running')return;phase='result';stopClock();allOff();clearFalling();controls(false);$('feedback').textContent='';$('time').textContent='0:00';$('progressFill').style.width='100%';$('progress').setAttribute('aria-valuenow','100');$('resultScore').textContent=round.score;
    for(const key of ['perfect','late','miss','wrong'])$(key+'Count').textContent=round.stats[key];$('result').hidden=false;track('battle_complete');
    const completed=round,completedSpeed=roundSpeed;
    saveWorld(w=>w.complete(completed,completedSpeed),'Saved to your World');
  }
  for(const song of songs)$('song').add(new Option(song.title,song.id));
  $('song').addEventListener('change',ready);$('speed').addEventListener('change',ready);$('start').addEventListener('click',()=>start());$('stop').addEventListener('click',ready);$('retry').addEventListener('click',()=>start(true));$('choose').addEventListener('click',()=>{ready();$('song').focus();});
  $('octaveDown').addEventListener('click',()=>setOctave(octave-1));$('octaveUp').addEventListener('click',()=>setOctave(octave+1));$('sustain').addEventListener('click',()=>sustain('toggle',!sustainSources.has('toggle')));
  $('volume').addEventListener('input',()=>engine.setVolume(Number($('volume').value)/100));engine.setVolume(Number($('volume').value)/100);
  bindKeys();setupMidi();renderLanes();renderKeys();ready();
})();
