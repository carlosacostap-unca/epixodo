import assert from "node:assert/strict";
import { videoId } from "../app/modules/bass/youtube/link.ts";

const id = "M7lc1UVf-VE";
for (const link of [
  "https://www.youtube.com/watch?v="+id+"&t=30&list=anything",
  "https://m.youtube.com/watch?v="+id,
  "https://youtu.be/"+id+"?si=tracking",
  " https://youtube.com/shorts/"+id+"/ ",
]) assert.equal(videoId(link),id);

for (const link of [
  "", id, "http://youtu.be/"+id, "<iframe src='https://youtu.be/"+id+"'>",
  "https://youtube.com/playlist?list="+id, "https://youtube.com/watch?v="+id+"&v="+id,
  "https://youtube.com.example.org/watch?v="+id, "https://example.org@youtu.be/"+id,
  "https://youtu.be:9000/"+id, "https://youtu.be/"+id+"?v="+id,
  "https://youtu.be/"+id+"/more", "https://youtube.com/watch?v=too-short",
  "https://youtube.com/watch?v="+id+"%00", "https://youtu.be/"+id+"\ntext",
]) assert.equal(videoId(link),null,link);

const { loadPlayerAPI, openVideo, videoError } = await import("../app/modules/bass/youtube/player.ts");
const scripts = [];
const host = {
  document: { createElement: () => ({remove() { this.removed = true; }}), head: {append: s => scripts.push(s)} },
  onYouTubeIframeAPIReady: () => { host.called = true; },
};
const blocked = loadPlayerAPI(host);
assert.equal(blocked,loadPlayerAPI(host));
assert.equal(scripts.length,1);
assert.equal(scripts[0].referrerPolicy,"strict-origin-when-cross-origin");
scripts[0].onerror();
await assert.rejects(blocked,/cargar YouTube/);
assert.equal(scripts[0].removed,true);
const retry = loadPlayerAPI(host);
assert.equal(scripts.length,2);
const players = [];
host.YT = {Player:class {
  constructor(node,options) {
    this.options=options;
    this.events=options.events;
    this.state=5;
    this.seconds=0;
    this.rate=1;
    players.push(this);
  }
  getPlayerState() {return this.state;}
  getCurrentTime() {return this.seconds;}
  getDuration() {return 120;}
  getPlaybackRate() {return this.rate;}
  getAvailablePlaybackRates() {return [0.5,1,2];}
  setPlaybackRate(value) {this.request=value;}
  seekTo(value) {this.seconds=value;}
  pauseVideo() {this.state=2;}
  destroy() {this.destroyed=true;}
}};
host.onYouTubeIframeAPIReady();
assert.equal(await retry,host.YT);
assert.equal(host.called,true);
assert.equal(await loadPlayerAPI(host),host.YT);
assert.equal(scripts.length,2);

const updates=[],errors=[];
const node = {replaceChildren() {}};
const options = {video:id,session:1,update:s=>updates.push(s),error:m=>errors.push(m),onPlay:()=>{}};
const oldWindow=globalThis.window, oldDocument=globalThis.document;
globalThis.window={location:{origin:"https://epixodo.test"}};
globalThis.document=host.document;
const api = async()=>host.YT;
const discarded=openVideo(node,options,api);
discarded.destroy();
const active=openVideo(node,options,api);
try {
  await Promise.resolve();
  assert.equal(players.length,1);
  const p=players[0];
  assert.deepEqual(p.options.playerVars,{origin:window.location.origin,controls:1,autoplay:0,playsinline:1});
  active.visible(true);
  p.events.onReady();
  assert.equal(p.options.videoId,id);
  assert.equal(updates.at(-1).session,1);
  assert.equal(active.positionMs(),0);
  p.seconds=8.5001;
  p.state=2;
  assert.equal(active.positionMs(),8500);
  p.state=3;
  assert.equal(active.positionMs(),null);
  for (const [state,label] of [[1,"playing"],[3,"buffering"],[2,"paused"],[0,"ended"]]) {
    p.state=state;
    p.seconds+=2;
    p.events.onStateChange();
    assert.equal(updates.at(-1).state,label);
    assert.equal(updates.at(-1).seconds,p.seconds);
    if (state===3) assert.equal(updates.at(-1).frozenSeconds,updates.at(-2).seconds);
  }
  active.speed(3);
  assert.equal(p.request,undefined);
  active.speed(2);
  assert.equal(p.request,2);
  assert.equal(updates.at(-1).rate,1);
  p.rate=0.5;
  p.events.onPlaybackRateChange();
  assert.equal(updates.at(-1).rate,0.5);
  active.seek(200);
  assert.equal(p.seconds,120);
  active.seek(42);
  await new Promise(resolve=>setTimeout(resolve,140));
  assert.equal(updates.at(-1).seconds,42);
  p.state=1;
  active.visible(false);
  assert.equal(p.state,2);
  active.visible(true);
  assert.equal(p.state,2);
  document.hidden=true;
  assert.equal(active.positionMs(),null);
  p.state=1;
  p.events.onStateChange();
  assert.equal(p.state,2);
  active.destroy();
  assert.equal(active.positionMs(),null);
  assert.equal(p.destroyed,true);
  const count=updates.length;
  const next=openVideo(node,{...options,session:2},api);
  await Promise.resolve();
  p.events.onError({data:100});
  p.events.onStateChange();
  assert.deepEqual(errors,[]);
  assert.equal(updates.length,count);
  players[1].events.onError({data:150});
  assert.equal(players[1].destroyed,true);
  next.offline();
  assert.deepEqual(errors,[videoError(101)]);
  assert.match(videoError(100),/privado/);
  assert.match(videoError(153),/identificar/);
  const offline=openVideo(node,options,api);
  offline.offline();
  await Promise.resolve();
  assert.match(errors.at(-1),/conexión/);
  assert.equal(players.length,2);
} finally {
  active.destroy();
  if (oldWindow===undefined) delete globalThis.window; else globalThis.window=oldWindow;
  if (oldDocument===undefined) delete globalThis.document; else globalThis.document=oldDocument;
}
console.log("YouTube de Bajo OK");
