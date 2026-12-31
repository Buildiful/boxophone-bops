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
const window={BoxophoneAudio:TestAudio,addEventListener(){}};
const ctx={window,document,Option,matchMedia:()=>({matches:false}),performance:{now:()=>now},setInterval(fn){timer=fn;return 1;},clearInterval(){timer=null;}};
for(const f of ['songs.js','round.js','app.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src',f),'utf8'),ctx);
(async()=>{
  assert.equal(get('song').children.length,12);
  get('song').value='auld-lang-syne';
  get('song').events.change();
  assert.equal(get('time').textContent,'0:51');
  await get('start').events.click();
  assert.equal(get('feedback').textContent,'5');
  const song=window.BopsSongs.find(s=>s.id==='auld-lang-syne'),model=new window.BopsModel.Round(song);
  const checked=new Set();
  for(const ev of model.events){
    now=ev.at-model.beatMs*.05;timer();
    const want=window.BopsModel.name(ev.midi);
    assert.ok(get('falling').children.some(el=>el.textContent===want),'visible label: '+want);
    checked.add(want);
    if(ev.beat===40){
      now=ev.at;timer();
      assert.ok(get('falling').children.some(el=>el.textContent==='D5'&&el.style.top==='80%'),'corrected refrain D5 reaches the hit line');
    }
  }
  assert.ok(checked.has('A4')&&!checked.has('A5'));
  now=model.endAt+1000;timer();assert.equal(get('result').hidden,false);
  assert.equal(get('missCount').textContent,song.notes.length);
  get('choose').events.click();
  const key=code=>({code,target:new Element(),preventDefault(){}});
  document.events.keydown(key('KeyA'));document.events.keyup(key('KeyA'));
  document.events.keydown(key('Digit5'));
  document.events.keydown(key('KeyA'));document.events.keyup(key('KeyA'));
  assert.equal(get('octaveLabel').textContent,'Octave 5');
  assert.deepEqual(notesPlayed.slice(-2),[69,81],'computer keyboard plays the requested A octave');
  console.log('PASS: app integration, 12 songs, falling-note labels, 57-note completion, A4/A5 keyboard mapping.');
})().catch(err=>{console.error(err);process.exitCode=1;});
