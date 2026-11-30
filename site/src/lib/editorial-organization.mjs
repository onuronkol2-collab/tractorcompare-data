// Metadata-only normalization of the exact existing TractorVS article author
// and publisher. Preserve the independently pinned editorial component files.
const paths=new Set(["/guides/choosing-a-tractor/","/guides/pto-and-power-take-off/","/guides/tractor-engine-power-and-torque/","/guides/tractor-hydraulic-lift-explained/"]);
const localOrg=value=>value&&typeof value==="object"&&Object.keys(value).length===2&&value["@type"]==="Organization"&&value.name==="TractorVS";
export function enrichReviewedGuideOrganization(path,data,site){
 if(!paths.has(path)||data?.["@context"]!=="https://schema.org"||!Array.isArray(data["@graph"]))return data;
 const graph=data["@graph"],articles=graph.filter(node=>node?.["@type"]==="TechArticle");
 if(articles.length!==1||!localOrg(articles[0].author)||!localOrg(articles[0].publisher)||graph.some(node=>node?.["@type"]==="Organization"))return data;
 const organizationUrl=new URL("/",site).toString(),organizationId=organizationUrl+"#organization";
 if(graph.some(node=>node?.["@id"]===organizationId))return data;
 return {...data,"@graph":[{"@type":"Organization","@id":organizationId,name:"TractorVS",url:organizationUrl,logo:new URL("/images/tractorvs-organization-logo.svg",organizationUrl).toString()},...graph.map(node=>node===articles[0]?{...node,author:{"@id":organizationId},publisher:{"@id":organizationId}}:node)]};
}
