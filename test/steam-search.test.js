import {test} from "node:test";
import assert from "node:assert/strict";
import {normalizeSteamSearch} from "../lib/steam-search.js";
test("accepts Steam's string app type",()=>{assert.equal(normalizeSteamSearch({total:1,items:[{type:"app",id:1245620,name:"ELDEN RING"}]})[0].id,1245620)});
test("accepts numeric app type and rejects bundles, malformed rows and duplicates",()=>{assert.deepEqual(normalizeSteamSearch({items:[{type:0,id:730,name:"Counter-Strike 2"},{type:"0",id:730,name:"Duplicate"},{type:"bundle",id:123,name:"Bundle"},{type:null,id:5,name:"Invalid"},null]}).map(g=>g.id),[730])});
test("handles no results but does not hide malformed upstream response",()=>{assert.deepEqual(normalizeSteamSearch({total:0}),[]);assert.throws(()=>normalizeSteamSearch({error:"upstream failure"}))});
