const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const path=require('node:path');
const context={window:{}};for(const f of ['songs.js','battle.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src',f),'utf8'),context);
const {BattleSongs:songs,BattleModel:{Battle,PERFECT,LATE,LOOKAHEAD}}=context.window;
assert.equal(songs.length,11);assert.equal(new Set(songs.map(s=>s.id)).size,11);
for(const song of songs){
  assert.ok(song.notes.length>10);assert.ok(song.notes.every(n=>n.midi>=60&&n.midi<=72));
  for(const speed of [.7,1,1.3]){
    const game=new Battle(song,speed);
    assert.equal(game.countdownEnd,5*game.beatMs);
    assert.equal(game.leadIn,game.countdownEnd+LOOKAHEAD);
    assert.ok(Math.abs(game.events[0].at-LOOKAHEAD-game.countdownEnd)<1e-8);
    game.tick(game.countdownEnd);assert.equal(game.index,0);assert.equal(game.score,100);
    for(const ev of game.events){game.press(ev.midi,'test',ev.at);game.release('test');game.tick(ev.at+10);}
    game.tick(game.endAt+LATE+1);assert.equal(game.finished,true,song.id);assert.equal(game.score,100);assert.equal(game.stats.perfect,song.notes.length);
  }
}
let game=new Battle(songs[0]);let a=game.events[0],b=game.events[1];
game.press(a.midi,'C',a.at-1000);game.tick(a.at);assert.equal(game.stats.perfect,1);game.tick(b.at+LATE+1);assert.equal(game.stats.miss,1,'held C must not auto-score second C');assert.equal(game.score,99);game.release('C');
game=new Battle(songs[0]);a=game.events[0];game.press(a.midi,'C',a.at-1000);game.release('C');game.tick(a.at+LATE+1);assert.equal(game.stats.miss,1);
game=new Battle(songs[0]);a=game.events[0];game.press(a.midi,'C',a.at+PERFECT+20);assert.equal(game.stats.late,1);assert.equal(game.score,99);game.release('C');
game=new Battle(songs[0]);a=game.events[0];game.press(a.midi+1,'wrong',a.at);assert.equal(game.stats.wrong,1);assert.equal(game.index,0);game.release('wrong');game.press(a.midi,'right',a.at+100);assert.equal(game.stats.perfect,1);assert.equal(game.index,1);
game=new Battle(songs[0]);game.tick(game.endAt+LATE+1);assert.equal(game.stats.miss,game.events.length);assert.ok(game.finished);assert.ok(game.score<100);
console.log('PASS: all 11 charts, all speeds, exact hits, held early C4, repeated C4, early release, late, wrong, miss, full-song completion.');
