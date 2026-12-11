const personName=value=>{const name=String(value??'').trim();return !name||['0','none','null','n/a','#ref!','#n/a'].includes(name.toLowerCase())?'':name;};

// Les responsabilités du suivi des bilans proviennent exclusivement de la fiche client Novacab.
export function resolveBilanAssignmentsFromClient(client={}){
 return {
  expert_name:personName(client.expertName||client.expert),
  cdm:personName(client.chefMissionName||client.chefMission),
  collaborator_name:personName(client.responsableName||client.collab||client.collaborateurAssistantName||client.collaborateurAssistant),
 };
}
