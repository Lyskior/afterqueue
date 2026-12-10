// Sample metadata only; prices, capacity, and platform data are not live or verified.
export const games = [
 {id:548430,name:"Deep Rock Galactic",tags:["Co-op","Action","Exploration"],price:30,minPlayers:1,maxPlayers:4,platforms:["Windows"],storage:3,description:"Explore hostile caves as a cooperative mining crew."},
 {id:1966720,name:"Lethal Company",tags:["Co-op","Horror"],price:10,minPlayers:1,maxPlayers:4,platforms:["Windows"],storage:1,description:"Scavenge abandoned moons with friends."},
 {id:892970,name:"Valheim",tags:["Co-op","Survival","Exploration"],price:20,minPlayers:1,maxPlayers:10,platforms:["Windows","Xbox"],storage:1,description:"Build and survive in a Norse-inspired world."},
 {id:632360,name:"Risk of Rain 2",tags:["Co-op","Action","Roguelike"],price:25,minPlayers:1,maxPlayers:4,platforms:["Windows"],storage:4,description:"Battle increasingly dangerous waves of enemies."},
 {id:105600,name:"Terraria",tags:["Sandbox","Survival","Exploration"],price:10,minPlayers:1,maxPlayers:8,platforms:["Windows","Mac"],storage:1,description:"Discover a vast world of crafting and adventure."},
 {id:739630,name:"Phasmophobia",tags:["Co-op","Horror"],price:20,minPlayers:1,maxPlayers:4,platforms:["Windows"],storage:21,description:"Investigate supernatural activity together."}
];
export const members = [
 {id:"a",name:"Alex",platform:"Windows",library:[{id:548430,hours:80},{id:892970,hours:32},{id:105600,hours:40}],votes:[]},
 {id:"b",name:"James",platform:"Windows",library:[{id:548430,hours:25},{id:632360,hours:60}],votes:[]},
 {id:"c",name:"Daniel",platform:"Windows",library:[{id:1966720,hours:60},{id:105600,hours:90}],votes:[]},
 {id:"d",name:"Chris",platform:"Windows",library:[{id:892970,hours:40},{id:548430,hours:12}],votes:[]}
];
export const art = (id, cover=false) => "https://cdn.cloudflare.steamstatic.com/steam/apps/"+id+"/"+(cover?"library_600x900.jpg":"header.jpg");
