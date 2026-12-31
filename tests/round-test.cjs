const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const path=require('node:path');
const context={window:{}};for(const f of ['songs.js','round.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src',f),'utf8'),context);
const {BopsSongs:songs,BopsModel:{Round,name,PERFECT,LATE,LOOKAHEAD}}=context.window;
assert.equal(songs.length,12);assert.equal(new Set(songs.map(s=>s.id)).size,12);
for(const song of songs){
  assert.ok(song.notes.length>10);assert.ok(song.notes.every(n=>n.midi>=60&&n.midi<=74));
  for(const speed of [.7,1,1.3]){
    const game=new Round(song,speed);
    assert.equal(game.countdownEnd,5*game.beatMs);
    assert.equal(game.leadIn,game.countdownEnd+LOOKAHEAD);
    assert.ok(Math.abs(game.events[0].at-LOOKAHEAD-game.countdownEnd)<1e-8);
    game.tick(game.countdownEnd);assert.equal(game.index,0);assert.equal(game.score,100);
    for(const ev of game.events){game.press(ev.midi,'test',ev.at);game.release('test');game.tick(ev.at+10);}
    game.tick(game.endAt+LATE+1);assert.equal(game.finished,true,song.id);assert.equal(game.score,100);assert.equal(game.stats.perfect,song.notes.length);
  }
}
const auld=songs.find(s=>s.id==='auld-lang-syne');
assert.ok(auld);
assert.equal(auld.title,'Auld Lang Syne');
assert.equal(auld.totalBeats,64,'one complete verse and refrain');
assert.equal(auld.notes[0].midi,60);
assert.equal(auld.notes.at(-1).midi,65);
assert.equal(auld.notes.at(-1).beat+auld.notes.at(-1).beats,auld.totalBeats);
assert.ok(auld.notes.every(n=>[0,2,5,7,9].includes(n.midi%12)));
assert.ok(auld.notes.some(n=>n.midi===74),'includes upper D5');
// Upper melody of the preferred F-major 4/4 score supplied by the
// maintainer, in quarter-note units. The four systems are grouped here
// independently, with MIDI pitches and durations checked for every note.
const preferredF=[
  [60,1],
  [65,1.5],[65,.5],[65,1],[69,1],
  [67,1.5],[65,.5],[67,1],[69,1],
  [65,1.5],[65,.5],[69,1],[72,1],
  [74,3],
  [74,1],
  [72,1.5],[69,.5],[69,1],[65,1],
  [67,1.5],[65,.5],[67,1],[69,1],
  [65,1.5],[62,.5],[62,1],[60,1],
  [65,3],
  [74,1],
  [72,1.5],[69,.5],[69,1],[65,1],
  [67,1.5],[65,.5],[67,1],[74,1],
  [72,1.5],[69,.5],[69,1],[72,1],
  [74,3],
  [74,1],
  [72,1.5],[69,.5],[69,1],[65,1],
  [67,1.5],[65,.5],[67,1],[69,.5],[67,.5],
  [65,1.5],[62,.5],[62,1],[60,1],
  [65,3]
];
let expectedBeat=0;
assert.equal(auld.notes.length,57);
assert.equal(auld.notes.length,preferredF.length);
for(const [i,[midi,beats]] of preferredF.entries()){
  const actual=auld.notes[i];
  assert.equal(actual.midi,midi,'Auld Lang Syne: pitch at note '+(i+1));
  assert.equal(actual.beats,beats,'Auld Lang Syne: duration at note '+(i+1));
  assert.equal(actual.beat,expectedBeat,'Auld Lang Syne: onset at note '+(i+1));
  expectedBeat+=beats;
}
assert.equal(auld.notes.find(n=>n.beat===40).midi,74,'refrain: second For must be D5');
assert.equal(auld.notes.find(n=>n.beat===56).midi,69,'final For starts A4');
assert.equal(auld.notes.find(n=>n.beat===56.5).midi,67,'final For descends to G4');
assert.equal(expectedBeat,auld.totalBeats);
assert.equal(Math.min(...auld.notes.map(n=>n.midi)),60);
assert.equal(Math.max(...auld.notes.map(n=>n.midi)),74);
assert.equal(name(69),'A4');assert.equal(name(81),'A5');
const aRound=new Round(auld);
assert.equal(aRound.events.find(n=>n.midi===69).midi,69,'game retains the chart octave');
assert.equal(aRound.events.find(n=>n.beat===40).midi,74,'falling-note event must retain the corrected D5');
assert.ok(!aRound.events.some(n=>n.midi===81),'A5 is not in the F-major score');
console.log('Auld Lang Syne:',auld.notes.length,'notes,',auld.totalBeats,'beats,',Math.round(auld.totalBeats*60/auld.bpm),'seconds at normal speed');
let game=new Round(songs[0]);let a=game.events[0],b=game.events[1];
game.press(a.midi,'C',a.at-1000);game.tick(a.at);assert.equal(game.stats.perfect,1);game.tick(b.at+LATE+1);assert.equal(game.stats.miss,1,'held C must not auto-score second C');assert.equal(game.score,99);game.release('C');
game=new Round(songs[0]);a=game.events[0];game.press(a.midi,'C',a.at-1000);game.release('C');game.tick(a.at+LATE+1);assert.equal(game.stats.miss,1);
game=new Round(songs[0]);a=game.events[0];game.press(a.midi,'C',a.at+PERFECT+20);assert.equal(game.stats.late,1);assert.equal(game.score,99);game.release('C');
game=new Round(songs[0]);a=game.events[0];game.press(a.midi+1,'wrong',a.at);assert.equal(game.stats.wrong,1);assert.equal(game.index,0);game.release('wrong');game.press(a.midi,'right',a.at+100);assert.equal(game.stats.perfect,1);assert.equal(game.index,1);
game=new Round(songs[0]);game.tick(game.endAt+LATE+1);assert.equal(game.stats.miss,game.events.length);assert.ok(game.finished);assert.ok(game.score<100);
console.log('PASS: all 12 charts, all speeds, exact hits, held early C4, repeated C4, early release, late, wrong, miss, full-song completion.');
