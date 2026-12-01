const MODEL_PATH=/^\/(?:(?:tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?tractors\/[a-z0-9-]{1,160}\/$/;
const escapeHtml=value=>value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
export function modelCitation(path,name){
 if(typeof path!=="string"||!MODEL_PATH.test(path)||typeof name!=="string"||!name.trim()||name.length>400||/[\u0000-\u001f\u007f]/.test(name))throw Error("invalid public model citation");
 const label=name.trim()+" — TractorVS",url="https://tractorvs.com"+path;
 return {url,label,text:label+"\n"+url,html:'<a href="'+escapeHtml(url)+'">'+escapeHtml(label)+'</a>'};
}

/** Lossless line wrapping for public card text, including non-space scripts. */
export function wrapCardText(text,measure,maxWidth){
 if(typeof text!=="string"||text.length>500||typeof measure!=="function"||!Number.isFinite(maxWidth)||maxWidth<=0)throw Error("invalid text");
 const chars=typeof Intl.Segmenter==="function"?[...new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(text)].map(x=>x.segment):Array.from(text);
 const lines=[];let line="";
 for(const char of chars){if(line&&measure(line+char)>maxWidth){lines.push(line);line=char}else line+=char}
 if(line)lines.push(line);return lines;
}
