import {test} from "node:test";
import assert from "node:assert/strict";
import {profile,rankGames} from "../lib/recommend.js";
const game={id:1,tags:["Co-op"],price:20,minPlayers:1,maxPlayers:4,platforms:["Windows","Xbox"]};
const player={id:"a",library:[],platform:"Windows",votes:[]};
test("budget and party size are hard constraints",()=>{assert.equal(rankGames([game],[player],{players:5}).length,0);assert.equal(rankGames([game],[player],{budget:10}).length,0)});
test("owned games do not require new purchases",()=>{assert.equal(rankGames([game],[{...player,library:[{id:1}]}],{budget:0})[0].cost,0)});
test("budget rejection does not change taste; repeated votes count once",()=>{const base=profile([], [game]);assert.deepEqual(profile([], [game],[{gameId:1,choice:"no",reason:"budget"}]),base);const v={gameId:1,choice:"yes"};assert.deepEqual(profile([], [game],[v,v]),profile([], [game],[v]));});
test("availability on different platforms is not proof of crossplay",()=>{assert.equal(rankGames([game],[player,{...player,id:"b",platform:"Xbox"}])[0].compatibility,"unverified")});
