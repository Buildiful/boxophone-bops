/* Integration smoke test: run real app and game scripts with a minimal DOM
 * and controlled clock. This is not a real browser or physical MIDI test. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
class Element{
  constructor(tag='div'){this.tag=tag;this.children=[];this.dataset={};this.style={};this.events={};this.hidden=false;this.textContent='';this.value='';this.className='';this.classList={toggle(){}};}
  append(...nodes){for(const n of nodes){this.children.push(n);n.parent=this;}}
  add(node){this.append(node);if(!this.value)this.value=node.value;}
  replaceChildren(){this.children=[];}
  remove(){this.parent.children=this.parent.children.filter(n=>n!==this);}
  addEventListener(type,fn){this.events[type]=fn;}
  setAttribute(){}
  querySelectorAll(){return this.children.filter(x=>x.dataset.note!==undefined);}
  contains(el){return this.children.includes(el);}
  blur(){}
  focus(){}
}
const ids=new Map();
function get(id){if(!ids.has(id))ids.set(id,new Element());return ids.get(id);}
const document={getElementById:get,createElement:tag=>new Element(tag),events:{},addEventListener(type,fn){this.events[type]=fn;},querySelector(){return null;},activeElement:new Element(),hidden:false};
get('speed').value='1';get('volume').value='85';
class Option extends Element{constructor(t,v){super('option');this.textContent=t;this.value=v;}}
const notesPlayed=[];
class TestAudio{
  constructor(){this.ctx={state:'running'};}
  async unlock(){}
  noteOn(note){notesPlayed.push(note);}
  noteOff(){}
  allNotesOff(){}
  setVolume(){}
}
let now=0,timer;
const storage=new Map();
let failStorage=false;
const window={BoxophoneAudio:TestAudio,addEventListener(){},localStorage:{
  getItem:k=>storage.get(k)??null,setItem:(k,v)=>{if(failStorage)throw Error('quota');storage.set(k,String(v));}
}};

const ctx=vm.createContext({window,document,Option,TextEncoder,matchMedia:()=>({matches:false}),performance:{now:()=>now},setInterval(fn){timer=fn;return 1;},clearInterval(){timer=null;}});
for(const f of ['js/world-sdk.js','js/world-progress.js','src/songs.js','src/round.js','src/app.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx);
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const progress=()=>window.BuildifulWorld.getGameProgress('boxophone-bops','1.0.2');
const key=code=>({code,target:new Element(),preventDefault(){}});
const tap=code=>{document.events.keydown(key(code));document.events.keyup(key(code));};

(async()=>{
  assert.equal(window.BuildifulWorld.readWorld(),null,'page view does not create a World');
  await get('start').events.click();await settle();
  assert.ok(window.BuildifulWorld.readWorld().firstPlayedAt);
  assert.equal(get('worldStatus').textContent,'Play recorded in your World');
  get('stop').events.click();await settle();
  assert.equal(Object.keys(progress().achievements).length,0,'abandon awards nothing');
  assert.equal(Object.keys(progress().scores).length,0);
  const song=window.BopsSongs[0], round=new window.BopsModel.Round(song);
  now=100;await get('start').events.click();const idleAt=now;
  now=idleAt+round.endAt+1000;timer();await settle();
  assert.equal(get('result').hidden,false);
  assert.equal(get('worldStatus').textContent,'No score saved');
  assert.equal(Object.keys(progress().scores).length,0,'unattended chart earns no score');
  now+=100;await get('retry').events.click();const startAt=now;
  const naturals={0:'KeyC',2:'KeyD',4:'KeyE',5:'KeyF',7:'KeyG',9:'KeyA',11:'KeyB'};
  for(const ev of round.events){
    now=startAt+ev.at;timer();
    const octave=Math.floor(ev.midi/12)-1;
    tap('Digit'+octave);
    const pc=ev.midi%12;
    if(naturals[pc])tap(naturals[pc]);
    else{document.events.keydown(key('Equal'));tap(naturals[pc-1]);document.events.keyup(key('Equal'));}
  }
  now=startAt+round.endAt+1000;timer();await settle();
  assert.equal(get('resultScore').textContent,100);
  assert.equal(get('worldStatus').textContent,'Saved to your World');
  let v=progress();assert.equal(v.scores['score-'+song.id+'-normal'].value,100);
  assert.ok(v.achievements['perfect-performance']);
  assert.ok(v.achievements['full-'+song.id]);
  assert.equal(v.scores['streak-normal'].value,round.events.length);
  failStorage=true;now+=100;await get('retry').events.click();await settle();
  assert.equal(get('worldStatus').textContent,'World save unavailable');
  assert.ok(timer,'game still runs after storage failure');
  get('stop').events.click();failStorage=false;now+=100;
  await get('start').events.click();await settle();
  assert.equal(get('worldStatus').textContent,'Play recorded in your World');
  get('stop').events.click();
  assert.equal(progress().scores['score-'+song.id+'-normal'].value,100);
  console.log('PASS: actual app with shared SDK: visit, start, abandon, unattended finish, perfect keyboard performance, save failure and recovery.');
})().catch(err=>{console.error(err);process.exitCode=1;});
