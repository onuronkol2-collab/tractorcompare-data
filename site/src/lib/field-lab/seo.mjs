// Keep visible Field Lab copy unchanged. Only the exact reviewed German
// description is condensed; future editorial copy must not be overwritten.
export function fieldLabSearchDescription(lang,copy){
 const original=copy.intro+" "+copy.pIntro;
 if(lang==="de"&&original==="Schätze den Dieselbedarf vor der Markenauflösung. Rechne danach deinen eigenen Einsatz durch. Suche nach der Modellbezeichnung und finde weitere Namen und den Prüfbericht.")
  return "Schätze den Dieselbedarf vor der Markenauflösung und rechne deinen Einsatz durch. Finde per Modellname weitere Namen und den Prüfbericht.";
 return original;
}
