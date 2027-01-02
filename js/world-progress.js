/* Boxophone Bops integration for Buildiful® World SDK v1.0.0. */
(function(root){
  'use strict';
  const GAME_ID='boxophone-bops', VERSION='1.0.2', TITLE='Boxophone Bops';
  const base={gameId:GAME_ID,version:VERSION,title:TITLE};
  const tempos=new Map([[0.7,'Slow'],[1,'Normal'],[1.3,'Fast']]);
  const nonnegative=n=>Number.isSafeInteger(n)&&n>=0;
  function completedEntry(round,speed){
    if(!round?.finished)throw Error('Unfinished performance.');
    const song=round.song, tempo=tempos.get(speed), stats=round.stats;
    const notes=song?.notes?.length;
    if(!tempo||typeof song?.id!=='string'||!/^[-a-z0-9]+$/.test(song.id)||
       typeof song.title!=='string'||!nonnegative(notes)||notes===0||
       !stats||!['perfect','late','miss','wrong'].every(k=>nonnegative(stats[k]))||
       stats.perfect+stats.late+stats.miss!==notes||
       !nonnegative(round.best)||round.best>stats.perfect+stats.late||
       !nonnegative(round.score)||round.score>100)throw Error('Invalid performance.');
    const hits=stats.perfect+stats.late;
    if(!hits)return null; // An unattended chart is not a played performance.
    if(round.best===0)throw Error('Invalid note streak.');
    const mode=tempo.toLowerCase();
    const achievements=[{id:'first-performance',title:'First performance',description:'Finish a song with at least one matching note.'}];
    if(stats.miss===0){
      achievements.push({id:'full-melody',title:'Full melody',description:'Hit every note in a completed song.'});
      achievements.push({id:'full-'+song.id,title:'Full melody: '+song.title,description:'Hit every note in this song at any speed.'});
      if(stats.perfect===notes&&stats.wrong===0){
        achievements.push({id:'perfect-performance',title:'Perfect performance',description:'Play every note perfectly with no wrong notes.'});
        if(speed===1)achievements.push({id:'perfect-normal',title:'Perfect at normal speed',description:'Perform a song perfectly at normal speed.'});
        if(speed===1.3)achievements.push({id:'perfect-fast',title:'Perfect at fast speed',description:'Perform a song perfectly at fast speed.'});
      }
    }
    return {...base,achievements,scores:[
      {id:'score-'+song.id+'-'+mode,label:song.title+' · '+tempo+' best score',direction:'higher',value:round.score},
      {id:'streak-'+mode,label:'Longest note streak · '+tempo,direction:'higher',value:round.best,unit:'notes'}
    ]};
  }
  function createAdapter(sdk){
    let queue=Promise.resolve();
    function write(entry){
      const next=queue.then(()=>{
        if(!sdk?.recordProgress)throw Error('Buildiful® World unavailable.');
        return sdk.recordProgress(entry);
      });
      queue=next.catch(()=>{});
      return next;
    }
    return {
      start:()=>write({...base}),
      complete:(round,speed)=>{
        try{
          const entry=completedEntry(round,speed);
          return entry?write(entry):Promise.resolve(null);
        }catch(error){return Promise.reject(error);}
      }
    };
  }
  const api={GAME_ID,VERSION,createAdapter,completedEntry};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.BopsWorld=api;
})(typeof window!=='undefined'?window:globalThis);
