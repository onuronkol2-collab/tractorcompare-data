import { LOCALES, type Locale } from "./locales.ts";

const labels = {
  find: ["Search the site","Sitede ara","全站搜索","साइट पर खोजें","Buscar no site","Rechercher sur le site","Website durchsuchen","Поиск по сайту","サイト内検索","Buscar en el sitio"],
  title: ["What are you looking for?","Ne arıyorsunuz?","您想找什么？","आप क्या ढूँढ़ रहे हैं?","O que você procura?","Que cherchez-vous ?","Was suchen Sie?","Что вы ищете?","何をお探しですか？","¿Qué buscas?"],
  hint: ["Model, fuel, maintenance…","Model, mazot, bakım…","型号、油耗、保养…","मॉडल, डीज़ल, रखरखाव…","Modelo, diesel, manutenção…","Modèle, carburant, entretien…","Modell, Diesel, Wartung…","Модель, топливо, обслуживание…","機種、燃料、整備など","Modelo, combustible, mantenimiento…"],
  models: ["Choose a tractor","Traktör seçimi","选择拖拉机","ट्रैक्टर चुनें","Escolher um trator","Choisir un tracteur","Traktor auswählen","Выбор трактора","トラクター選び","Elegir un tractor"],
  work: ["Fieldwork & costs","Tarla işleri ve maliyetler","田间作业与成本","खेत के काम और लागत","Campo e custos","Travaux et coûts","Feldarbeit und Kosten","Полевые работы и затраты","圃場作業と費用","Trabajo de campo y costes"],
  learn: ["Guides & community","Rehberler ve topluluk","指南与社区","मार्गदर्शिकाएँ और समुदाय","Guias e comunidade","Guides et communauté","Ratgeber und Forum","Руководства и сообщество","ガイドとコミュニティ","Guías y comunidad"],
  all: ["All sections","Tüm bölümler","所有栏目","सभी अनुभाग","Todas as seções","Toutes les rubriques","Alle Bereiche","Все разделы","すべての分野","Todas las secciones"],
  reset: ["Clear search","Aramayı temizle","清除搜索","खोज साफ़ करें","Limpar busca","Effacer la recherche","Suche zurücksetzen","Очистить поиск","検索をクリア","Borrar búsqueda"],
  none: ["No matching tools or models. Try a brand or a shorter term.","Araç veya model bulunamadı. Bir marka adı ya da daha kısa bir kelime deneyin.","没有找到工具或机型。请尝试品牌名称或更短的关键词。","कोई उपकरण या मॉडल नहीं मिला। ब्रांड का नाम या छोटा शब्द आज़माएँ।","Nenhuma ferramenta ou modelo encontrado. Tente uma marca ou um termo mais curto.","Aucun outil ou modèle trouvé. Essayez une marque ou un mot plus court.","Keine passenden Werkzeuge oder Modelle. Versuchen Sie eine Marke oder einen kürzeren Begriff.","Инструменты и модели не найдены. Введите марку или более короткий запрос.","該当するツールや機種がありません。メーカー名か短い語でお試しください。","No se han encontrado herramientas ni modelos. Prueba una marca o un término más corto."],
  shown: ["Results shown","Gösterilen sonuç","显示结果数","दिखाए गए परिणाम","Resultados exibidos","Résultats affichés","Angezeigte Treffer","Показано результатов","表示件数","Resultados mostrados"],
  onPage: ["On this page","Bu sayfada","本页内容","इस पृष्ठ पर","Nesta página","Dans cette page","Auf dieser Seite","На этой странице","このページの内容","En esta página"],
  other: ["More tools and guides","Diğer araçlar ve rehberler","更多工具与指南","अन्य उपकरण और मार्गदर्शिकाएँ","Mais ferramentas e guias","Autres outils et guides","Weitere Werkzeuge und Ratgeber","Другие инструменты и руководства","その他のツールとガイド","Más herramientas y guías"],
  diesel: ["diesel fuel consumption litres per acre hourly cost","mazot motorin dizel yakıt tüketim litre dekar dönüm gider masraf hesapla","柴油 燃油 油耗 成本 每亩","डीजल डीज़ल ईंधन खपत खर्च लीटर","óleo diesel combustível consumo gastos","gazole gasoil diesel consommation carburant dépense","Diesel Kraftstoff Sprit Verbrauch Betriebskosten","дизель солярка топливо расход затраты","軽油 ディーゼル 燃費 燃料代 経費","gasóleo gasoil diésel combustible consumo gastos"],
  service: ["service repair maintenance hours","servis tamir onarım bakım saat","保养 维修 工时","सर्विस मरम्मत रखरखाव घंटे","serviço reparo manutenção horas","entretien révision réparation heures","Wartung Reparatur Service Betriebsstunden","ремонт обслуживание моточасы","点検 整備 修理 稼働時間","servicio reparación mantenimiento horas"],
  allModels: ["Search the full catalogue","Kataloğun tamamında ara","搜索完整目录","पूरी सूची में खोजें","Buscar no catálogo completo","Rechercher dans tout le catalogue","Gesamten Katalog durchsuchen","Искать по всему каталогу","全カタログから検索","Buscar en todo el catálogo"],
} as const satisfies Record<string, readonly [string,string,string,string,string,string,string,string,string,string]>;

export function discoveryText(lang: Locale) {
  const index = LOCALES.indexOf(lang);
  return Object.fromEntries(Object.entries(labels).map(([key, values]) => [key, values[index]])) as Record<keyof typeof labels, string>;
}
