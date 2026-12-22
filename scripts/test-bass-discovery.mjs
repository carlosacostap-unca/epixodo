import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mock } from "node:test";
import { original, personal, indexCatalog, preferredEntry, operations, canCopy, latest, forPractice, offerAssistant } from "../app/modules/bass/discovery/catalog.ts";
import { videoId } from "../app/modules/bass/youtube/link.ts";
import { POST } from "../app/api/bass/song-discovery/route.ts";

const raw = JSON.parse(readFileSync(new URL("../public/bass/guia-acordes.json",import.meta.url)));
const example = original(raw);
const video = "12345678901", other = "12345678902";
const guide = {...raw,videoId:video};
const studio = {...example,id:"studio",videoId:video,artist:"Árbol Azul",edition:"Estudio",guide};
const live = {...studio,id:"live",edition:"En vivo",videoId:other,guide:{...guide,videoId:other}};
const saved = {id:"one",revision:1,guide};
const a = personal(saved), b = personal({...saved,id:"two"});
const index = indexCatalog([example,studio,studio,live,a,b]);
assert.deepEqual(index.direct(video),[studio,a,b]);
assert.equal(preferredEntry(index.direct(video),video),undefined);
assert.equal(preferredEntry([a,b],video,b.id),b);
assert.equal(preferredEntry([a],video),a);
assert.deepEqual(index.alternatives("12345678903",{title:" Luces   del anden",artist:"arbol AZUL"}),[studio,live]);
assert.deepEqual(index.alternatives(video,{title:"",artist:"árbol"}),[live]);
assert.equal(a.artist,undefined);
assert.equal(forPractice(live,video),undefined);
assert.equal(forPractice(studio,video).guide.videoId,video);
assert.equal(forPractice(a,video).id,saved.id);
assert.equal(forPractice({...studio,permissions:["consult"]},video),undefined);
const transfers=[];
const assistant=(id,item)=>transfers.push([id,item?.guide]);
offerAssistant(undefined,video,studio);
assert.throws(()=>offerAssistant(assistant,video,live),/autoriza/);
assert.throws(()=>offerAssistant(assistant,video,{...studio,permissions:["consult","practice"]}),/autoriza/);
assert.throws(()=>offerAssistant(assistant,video,{...studio,guide:live.guide}),/coinciden/);
offerAssistant(assistant,video,studio);
assert.deepEqual(transfers,[[video,guide]]);
assert.throws(()=>latest(a,[{...saved,revision:2}]),/pestaña/);
assert.throws(()=>latest(a,[]),/pestaña/);
for (const link of ["https://youtu.be/"+video,"https://youtube.com/watch?v="+video+"&list=abc&t=23","https://youtube.com/shorts/"+video]){
  const id = videoId(link);
  assert.equal(preferredEntry(indexCatalog([studio,live]).direct(id),id),studio);
}
assert.equal(videoId("https://www.youtube.com/watch?v="+video+"&v="+other),null);

export async function testDiscovery(login) {
  const env = {...process.env};
  const originalFetch = globalThis.fetch;
  const endpoint = "https://catalog.test/api";
  const origin = "https://app.test";
  const owner = "test";
  const call = (body,headers={},signal)=>POST(new Request(origin+"/api/bass/song-discovery",{
    method:"POST",body:JSON.stringify(body),signal,headers:{Origin:origin,"X-Workspace-Owner":owner,...headers},
  }));
  const search = {op:"search",provider:"catalog.test",page:2,title:guide.title,artist:studio.artist};
  const read = {op:"read",provider:search.provider,id:"studio",revision:1};
  const metadata = {op:"metadata",videoId:video};
  const card = {id:studio.id,revision:1,title:guide.title,videoId:video,credit:"Crédito del autor",
    edition:"Estudio",artist:studio.artist,attributionRequired:false,permissions:operations};
  const calls = [];
  let response;
  globalThis.fetch = async (url,options)=>{
    calls.push({url,options});
    return response();
  };
  try {
    delete process.env.BASS_CATALOG_TOKEN;
    delete process.env.BASS_YOUTUBE_API_KEY;
    assert.equal((await call(search)).status,401);
    login({id:owner,policy:{areas:[]}});
    assert.equal((await call(search)).status,403);
    login({id:owner,policy:{areas:["workspace"]}});
    assert.equal((await call(search,{"X-Workspace-Owner":"someone"})).status,403);
    assert.equal((await call(search,{Origin:"https://wrong.test"})).status,403);
    assert.equal((await call(search,{"sec-fetch-site":"cross-site"})).status,403);
    assert.equal((await call({op:"settings"},{host:"epixodo.test",Origin:"https://epixodo.test"})).status,200);
    assert.equal((await call({...search,videoId:video})).status,400);
    assert.equal((await call({...search,page:0})).status,400);
    assert.equal((await call({...read,id:"../invalid"})).status,400);
    assert.equal((await call(metadata)).status,503);
    assert.equal((await call(search)).status,503);
    Object.assign(process.env,{BASS_CATALOG_URL:"http://catalog.test",BASS_CATALOG_TOKEN:"fixture",
      BASS_CATALOG_PERMISSIONS:operations.join(","),BASS_YOUTUBE_API_KEY:"yt-fixture"});
    assert.equal((await call(search)).status,503);
    process.env.BASS_CATALOG_URL=endpoint;
    assert.equal((await call({...search,provider:"another.test"})).status,503);
    assert.equal(calls.length,0);
    const settings=await call({op:"settings"});
    assert.deepEqual(await settings.json(),{catalog:"catalog.test",metadata:true});
    assert.equal(settings.headers.get("Cache-Control"),"private, no-store");
    response=()=>Response.json({items:[{id:video,snippet:{title:"Video oficial",channelTitle:"Discográfica"}}]});
    assert.deepEqual(await (await call(metadata)).json(),{title:"Video oficial",channel:"Discográfica"});
    assert.equal(calls[0].url.hostname,"www.googleapis.com");
    response=()=>Response.json({items:[card,{...card,revision:-1},{...card,permissions:[]}],more:true});
    const results=await (await call(search)).json();
    assert.equal(results.items.length,1);
    assert.equal(results.invalid,2);
    assert.equal(results.more,true);
    assert.equal(calls[1].url.href,endpoint);
    assert.equal(calls[1].options.redirect,"error");
    assert.deepEqual(JSON.parse(calls[1].options.body),{op:"search",title:guide.title,artist:studio.artist,page:2,limit:20});
    response=()=>Response.json({items:Array(21).fill(card),more:false});
    assert.equal((await call(search)).status,502);
    response=()=>Response.json({...card,guide});
    const result=await (await call(read)).json();
    assert.ok(canCopy(result));
    assert.deepEqual(forPractice(result,video).guide,guide);
    response=()=>Response.json({...card,attributionRequired:true,guide});
    assert.equal(canCopy(await (await call(read)).json()),false);
    process.env.BASS_CATALOG_PERMISSIONS="consult,practice,copy,edit,export";
    response=()=>Response.json({...card,guide});
    const limited=await (await call(read)).json();
    assert.equal(limited.permissions.includes("ai"),false);
    assert.equal(canCopy(limited),false);
    response=()=>Response.json({...card,permissions:["consult"],guide});
    assert.equal((await call(read)).status,403);
    response=()=>Response.json({...card,revision:2,guide});
    assert.equal((await call(read)).status,409);
    const broken=structuredClone(guide);
    broken.sections[1].segments[0].end=1000;
    response=()=>Response.json({...card,guide:broken});
    assert.equal((await call(read)).status,502);
    response=()=>Response.json({...card,guide:{...guide,videoId:other}});
    assert.equal((await call(read)).status,502);
    response=()=>Response.json({},{status:429});
    assert.equal((await call(search)).status,429);
    response=()=>{throw new Error("offline");};
    assert.equal((await call(search)).status,502);
    const timeout=mock.method(AbortSignal,"timeout",ms=>{assert.equal(ms,8000);return AbortSignal.abort();});
    assert.equal((await call(search)).status,504);
    timeout.mock.restore();
    assert.equal((await call(search,{},AbortSignal.abort())).status,408);
    for(let i=0;i<30;i++) await call(search);
    const count=calls.length;
    assert.equal((await call(search)).status,429);
    assert.equal(calls.length,count);
    console.log("Búsqueda musical, versiones, permisos, sesiones, cuotas y proveedores simulados verificados.");
  } finally {
    globalThis.fetch=originalFetch;
    for(const key of ["BASS_CATALOG_URL","BASS_CATALOG_TOKEN","BASS_CATALOG_PERMISSIONS","BASS_YOUTUBE_API_KEY"]){
      if(env[key]===undefined)delete process.env[key];else process.env[key]=env[key];
    }
  }
}
