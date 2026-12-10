import {test} from "node:test";import assert from "node:assert/strict";import {activeParty} from "../lib/active-party.js";
const parties=[{id:"a",accepted:true},{id:"b",accepted:false}];
test("no party list means no workspace",()=>assert.equal(activeParty([],"a","a"),null));
test("stale snapshot cannot render for a different party",()=>assert.equal(activeParty(parties,"a","b"),null));
test("pending invitation cannot render workspace",()=>assert.equal(activeParty(parties,"b","b"),null));
test("matching accepted membership renders exactly one party",()=>assert.equal(activeParty(parties,"a","a"),parties[0]));
test("closed workspace renders nothing",()=>assert.equal(activeParty(parties,"",""),null));
