/* Clock-driven game model. Audio and rendering never own the game clock. */
(() => {
  'use strict';
  const PERFECT=190, LATE=420, LOOKAHEAD=2400;
  const name=n=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][n%12]+(Math.floor(n/12)-1);
  class Battle {
    constructor(song,speed=1){
      this.song=song;this.beatMs=60000/(song.bpm*speed);this.countdownEnd=5*this.beatMs;this.leadIn=this.countdownEnd+LOOKAHEAD;this.endAt=this.leadIn+song.totalBeats*this.beatMs;
      this.events=song.notes.map((n,i)=>({...n,id:i,at:this.leadIn+n.beat*this.beatMs,duration:n.beats*this.beatMs,judgment:null}));
      this.index=0;this.held=new Map();this.stats={perfect:0,late:0,miss:0,wrong:0};this.streak=0;this.best=0;this.feedback=null;this.finished=false;this.elapsed=0;
    }
    get mistakes(){return this.stats.late+this.stats.miss+this.stats.wrong;}
    get score(){return Math.max(0,Math.min(this.mistakes?99:100,Math.round(100-.3*this.mistakes)));}
    get current(){return this.events[this.index];}
    judge(type,at,note){
      this.stats[type]++;this.feedback={type,at,note};
      if(type==='perfect'||type==='late'){this.streak++;this.best=Math.max(this.best,this.streak);}else this.streak=0;
      if(type!=='wrong'){this.current.judgment=type;this.current.judgedAt=at;this.index++;}
    }
    tick(elapsed){
      if(this.finished)return;const t=this.elapsed=Math.max(this.elapsed,elapsed);
      while(this.current){
        const ev=this.current;
        // An early held note can score once only. Release/re-press for repeated notes.
        const token=[...this.held.values()].find(h=>!h.used&&h.note===ev.midi&&h.target===ev.id);
        if(token&&t>=ev.at&&t<=ev.at+LATE){token.used=true;this.judge(t-ev.at<=PERFECT?'perfect':'late',t,ev.midi);continue;}
        if(t>ev.at+LATE){this.judge('miss',t,ev.midi);continue;}
        break;
      }
      if(!this.current&&t>=this.endAt)this.finished=true;
    }
    press(note,source,t){
      if(this.finished||this.held.has(source))return;this.tick(t);if(this.finished)return;
      const ev=this.current,token={note,used:false,target:null};this.held.set(source,token);
      if(!ev)return;
      if(note!==ev.midi){if(t>=this.leadIn-400)this.judge('wrong',t,note);token.used=true;return;}
      token.target=ev.id;
      if(t>=ev.at-PERFECT&&t<=ev.at+LATE){token.used=true;this.judge(t-ev.at<=PERFECT?'perfect':'late',t,note);}
    }
    release(source){this.held.delete(source);}
    releaseAll(){this.held.clear();}
  }
  window.BattleModel={Battle,name,PERFECT,LATE,LOOKAHEAD};
})();
