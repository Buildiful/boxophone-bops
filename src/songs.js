/* Original simplified single-line charts of public-domain melodies.
 * Tokens: note name + octave, optional :beats. R is a rest. */
(() => {
  'use strict';
  const pitch={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
  const song=(id,title,credit,bpm,chart)=>{
    let beat=0; const notes=[];
    for(const token of chart.trim().split(/\s+/)){
      const [name,len]=token.split(':'); const beats=len===undefined?1:Number(len);
      if(!(beats>0))throw Error('Invalid duration: '+token);
      if(name!=='R'){
        const m=/^([A-G])([#b]?)([0-9])$/.exec(name);if(!m)throw Error('Invalid note: '+token);
        const midi=12*(Number(m[3])+1)+pitch[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0);
        notes.push({midi,beat,beats});
      }beat+=beats;
    }
    return {id,title,credit,bpm,notes,totalBeats:beat};
  };
  window.BopsSongs=[
    song('twinkle','Twinkle Twinkle Little Star','Traditional French melody',56,`
      C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2
      G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2
      C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2`),
    song('mary','Mary Had a Little Lamb','Traditional melody',65,`
      E4 D4 C4 D4 E4 E4 E4:2 D4 D4 D4:2 E4 G4 G4:2
      E4 D4 C4 D4 E4 E4 E4 E4 D4 D4 E4 D4 C4:4`),
    song('ode','Ode to Joy','Ludwig van Beethoven · Symphony No. 9, 1824',66,`
      E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2
      E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2
      D4 D4 E4 C4 D4 E4:0.5 F4:0.5 E4 C4 D4 E4:0.5 F4:0.5 E4 D4 C4 D4 G4:2
      E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2`),
    song('frere','Frère Jacques','Traditional French round',64,`
      C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4:2 E4 F4 G4:2
      G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4
      C4 G4 C4:2 C4 G4 C4:2`),
    song('london','London Bridge Is Falling Down','Traditional English melody',64,`
      G4:1.5 A4:0.5 G4 F4 E4 F4 G4:2 D4 E4 F4:2 E4 F4 G4:2
      G4:1.5 A4:0.5 G4 F4 E4 F4 G4:2 D4:2 G4:2 E4 C4:3`),
    song('row','Row, Row, Row Your Boat','Traditional American round',55,`
      C4 C4 C4:0.5 D4:0.5 E4 E4:0.5 D4:0.5 E4:0.5 F4:0.5 G4:2
      C5:0.5 C5:0.5 C5:0.5 G4:0.5 G4:0.5 G4:0.5 E4:0.5 E4:0.5 E4:0.5 C4:0.5 C4:0.5 C4:0.5
      G4:0.5 F4:0.5 E4:0.5 D4:0.5 C4:2`),
    song('jingle','Jingle Bells','James Lord Pierpont · 1857 · Refrain',68,`
      E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4 D4 E4:4
      F4 F4 F4 F4 F4 E4 E4 E4 E4 D4 D4 E4 D4:2 G4:2
      E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4 D4 E4:4
      F4 F4 F4 F4 F4 E4 E4 E4 G4 G4 F4 D4 C4:4`),
    song('macdonald','Old MacDonald Had a Farm','Traditional melody',64,`
      G4 G4 G4 D4 E4 E4 D4:2 B4 B4 A4 A4 G4:3 D4
      G4 G4 G4 D4 E4 E4 D4:2 B4 B4 A4 A4 G4:3 D4:0.5 D4:0.5
      G4:1.5 G4:0.5 G4 G4:1.5 G4:0.5 G4 G4:0.5 G4:0.5 G4:0.5 G4:0.5 G4:0.5 G4:0.5 G4
      G4 G4 G4 D4 E4 E4 D4:2 B4 B4 A4 A4 G4:4`),
    song('saints','When the Saints Go Marching In','Traditional American spiritual',65,`
      C4 E4 F4 G4:3 R C4 E4 F4 G4:3 R C4 E4 F4 G4:2 E4:2 C4:2 E4:2 D4:4
      E4 E4 D4 C4:3 R C4 E4 G4 G4 F4:3 R F4 E4 F4 G4:2 E4:2 C4:2 D4:2 C4:4`),
    song('grace','Amazing Grace','Traditional New Britain tune · 1835',64,`
      C4 F4:2 A4:0.5 F4:0.5 A4:2 G4 F4:2 D4 C4:2 C4 F4:2 A4:0.5 F4:0.5 A4:2 G4 C5:5
      A4 C5:1.5 A4:0.5 F4 A4:1.5 F4:0.5 C4 D4:1.5 F4:0.5 F4 D4 C4:2 C4 F4:2 A4:0.5 F4:0.5 A4:2 G4 F4:5`),
    song('lightly','Lightly Row','Traditional German melody',64,`
      G4 E4 E4:2 F4 D4 D4:2 C4 D4 E4 F4 G4 G4 G4:2
      G4 E4 E4:2 F4 D4 D4:2 C4 E4 G4 G4 C4:4
      D4 D4 D4 D4 D4 E4 F4:2 E4 E4 E4 E4 E4 F4 G4:2
      G4 E4 E4:2 F4 D4 D4:2 C4 E4 G4 G4 C4:4`),
    song('auld-lang-syne','Auld Lang Syne','Traditional Scottish melody · preferred F-major version',76,`
      C4
      F4:1.5 F4:0.5 F4 A4
      G4:1.5 F4:0.5 G4 A4
      F4:1.5 F4:0.5 A4 C5
      D5:3 D5
      C5:1.5 A4:0.5 A4 F4
      G4:1.5 F4:0.5 G4 A4
      F4:1.5 D4:0.5 D4 C4
      F4:3
      D5
      C5:1.5 A4:0.5 A4 F4
      G4:1.5 F4:0.5 G4 D5
      C5:1.5 A4:0.5 A4 C5
      D5:3 D5
      C5:1.5 A4:0.5 A4 F4
      G4:1.5 F4:0.5 G4 A4:0.5 G4:0.5
      F4:1.5 D4:0.5 D4 C4
      F4:3`)
  ];
})();
