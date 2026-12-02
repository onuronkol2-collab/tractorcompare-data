// Reveal only an opted-in visible disclosure belonging to this tool.
export function revealProjectDisclosure(root,hash){
 if(typeof hash!=="string"||!/^#[a-z0-9-]{1,80}$/.test(hash))return false;
 for(const node of root.querySelectorAll("details[data-project-disclosure]")){
  if(node.id===hash.slice(1)&&!node.hidden){node.open=true;return true}
 }
 return false;
}
export function mountProjectDisclosures(root,win=window){
 const update=()=>revealProjectDisclosure(root,win.location.hash);
 update();
 win.addEventListener("hashchange",update);
 root.addEventListener("click",event=>{
  const link=event.target?.closest?.("a[data-project-disclosure-link]");
  if(link&&root.contains(link)&&!event.defaultPrevented&&event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey)revealProjectDisclosure(root,link.getAttribute("href"));
 });
}
