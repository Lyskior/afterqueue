// A workspace is only displayed for the current, accepted party and its matching snapshot.
export function activeParty(parties,selected,snapshotPartyId){
 if(!selected||snapshotPartyId!==selected)return null;
 return (parties||[]).find(p=>p.id===selected&&p.accepted===true)||null;
}
