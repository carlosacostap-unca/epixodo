import { validateSong, type Song } from "./score";

// New compositions written for Epixodo. Bump revision when editing a score.
// The file format version describes the JSON schema, not the musical edition.
export type Piece = { id:string; revision:number; song:Song; personal:boolean };

function section(id:string,name:string,pattern:string) {
  return {id,name,bars:pattern.split(" | ").map(bar=>bar.split(" "))};
}
function original(id:string,revision:number,song:Song):Piece {
  return {id,revision,song:validateSong(song),personal:false};
}

export const originals = [
  original("ultimo-tren",1,{
    version:1, title:"Último tren", style:"Rock", difficulty:"inicial", key:"Mi menor", bpm:68,
    sections:[
      section("a","Estrofa","40 40 43 - | 30 30 33 - | 40 43 30 32 | 40 - 32 -"),
      section("b","Estribillo","43 43 35 43 | 33 33 25 - | 30 33 32 30 | 40 40 43 32"),
      section("c","Cierre","30 32 43 32 | 40 - - -"),
    ],
    order:["a","b","a","b","c"],
  }),
  original("orilla-ambar",1,{
    version:1, title:"Orilla de ámbar", style:"Pop", difficulty:"media", key:"Do mayor", bpm:86,
    sections:[
      section("intro","Entrada","33 - 25 15 | 25 - 17 14"),
      section("a","Estrofa","30 30 - 33 22 - 33 30 | 23 - 12 - 15 15 12 - | 33 33 - 22 25 - 15 25 | 25 35 32 -"),
      section("b","Estribillo","33 25 15 - 33 - 25 22 | 30 22 12 - 30 33 22 - | 23 12 15 12 | 25 25 17 - 14 - 25 -"),
      section("p","Puente","23 - 15 - | 25 17 14 -"),
      section("fin","Cierre","23 25 14 17 | 15 25 22 33"),
    ],
    order:["intro","a","b","p","a","b","fin"],
  }),
  original("semaforo",1,{
    version:1, title:"Semáforo verde", style:"Funk", difficulty:"avanzada", key:"La menor", bpm:96,
    sections:[
      section("i","Entrada","30 - - 30 - - 12 - 30 - 33 - - 22 - - | 30 - 12 - 25 22 33 -"),
      section("a","Estrofa","30 - - 30 - 33 - - 22 - 12 - - 25 - 22 | 30 - 12 25 22 - 33 - | 20 - 20 - - - 17 - 20 23 - - 27 - 25 - | 20 - 17 15 12 - 25 -"),
      section("b","Estribillo","23 - - 12 15 - 12 - 23 - - 23 - 12 - - | 25 17 - 14 25 - 17 - | 30 - 12 - - 30 33 - 22 - 25 - - 12 - 25 | 22 33 30 - 12 25 22 -"),
      section("p","Corte","30 - - - | - - 33 22"),
      section("fin","Remate","30 - 12 - 30 33 - 22 25 - - 12 - 25 22 - | 33 22 30 -"),
    ],
    order:["i","a","b","a","p","b","fin"],
  }),
];
