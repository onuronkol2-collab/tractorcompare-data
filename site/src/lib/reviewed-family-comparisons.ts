import type { TractorRecord } from './catalog.ts';
import { passport } from './tractor-intelligence.ts';
import { isUnresolvedComparisonSpec } from './manufacturer-conflicts.mjs';
import { localizedPath, type Locale } from './locales.ts';
import {STEYR_IMPULS_FAMILY,STEYR_IMPULS_DECISION,impulsPowerText} from './steyr-impuls-family.ts';

type Identity={id:string;name:string;variant:string};
type Field={key:string;unit:string;values:readonly string[];label:readonly string[]};
type Family={enabled?:boolean;slug:string;brand:string;market:string;models:readonly Identity[];sources:readonly string[];fields:readonly Field[];copy:Record<Locale,readonly [string,string]>};
// Label order matches LOCALES; source-specific power meanings are deliberately separate.
const engine=['Manufacturer-stated engine power','Üretici beyanlı motor gücü','制造商标注的发动机功率','निर्माता द्वारा घोषित इंजन शक्ति','Potência do motor declarada pelo fabricante','Puissance moteur déclarée par le constructeur','Herstellerangabe zur Motorleistung','Мощность двигателя по данным производителя','メーカー公表のエンジン出力','Potencia del motor declarada por el fabricante'];
const displacement=['Displacement','Motor hacmi','排量','इंजन क्षमता','Cilindrada','Cylindrée','Hubraum','Рабочий объём','排気量','Cilindrada'];
const fuel=['Fuel tank','Yakıt deposu','油箱容量','ईंधन टैंक','Tanque de combustível','Réservoir de carburant','Kraftstofftank','Топливный бак','燃料タンク','Depósito de combustible'];
const gross=['Gross engine power','Brüt motor gücü','发动机总功率','सकल इंजन शक्ति','Potência bruta do motor','Puissance moteur brute','Bruttomotorleistung','Полная мощность двигателя','グロスエンジン出力','Potencia bruta del motor'];
const net=['Net engine power','Net motor gücü','发动机净功率','शुद्ध इंजन शक्ति','Potência líquida do motor','Puissance moteur nette','Nettomotorleistung','Полезная мощность двигателя','ネットエンジン出力','Potencia neta del motor'];
const width=['Overall width','Toplam genişlik','总宽度','कुल चौड़ाई','Largura total','Largeur hors tout','Gesamtbreite','Габаритная ширина','全幅','Anchura total'];
const weight=['Weight without ballast','Balastsız ağırlık','无配重质量','बिना बैलास्ट का वजन','Peso sem lastro','Poids sans lest','Gewicht ohne Ballast','Масса без балласта','バラストなし重量','Peso sin lastre'];
const wheelbase=['Wheelbase','Dingil mesafesi','轴距','व्हीलबेस','Distância entre eixos','Empattement','Radstand','Колёсная база','ホイールベース','Distancia entre ejes'];
export const reviewedFamilies:readonly Family[]=[
 {slug:'ls-j27',brand:'LS Tractor',market:'global',models:[{id:'19685234-ed06-406f-9573-2ae4d41ec748',name:'J27',variant:'HST'},{id:'e424cd0c-31bc-43d0-b5cb-b771f820ea0e',name:'J27',variant:'GEAR'}],sources:['https://www.lstractor.com/en/product/tractor/tractor_J'],fields:[{key:'engine_power_kw',unit:'kW',values:['19.8','19.8'],label:engine},{key:'weight_kg',unit:'kg',values:['830','845'],label:weight},{key:'overall_width',unit:'mm',values:['1140','1140'],label:width},{key:'wheelbase',unit:'mm',values:['1500','1500'],label:wheelbase},{key:'fuel_tank_capacity',unit:'L',values:['25','25'],label:fuel}],copy:{
 en:['LS J27 HST and GEAR: what changes?','The two versions have the same stated engine power and dimensions. The HST uses hydrostatic drive; the GEAR version uses a mechanical transmission. Compare controls and equipment requirements, not just horsepower. The manufacturer gives inconsistent maximum speed figures; no settled top speed comparison is made here.'],
 tr:['LS J27 HST ve GEAR: farklar neler?','İki varyantın beyan edilen motor gücü ve boyutları aynıdır. HST hidrostatik, GEAR mekanik şanzıman kullanır. Yalnız motor gücünü değil, sürüş kumandalarını ve ekipman gereksinimlerini karşılaştırın. Üreticinin azami hız değerleri tutarsız olduğundan burada kesin hız karşılaştırması yapılmaz.'],
 zh:['LS J27 HST 与 GEAR 有何区别？','两个版本的标称发动机功率和尺寸相同。HST 采用静液压传动，GEAR 采用机械变速箱。除了功率，还应比较操控方式和机具需求。制造商给出的最高速度数据不一致，因此这里不作确定的最高速度比较。'],
 hi:['LS J27 HST और GEAR में क्या अंतर है?','दोनों संस्करणों की घोषित इंजन शक्ति और आयाम समान हैं। HST में हाइड्रोस्टैटिक ड्राइव है और GEAR में यांत्रिक ट्रांसमिशन। केवल शक्ति नहीं, नियंत्रण और उपकरण आवश्यकताओं की तुलना करें। निर्माता के अधिकतम गति के आंकड़े असंगत हैं, इसलिए निश्चित गति तुलना नहीं की गई है।'],
 'pt-br':['LS J27 HST e GEAR: o que muda?','As duas versões têm a mesma potência declarada e dimensões. A HST usa transmissão hidrostática e a GEAR, mecânica. Compare comandos e requisitos dos implementos, além da potência. A fabricante apresenta velocidades máximas divergentes; não há comparação conclusiva de velocidade aqui.'],
 fr:['LS J27 HST et GEAR : quelles différences ?','Les deux versions affichent la même puissance déclarée et les mêmes dimensions. HST utilise une transmission hydrostatique, GEAR une transmission mécanique. Comparez les commandes et les exigences des outils, pas seulement la puissance. Les vitesses maximales annoncées divergent ; aucune comparaison définitive de vitesse n’est proposée.'],
 de:['LS J27 HST und GEAR: Was unterscheidet sie?','Beide Versionen haben dieselbe angegebene Motorleistung und dieselben Abmessungen. HST nutzt einen hydrostatischen Antrieb, GEAR ein mechanisches Getriebe. Vergleichen Sie Bedienung und Geräteanforderungen, nicht nur die Leistung. Die Herstellerangaben zur Höchstgeschwindigkeit widersprechen sich; ein abschließender Geschwindigkeitsvergleich unterbleibt.'],
 ru:['LS J27 HST и GEAR: в чём различие?','Заявленная мощность двигателя и габариты одинаковы. HST использует гидростатическую, а GEAR — механическую трансмиссию. Сравните управление и требования оборудования, а не только мощность. Данные производителя о максимальной скорости противоречат друг другу, поэтому окончательного сравнения скорости нет.'],
 ja:['LS J27 HSTとGEARの違い','両仕様の公表エンジン出力と寸法は同じです。HSTは静油圧式、GEARは機械式変速機を採用しています。出力だけでなく操作方法と作業機の要件を比較してください。メーカーの最高速度の記載に不一致があるため、確定的な速度比較は行いません。'],
 es:['LS J27 HST y GEAR: ¿qué cambia?','Las dos versiones tienen la misma potencia declarada y dimensiones. HST utiliza transmisión hidrostática y GEAR, mecánica. Compare los mandos y las necesidades de los aperos, no solo la potencia. Las cifras de velocidad máxima del fabricante son contradictorias; no se ofrece una comparación definitiva de velocidad.'] }},
 {slug:'tafe-compact',brand:'TAFE',market:'Turkey',models:[{id:'46f5fd77-7b3e-4954-868d-80e90a5b9e19',name:'6020 M',variant:'4WD'},{id:'9686ae98-bf8d-4971-85b6-51b198b711d9',name:'6028 M',variant:'4WD'}],sources:['https://www.tafetractors.com/en-tr/products/tafe-6020m-4wd','https://www.tafetractors.com/en-tr/products/tafe-6028m-4wd'],fields:[{key:'engine_power',unit:'hp',values:['19','24'],label:engine},{key:'engine_displacement',unit:'cm³',values:['952','1318'],label:displacement},{key:'fuel_tank_capacity',unit:'L',values:['23','23'],label:fuel}],copy:{
 en:['TAFE 6020 M and 6028 M 4WD: technical differences','The Türkiye product pages list a larger engine and higher stated engine power for the 6028 M. Both list a 9-forward/3-reverse gearbox and 23-litre tank; clutch descriptions differ. Verify the actual configuration and lift measurement point rather than treating catalogue power as equipment compatibility.'],
 tr:['TAFE 6020 M ve 6028 M 4WD: teknik farklar','Türkiye ürün sayfalarında 6028 M için daha büyük motor hacmi ve daha yüksek motor gücü belirtilir. Her ikisinde 9 ileri/3 geri vites ve 23 litrelik depo bulunur; debriyaj tanımları farklıdır. Katalog gücünü ekipman uyumu saymadan gerçek donanımı ve kaldırma ölçüm noktasını doğrulayın.'],
 zh:['TAFE 6020 M 与 6028 M 4WD：技术差异','土耳其产品页显示 6028 M 的排量和标称功率更大。两款均标注 9 个前进挡、3 个倒挡及 23 升油箱，离合器描述不同。目录功率不能证明机具适配性；应确认实际配置和提升力测量位置。'],
 hi:['TAFE 6020 M और 6028 M 4WD: तकनीकी अंतर','तुर्किये के उत्पाद पृष्ठ 6028 M में अधिक इंजन क्षमता और घोषित शक्ति बताते हैं। दोनों में 9 आगे/3 पीछे गियर तथा 23 लीटर टैंक दर्ज हैं; क्लच विवरण अलग हैं। कैटलॉग शक्ति को उपकरण अनुकूलता न मानें, वास्तविक विन्यास और उठाने की क्षमता के मापन बिंदु की पुष्टि करें।'],
 'pt-br':['TAFE 6020 M e 6028 M 4WD: diferenças técnicas','As páginas da Turquia indicam maior cilindrada e potência declarada para o 6028 M. Ambas registram 9 marchas à frente/3 à ré e tanque de 23 litros; as descrições da embreagem diferem. Confirme a configuração e o ponto de medição do levante, sem supor compatibilidade pelo catálogo.'],
 fr:['TAFE 6020 M et 6028 M 4WD : différences techniques','Les fiches turques indiquent une cylindrée et une puissance déclarée supérieures pour le 6028 M. Les deux modèles ont 9 rapports avant/3 arrière et un réservoir de 23 litres ; les descriptions de l’embrayage diffèrent. Vérifiez la configuration et le point de mesure du relevage, sans déduire la compatibilité des outils de la seule puissance.'],
 de:['TAFE 6020 M und 6028 M 4WD: technische Unterschiede','Die türkischen Produktseiten nennen für den 6028 M größeren Hubraum und höhere angegebene Motorleistung. Beide nennen 9 Vorwärts-/3 Rückwärtsgänge und 23 Liter Tankinhalt; die Kupplungsangaben unterscheiden sich. Prüfen Sie Ausstattung und Hubkraft-Messpunkt, statt Gerätekompatibilität aus der Katalogleistung abzuleiten.'],
 ru:['TAFE 6020 M и 6028 M 4WD: технические различия','На турецких страницах продукции у 6028 M указаны больший рабочий объём и более высокая заявленная мощность. У обоих 9 передач вперёд/3 назад и бак 23 л; описания сцепления различаются. Уточните комплектацию и точку измерения подъёмной силы, не выводя совместимость из мощности.'],
 ja:['TAFE 6020 Mと6028 M 4WDの技術的な違い','トルコ向け製品ページでは6028 Mの排気量と公表出力が大きくなっています。両モデルは前進9段・後進3段、23 Lの燃料タンクと記載され、クラッチの説明は異なります。出力だけで作業機適合性を判断せず、実際の仕様と揚力測定位置を確認してください。'],
 es:['TAFE 6020 M y 6028 M 4WD: diferencias técnicas','Las fichas turcas indican mayor cilindrada y potencia declarada para el 6028 M. Ambas indican 9 marchas adelante/3 atrás y depósito de 23 litros; las descripciones del embrague difieren. Confirme la configuración y el punto de medición de elevación, sin deducir compatibilidad de aperos por la potencia de catálogo.'] }},
 {slug:'yanmar-yt3',brand:'Yanmar',market:'Turkey (manufacturer YT3 model table)',models:[{id:'723d6303-3f78-49c0-bbf0-ba968ac63706',name:'YT347',variant:'YT3 i-HMT; ROPS and CAB configurations'},{id:'a61cb039-23ad-4b0b-9796-0362d68f197f',name:'YT359',variant:'YT3 i-HMT; ROPS and CAB configurations'}],sources:['https://www.yanmar.com/tr/agri/products/tractor/yt3/'],fields:[{key:'engine_gross_power',unit:'PS',values:['44.6','59.7'],label:gross},{key:'engine_net_power',unit:'PS',values:['44.3','56.7'],label:net},{key:'engine_displacement',unit:'cm³',values:['2189','3318'],label:displacement},{key:'fuel_tank_capacity',unit:'L',values:['48','48'],label:fuel}],copy:{
 en:['Yanmar YT347 and YT359: Türkiye specifications','The Türkiye technical table lists higher gross and net power for the YT359, while both models use I-HMT and a 48-litre tank. Gross and net PS are distinct measurements, not the marketing maximum HP. Cab and ROPS configurations can differ in weight and height; check the actual tractor.'],
 tr:['Yanmar YT347 ve YT359: Türkiye teknik özellikleri','Türkiye teknik tablosunda YT359 daha yüksek brüt ve net güce sahiptir; iki modelde de I-HMT ve 48 litrelik depo belirtilir. Brüt ve net PS farklı ölçümlerdir; tanıtımdaki azami HP ile eşdeğer değildir. Kabin ve ROPS düzenleri ağırlık ve yükseklikte farklı olabilir; gerçek traktörü kontrol edin.'],
 zh:['Yanmar YT347 与 YT359：土耳其规格','土耳其技术表显示 YT359 的总功率和净功率均较高。两款均采用 I-HMT，并配有 48 升油箱。总功率与净功率（PS）是不同测量值，不等同于宣传中的最大 HP。驾驶室与 ROPS 配置的重量和高度可能不同，应核实实车。'],
 hi:['Yanmar YT347 और YT359: तुर्किये के विनिर्देश','तुर्किये की तकनीकी तालिका में YT359 की सकल और शुद्ध शक्ति अधिक है। दोनों में I-HMT और 48 लीटर टैंक दर्ज हैं। सकल और शुद्ध PS अलग मापन हैं, प्रचारित अधिकतम HP नहीं। कैब और ROPS विन्यास की ऊँचाई और वजन अलग हो सकते हैं; वास्तविक ट्रैक्टर की पुष्टि करें।'],
 'pt-br':['Yanmar YT347 e YT359: especificações da Turquia','A tabela turca indica potência bruta e líquida maior no YT359. Ambos usam I-HMT e tanque de 48 litros. PS bruto e líquido são medidas distintas, não a potência máxima HP de divulgação. Cabine e ROPS podem alterar peso e altura; confira o trator real.'],
 fr:['Yanmar YT347 et YT359 : caractéristiques pour la Turquie','Le tableau turc indique des puissances brute et nette supérieures pour le YT359 ; les deux modèles utilisent I-HMT et un réservoir de 48 litres. Les mesures brute et nette en PS sont distinctes de la puissance maximale HP commerciale. Cabine et ROPS peuvent modifier poids et hauteur ; vérifiez le tracteur réel.'],
 de:['Yanmar YT347 und YT359: technische Daten für die Türkei','Die türkische Tabelle nennt für den YT359 höhere Brutto- und Nettoleistung. Beide nutzen I-HMT und einen 48-Liter-Tank. Brutto- und Netto-PS sind verschiedene Messgrößen, nicht die beworbene maximale HP-Angabe. Kabine und ROPS können Gewicht und Höhe ändern; prüfen Sie das konkrete Fahrzeug.'],
 ru:['Yanmar YT347 и YT359: характеристики для Турции','В турецкой таблице у YT359 выше полная и полезная мощность. У обоих I-HMT и бак 48 л. Полная и полезная мощность в PS — разные показатели, не рекламная максимальная мощность в HP. Кабина и ROPS могут влиять на массу и высоту; проверьте конкретный трактор.'],
 ja:['Yanmar YT347とYT359：トルコ向け仕様','トルコ向け仕様表ではYT359のグロス・ネット出力が高く、両モデルにI-HMTと48 Lタンクが記載されています。グロスPSとネットPSは異なる測定値であり、宣伝上の最大HPではありません。キャブとROPSでは重量や高さが異なる可能性があるため、実車を確認してください。'],
 es:['Yanmar YT347 y YT359: especificaciones de Turquía','La tabla turca indica mayor potencia bruta y neta para el YT359. Ambos utilizan I-HMT y depósito de 48 litros. La potencia bruta y neta en PS son mediciones distintas, no la potencia máxima publicitaria en HP. Cabina y ROPS pueden cambiar peso y altura; compruebe el tractor concreto.'] }}
 ,{slug:'valtra-n',brand:'Valtra',market:'Europe / UK 2025 manufacturer brochure',models:[{id:'e48a7f20-5b47-4ed0-a3f6-fec831e591a0',name:'N135',variant:'N Series'},{id:'d0e4b7ae-d357-4d19-bf98-9c42faf71ca3',name:'N155e',variant:'N Series EcoPower'},{id:'caa65b80-800a-4bb7-be35-6de62ce318b2',name:'N175',variant:'N Series'}],sources:['https://www.valtra.com/content/dam/Brands/Valtra/en/Products/Brochures/2025/Valtra_Modelrange_brochure_2025_UK_screen-0201.pdf'],fields:[{key:'engine_power_kw',unit:'kW',values:['99','114','121'],label:['Maximum engine power','Azami motor gücü','发动机最大功率','अधिकतम इंजन शक्ति','Potência máxima do motor','Puissance moteur maximale','Maximale Motorleistung','Максимальная мощность двигателя','最大エンジン出力','Potencia máxima del motor']},{key:'engine_boost_power_kw',unit:'kW',values:['107','121','148'],label:['Maximum boost power','Takviyeli azami güç','增功最大功率','बूस्ट के साथ अधिकतम शक्ति','Potência máxima com boost','Puissance maximale avec boost','Maximale Boost-Leistung','Максимальная мощность с форсированием','ブースト時最大出力','Potencia máxima con refuerzo']}],copy:{
 en:['Valtra N135, N155e and N175: power differences','The stated maximum power and maximum boost power are different measures under ISO 14396. The N175 maximum boost of 148 kW is not the field traction boost, which the manufacturer lists separately as 175 hp. Check the transmission and boost conditions before choosing.'],
 tr:['Valtra N135, N155e ve N175: güç farkları','ISO 14396 kapsamındaki azami güç ve takviyeli azami güç ayrı değerlerdir. N175’in 148 kW takviyeli azami gücü, üreticinin tarla çekişi için ayrıca belirttiği 175 hp ile aynı değildir. Model seçmeden önce şanzımanı ve takviye koşullarını kontrol edin.'],
 zh:['Valtra N135、N155e 与 N175：功率差异','ISO 14396 下的最大功率与增功最大功率是不同指标。N175 的 148 kW 增功最大功率不同于制造商单独标注的田间牵引增功 175 hp。选型前请核实传动系统和增功条件。'],
 hi:['Valtra N135, N155e और N175: शक्ति में अंतर','ISO 14396 के अंतर्गत अधिकतम शक्ति और बूस्ट के साथ अधिकतम शक्ति अलग मान हैं। N175 की 148 kW अधिकतम बूस्ट शक्ति खेत में खिंचाव के लिए निर्माता द्वारा अलग से बताए गए 175 hp के समान नहीं है। चुनने से पहले ट्रांसमिशन और बूस्ट की शर्तें जाँचें।'],
 'pt-br':['Valtra N135, N155e e N175: diferenças de potência','A potência máxima e a potência máxima com boost segundo a ISO 14396 são medidas distintas. O boost máximo de 148 kW do N175 não equivale ao boost de tração no campo, informado separadamente como 175 hp. Confira transmissão e condições do boost antes da escolha.'],
 fr:['Valtra N135, N155e et N175 : différences de puissance','La puissance maximale et la puissance maximale avec boost selon ISO 14396 sont distinctes. Les 148 kW avec boost maximal du N175 ne correspondent pas au boost de traction au champ, indiqué séparément à 175 hp. Vérifiez la transmission et les conditions du boost avant de choisir.'],
 de:['Valtra N135, N155e und N175: Leistungsunterschiede','Maximalleistung und maximale Boost-Leistung nach ISO 14396 sind unterschiedliche Angaben. Die 148 kW maximale Boost-Leistung des N175 entsprechen nicht dem separat mit 175 hp angegebenen Boost bei Feldzugkraft. Prüfen Sie Getriebe und Boost-Bedingungen vor der Auswahl.'],
 ru:['Valtra N135, N155e и N175: различия мощности','Максимальная мощность и максимальная мощность с форсированием по ISO 14396 различаются. 148 кВт максимального форсирования N175 не равны форсированию на тяговых работах в поле, отдельно указанному производителем как 175 hp. Уточните трансмиссию и условия форсирования.'],
 ja:['Valtra N135、N155e、N175：出力の違い','ISO 14396に基づく最大出力とブースト時最大出力は別の指標です。N175のブースト時最大出力148 kWは、メーカーが別記する圃場でのけん引時ブースト175 hpとは異なります。選定前に変速機とブースト条件を確認してください。'],
 es:['Valtra N135, N155e y N175: diferencias de potencia','La potencia máxima y la máxima con refuerzo según ISO 14396 son mediciones distintas. Los 148 kW de refuerzo máximo del N175 no equivalen al refuerzo para tracción en campo, que el fabricante indica por separado como 175 hp. Compruebe la transmisión y las condiciones de refuerzo antes de elegir.'] }}
 ,{slug:"solis-s50",brand:"Solis",market:"Türkiye",models:[{"id": "6ecbbd12-b0fd-40e6-a9bf-1c8ea7fa3a8d", "name": "S 50 ST", "variant": "2WD"}, {"id": "c7ce4206-cf30-405e-9de1-ec6491dda11f", "name": "S 50 DT", "variant": "4WD"}],sources:["https://www.yanmar.com/tr/agri/products/solis_tractor/s50/"],fields:[{key:"engine_displacement",unit:"cc",values:["2893","2893"],label:displacement},{key:"fuel_tank_capacity",unit:"L",values:["55","55"],label:fuel},{key:"wheelbase",unit:"mm",values:["1980","2175"],label:wheelbase}],copy:{"en": ["Solis S50 ST and DT: documented differences", "The Türkiye table gives the same displacement and tank capacity, but different wheelbases for 2WD and 4WD. These are not the Stage V version. Confirm actual tyres, equipment and clearance before choosing."], "tr": ["Solis S50 ST ve DT: belgelenmiş farklar", "Türkiye tablosunda motor hacmi ve depo kapasitesi aynı, 2WD ve 4WD dingil mesafeleri farklıdır. Bunlar Stage V modeli değildir. Seçmeden önce gerçek lastik, donanım ve geçiş açıklığını kontrol edin."], "zh": ["Solis S50 ST 与 DT：资料记载的差异", "土耳其技术表中的排量和油箱容量相同，但两驱与四驱轴距不同。这并非 Stage V 版本。选型前请核实实际轮胎、配置及通行净空。"], "hi": ["Solis S50 ST और DT: दर्ज अंतर", "तुर्किये की तालिका में इंजन क्षमता और टैंक समान हैं, लेकिन 2WD और 4WD का व्हीलबेस अलग है। ये Stage V संस्करण नहीं हैं। चयन से पहले वास्तविक टायर, उपकरण और निकासी की जगह जाँचें।"], "pt-br": ["Solis S50 ST e DT: diferenças documentadas", "A tabela da Turquia indica a mesma cilindrada e capacidade do tanque, mas distâncias entre eixos diferentes para 2WD e 4WD. Não são as versões Stage V. Confira pneus, equipamentos e espaço de passagem antes de escolher."], "fr": ["Solis S50 ST et DT : différences documentées", "Le tableau turc indique la même cylindrée et la même capacité de réservoir, mais des empattements différents en 2WD et 4WD. Il ne s’agit pas des versions Stage V. Vérifiez les pneus, les équipements et le dégagement réel avant de choisir."], "de": ["Solis S50 ST und DT: dokumentierte Unterschiede", "Die türkische Tabelle nennt gleichen Hubraum und Tankinhalt, aber unterschiedliche Radstände für 2WD und 4WD. Dies sind nicht die Stage-V-Versionen. Prüfen Sie vor der Auswahl Reifen, Ausstattung und tatsächliche Durchfahrtsmaße."], "ru": ["Solis S50 ST и DT: документированные различия", "В турецкой таблице указаны одинаковый объём двигателя и бака, но разная колёсная база для 2WD и 4WD. Это не версии Stage V. Перед выбором проверьте шины, комплектацию и фактические габариты проезда."], "ja": ["Solis S50 STとDT：資料に基づく違い", "トルコ向け仕様表では排気量と燃料タンク容量は同じですが、2WDと4WDのホイールベースは異なります。Stage V仕様ではありません。選定前に実際のタイヤ、装備、通過寸法を確認してください。"], "es": ["Solis S50 ST y DT: diferencias documentadas", "La tabla turca indica igual cilindrada y capacidad del depósito, pero distintas distancias entre ejes para 2WD y 4WD. No son versiones Stage V. Compruebe los neumáticos, el equipamiento y el espacio real de paso antes de elegir."]}}
 ,{enabled:false,slug:"steyr-cervus",brand:"Steyr",market:"International (STEYR 2025 brochure)",models:[{"id": "7aa14e10-4b60-428a-bb00-2abc7ee66b6d", "name": "6360 CERVUS CVT", "variant": "CERVUS CVT"}, {"id": "cd6e4a74-d72b-47c4-8881-3de834f235f3", "name": "6390 CERVUS CVT", "variant": "CERVUS CVT"}, {"id": "d9af6dd9-6768-4d0b-8484-0b537250874b", "name": "6440 CERVUS CVT", "variant": "CERVUS CVT"}],sources:["https://cnhi-p-001-delivery.sitecorecontenthub.cloud/api/public/content/5f70203baa834372905d759fe9fd706f?v=fc8d3927"],fields:[{key:"engine_max_power_at_1800_hp",unit:"hp",values:["360","390","435"],label:["Maximum engine power at 1,800 rpm", "1.800 dev/dak azami motor gücü", "1,800 rpm 时的最大功率", "1,800 rpm पर अधिकतम इंजन शक्ति", "Potência máxima a 1.800 rpm", "Puissance maximale à 1 800 tr/min", "Maximalleistung bei 1.800 U/min", "Максимальная мощность при 1 800 об/мин", "1,800 rpm時の最大出力", "Potencia máxima a 1.800 rpm"]},{key:"engine_max_torque",unit:"Nm",values:["1616","1750","1851"],label:["Maximum torque at 1,400 rpm", "1.400 dev/dak azami tork", "1,400 rpm 时的最大扭矩", "1,400 rpm पर अधिकतम टॉर्क", "Torque máximo a 1.400 rpm", "Couple maximal à 1 400 tr/min", "Maximales Drehmoment bei 1.400 U/min", "Максимальный крутящий момент при 1 400 об/мин", "1,400 rpm時の最大トルク", "Par máximo a 1.400 rpm"]}],copy:{"en": ["STEYR CERVUS CVT: documented power differences", "The international brochure lists maximum power at 1,800 rpm and maximum torque at 1,400 rpm. Rated power at 2,000 rpm is a separate measurement. Confirm the actual configuration and local availability."], "tr": ["STEYR CERVUS CVT: belgelenmiş güç farkları", "Uluslararası broşürde azami güç 1.800 dev/dak, azami tork 1.400 dev/dak için verilir. 2.000 dev/dak anma gücü ayrı ölçümdür. Gerçek donanımı ve yerel bulunabilirliği doğrulayın."], "zh": ["STEYR CERVUS CVT：资料记载的功率差异", "国际版手册标注 1,800 rpm 时的最大功率与 1,400 rpm 时的最大扭矩。2,000 rpm 时的额定功率是另一项测量。请核实实际配置及当地供应情况。"], "hi": ["STEYR CERVUS CVT: दर्ज शक्ति अंतर", "अंतरराष्ट्रीय ब्रोशर में अधिकतम शक्ति 1,800 rpm और अधिकतम टॉर्क 1,400 rpm पर दिया गया है। 2,000 rpm पर रेटेड शक्ति अलग मापन है। वास्तविक विन्यास और स्थानीय उपलब्धता की पुष्टि करें।"], "pt-br": ["STEYR CERVUS CVT: diferenças de potência documentadas", "O catálogo internacional informa potência máxima a 1.800 rpm e torque máximo a 1.400 rpm. A potência nominal a 2.000 rpm é outra medição. Confirme a configuração real e a disponibilidade local."], "fr": ["STEYR CERVUS CVT : différences de puissance documentées", "La brochure internationale indique la puissance maximale à 1 800 tr/min et le couple maximal à 1 400 tr/min. La puissance nominale à 2 000 tr/min est une autre mesure. Vérifiez la configuration réelle et la disponibilité locale."], "de": ["STEYR CERVUS CVT: dokumentierte Leistungsunterschiede", "Der internationale Prospekt nennt die Maximalleistung bei 1.800 U/min und das maximale Drehmoment bei 1.400 U/min. Die Nennleistung bei 2.000 U/min ist eine separate Messgröße. Prüfen Sie Ausstattung und lokale Verfügbarkeit."], "ru": ["STEYR CERVUS CVT: документированные различия мощности", "В международном каталоге максимальная мощность указана при 1 800 об/мин, максимальный крутящий момент — при 1 400 об/мин. Номинальная мощность при 2 000 об/мин является отдельным показателем. Уточните комплектацию и местную доступность."], "ja": ["STEYR CERVUS CVT：資料に基づく出力の違い", "国際向けカタログには1,800 rpm時の最大出力と1,400 rpm時の最大トルクが記載されています。2,000 rpm時の定格出力は別の測定値です。実際の仕様と地域での入手可否を確認してください。"], "es": ["STEYR CERVUS CVT: diferencias de potencia documentadas", "El folleto internacional indica potencia máxima a 1.800 rpm y par máximo a 1.400 rpm. La potencia nominal a 2.000 rpm es otra medición. Confirme la configuración real y la disponibilidad local."]}}
 ,STEYR_IMPULS_FAMILY
];
const numeric=(s:string)=>/^\d+(?:\.\d+)?$/.test(s)&&Number.isFinite(Number(s));
// Explicit same-domain aliases, reviewed for these two Türkiye product pages only.
const tafeSourceAliases:Readonly<Record<string,string>>={
 'https://tafetractors.com/en-tr/products/tafe-6020m-4wd':'https://www.tafetractors.com/en-tr/products/tafe-6020m-4wd',
 'https://tafetractors.com/en-tr/products/tafe-6028m-4wd':'https://www.tafetractors.com/en-tr/products/tafe-6028m-4wd',
};
export function reviewedFamilySourceUrl(url:string):string{return Object.hasOwn(tafeSourceAliases,url)?tafeSourceAliases[url]:url;}
// Pin exact catalogue measurement contexts observed in the 29 Nov public-data review.
// A new context/RPM requires a fresh source review, even if the number is unchanged.
function expectedContext(family:string,key:string,model:TractorRecord):string|null|undefined{
 if(family==='steyr-impuls'){
  if(key==='engine_rated_power_ece_r120_kw')return 'ECE R120, nominal power';
  if(key==='engine_max_power_ece_r120_kw')return 'ECE R120, maximum power';
  if(key==='engine_rated_power_ece_r120_cv'||key==='engine_max_power_ece_r120_cv')return 'ECE R120; CV metric horsepower, not mechanical hp';
  if(key==='engine_max_torque')return 'At 1300 engine rpm; manufacturer data';
  if(['engine_max_power_rpm','engine_max_torque_rpm','fuel_tank_capacity'].includes(key))return 'manufacturer model-specific specification; international range';
 }
 if(family==='ls-j27')return 'J27 '+model.variant+' factory specification';
 if(family==='tafe-compact')return null;
 if(family==='solis-s50'){
  if(key==='engine_displacement')return 'Manufacturer displacement, cc';
  if(key==='fuel_tank_capacity')return 'Manufacturer listed';
  if(key==='wheelbase')return model.variant+' only';
 }
 if(family==='yanmar-yt3'){
  if(key==='engine_displacement')return null;
  if(key==='engine_gross_power'||key==='engine_net_power')return 'Manufacturer exact-model gross/net power in PS, do not confuse with marketing horsepower';
  if(key==='fuel_tank_capacity')return 'Yanmar Türkiye model-özel YT347/YT359 ortak tablo; '+model.model_name+' sütunu; teknik özellik lastik/kabin seçenekleriyle değişebilir';
 }
 if(family==='valtra-n'){
  if(key==='engine_boost_power_kw')return 'Boost operating conditions apply';
  if(key==='engine_power_kw')return model.model_name==='N155e'?'EcoPower mode; 2025 N Series table':'N Series; 2025 brochure';
 }
 return undefined;
}
// Require exact current identity, matching approved source-backed catalogue facts, no other conflicting values.
export function reviewedFamilyFor(tractor:TractorRecord,catalog:readonly TractorRecord[]){
 const family=reviewedFamilies.find(f=>f.models.some(m=>m.id===tractor.tractor_id));
 if(!family||family.enabled===false)return null;
 if(new Set(catalog.map(t=>t.tractor_id)).size!==catalog.length||new Set(catalog.map(t=>t.slug)).size!==catalog.length)return null;
 const models=family.models.map(m=>catalog.find(t=>t.tractor_id===m.id&&t.brand_name===family.brand&&t.model_name===m.name&&t.variant===m.variant&&t.market===family.market&&t.model_year===null&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t.slug)));
 if(models.some(t=>!t))return null;
 const matched=models as TractorRecord[];
 if(!matched.some(t=>t.tractor_id===tractor.tractor_id&&t.slug===tractor.slug&&t.brand_name===tractor.brand_name&&t.model_name===tractor.model_name&&t.variant===tractor.variant&&t.market===tractor.market&&t.model_year===tractor.model_year))return null;
 const evidence=matched.map(passport);
 const exactImpulsEvidence=(i:number,s:TractorRecord["specifications"][number])=>family.slug!=="steyr-impuls"||(s.source_type==="manufacturer_specification"&&s.evidence_text?.includes("Model: "+matched[i].model_name+";")===true);
 // Textual claims also depend on the exact public source, not only numeric rows.
 const additional=(i:number,key:string,value:string,unit:string|null)=>{
  const allowed=family.sources.length===family.models.length?[family.sources[i]]:family.sources;
  const raw=matched[i].specifications.filter(s=>s.canonical_key?.trim()===key);
  const norm=(v:string|null)=>v?.trim().toLowerCase()??null;
  const context=family.slug==="ls-j27"?"J27 "+matched[i].variant+" factory specification":family.slug==="valtra-n"?"N175: 201 HP only Sigma Power PTO boost; 175 HP field traction":family.slug==="steyr-impuls"?"Alternative transmission configurations; not fitted simultaneously":null;
  return raw.length>0&&raw.every(s=>exactImpulsEvidence(i,s)&&!isUnresolvedComparisonSpec(matched[i],s)&&norm(s.spec_value)===norm(value)&&norm(s.unit)===norm(unit)&&s.rated_rpm===null&&s.measurement_standard===context&&evidence[i].some(e=>e.id===s.spec_id&&e.provenance==="manufacturer"&&allowed.includes(reviewedFamilySourceUrl(e.url))))&&evidence[i].some(e=>e.key===key&&norm(e.value)===norm(value)&&norm(e.unit)===norm(unit)&&e.provenance==='manufacturer'&&allowed.includes(reviewedFamilySourceUrl(e.url)));
 };
 if(family.slug==='steyr-impuls'&&!matched.every((_,i)=>additional(i,'transmission_type','S-Control CVT or S-Control 8 DCT',null)))return null;
 if(family.slug==='ls-j27'&&(!additional(0,'transmission_type','HST',null)||!additional(1,'transmission_type','Mechanical',null)))return null;
 if(family.slug==='tafe-compact'&&(!additional(0,'clutch_type','Dual',null)||!additional(1,'clutch_type','Single',null)||!matched.every((_,i)=>additional(i,'transmission_gear_configuration','9 F + 3 R',null))))return null;
 if(family.slug==='yanmar-yt3'&&!matched.every((_,i)=>additional(i,'transmission_type','I-HMT',null)))return null;
 if(family.slug==='valtra-n'&&!additional(2,'engine_boost_power_field_hp','175','HP'))return null;
 const rows=family.fields.map(field=>{
  const cells=matched.map((t,i)=>{
   const all=t.specifications.filter(s=>s.canonical_key?.trim()===field.key);
   if(!all.length||all.some(s=>!exactImpulsEvidence(i,s)||isUnresolvedComparisonSpec(t,s)||s.unit?.trim().toLowerCase()!==field.unit.toLowerCase()||!numeric(s.spec_value.trim())||Number(s.spec_value)!==Number(field.values[i])))return null;
   const allowed=family.sources.length===family.models.length?[family.sources[i]]:family.sources;
   const context=expectedContext(family.slug,field.key,t);
   if(context===undefined||all.some(s=>s.measurement_standard!==context||s.rated_rpm!==null))return null;
   const approvedIds=new Set(evidence[i].filter(e=>e.provenance==="manufacturer"&&allowed.includes(reviewedFamilySourceUrl(e.url))).map(e=>e.id));
   if(all.some(s=>!approvedIds.has(s.spec_id)))return null;
   const candidates=evidence[i].filter(s=>allowed.includes(reviewedFamilySourceUrl(s.url))&&s.key===field.key&&s.provenance==='manufacturer'&&s.unit?.trim().toLowerCase()===field.unit.toLowerCase()&&numeric(s.value)&&Number(s.value)===Number(field.values[i])&&s.context===context&&s.rpm===null);
   if(!candidates.length)return null;
   return {...candidates[0],url:reviewedFamilySourceUrl(candidates[0].url)};
  });
  return {field,cells};
 });
 if(rows.some(row=>row.cells.some(c=>!c)))return null;
 return {family,models:matched,rows};
}

/** Metadata must describe the actual visible panel, not a held candidate. */
const familyCue:Record<Locale,string>={en:'Compare documented model differences.',tr:'Belgelenmiş model farklarını karşılaştırın.',zh:'比较有资料依据的车型差异。',hi:'दर्ज मॉडल अंतरों की तुलना करें।','pt-br':'Compare diferenças documentadas entre modelos.',fr:'Comparez les différences documentées entre modèles.',de:'Dokumentierte Modellunterschiede vergleichen.',ru:'Сравните подтверждённые источниками различия моделей.',ja:'資料に基づく機種の違いを比較。',es:'Compara diferencias documentadas entre modelos.'};
export function reviewedFamilyCurrentPower(family:ReturnType<typeof reviewedFamilyFor>,tractorId:string,lang:Locale){
 if(!family||family.family.slug!=="steyr-impuls")return null;
 const i=family.models.findIndex(m=>m.tractor_id===tractorId);
 if(i<0)return null;
 const rated=family.rows.find(r=>r.field.key==="engine_rated_power_ece_r120_kw")?.cells[i];
 const maximum=family.rows.find(r=>r.field.key==="engine_max_power_ece_r120_kw")?.cells[i];
 if(!rated||!maximum)return null;
 return {text:impulsPowerText(lang,rated.value,maximum.value),sourceUrl:rated.url};
}
export function reviewedFamilySearchDescription(description:string, family:ReturnType<typeof reviewedFamilyFor>,lang:Locale,tractorId?:string):string {
 // The approved LS table distinguishes the transmissions and lists mass without ballast.
 if(lang==="de" && family?.family.slug==="ls-j27" && tractorId && description.trim()){
   const index=family.models.findIndex(model=>model.tractor_id===tractorId);
   const variant=family.models[index]?.variant;
   const weight=family.rows.find(row=>row.field.key==="weight_kg")?.cells[index];
   if(weight && (variant==="GEAR" || variant==="HST")){
     const drive=variant==="GEAR"?"Schaltgetriebe":"Hydrostatgetriebe";
     return `LS Tractor J27 ${variant} mit ${drive}: LS nennt ${weight.value} kg ohne Ballast. Technische Daten und Unterschiede zwischen GEAR und HST im Vergleich.`;
   }
 }
 const power=tractorId?reviewedFamilyCurrentPower(family,tractorId,lang):null;
 if(power&&!description.includes(power.text)&&description.length+1+power.text.length<=160)description+=" "+power.text;
 const cue=familyCue[lang];
 const existingCompareCue:Partial<Record<Locale,string[]>>={en:['Compare models.'],tr:['Modelleri karşılaştırın.'],de:['Modelle vergleichen.','Varianten vergleichen.'],hi:['मॉडल की तुलना करें।'],'pt-br':['Compare modelos.'],es:['Compara modelos.'],fr:['Comparez les modèles.'],ru:['Сравните модели.']};
 if(!family||!description.trim()||!cue||description.includes(cue)||existingCompareCue[lang]?.some(text=>description.includes(text))||description.length+1+cue.length>160)return description;
 return description+' '+cue;
}

/** Original editorial decision guidance is displayed only for a fully validated
 * family panel. Advice is not an extra measured specification or dealer endorsement. */
const FAMILY_DECISION_COPY:Record<Locale,readonly [string,string,string,string,string,string,string]>={
  "en": [
    "What should I check before choosing?",
    "How to choose between HST and GEAR",
    "Ask the dealer to demonstrate low-speed control and repeated direction changes for the exact transmission. Check the implement's required PTO speed and power in its manual. The same stated engine power does not establish equal PTO or drawbar performance; the table is not a fuel-use test.",
    "How to choose between the two compact 4WD models",
    "For an orchard or narrow plot, measure the actual passage width and turning space. Compare implement width, loaded mass and the tractor's lift rating at the same measurement point. The difference in stated engine power alone does not establish that the larger model will handle a particular implement.",
    "Which N Series power figure applies to my job?",
    "For sustained work, ask which power rating and engine mode apply. For a PTO-driven implement, check documented PTO output at the required speed, not maximum engine boost. For traction work, verify the traction-specific rating and conditions. Do not treat the N175's maximum boost figure as continuously available at the drawbar."
  ],
  "tr": [
    "Model seçmeden önce neyi kontrol etmeliyim?",
    "HST ile GEAR arasında nasıl seçim yapılır?",
    "Bayiden tam şanzıman tipinde düşük hız kontrolünü ve tekrarlı yön değişimini göstermesini isteyin. Ekipman kılavuzundan gerekli PTO devrini ve gücü kontrol edin. Aynı beyan edilen motor gücü, aynı PTO veya çeki performansını kanıtlamaz; tablo yakıt tüketimi testi değildir.",
    "İki kompakt 4WD model arasında nasıl seçim yapılır?",
    "Bahçe veya dar parsel için gerçek geçiş genişliğini ve dönüş alanını ölçün. Ekipman genişliğini, yüklü ağırlığını ve traktörün aynı ölçüm noktasındaki kaldırma kapasitesini karşılaştırın. Beyan edilen motor gücü farkı, büyük modelin belirli bir ekipmanı kullanabileceğini tek başına kanıtlamaz.",
    "İşim için hangi N Serisi güç değeri geçerli?",
    "Sürekli çalışmada hangi güç beyanının ve motor modunun geçerli olduğunu sorun. PTO tahrikli ekipman için azami motor takviyesi yerine gerekli devirde belgelenmiş PTO çıkış gücünü kontrol edin. Çekiş işlerinde çekişe özel güç beyanını ve koşulları doğrulayın. N175'in azami takviyeli gücünü çeki demirinde sürekli kullanılabilir güç olarak kabul etmeyin."
  ],
  "zh": [
    "选型前应核实什么？",
    "如何在 HST 和 GEAR 之间选择？",
    "请经销商展示对应传动配置的低速控制和频繁换向表现。按机具说明书核对所需 PTO 转速及功率。相同的标称发动机功率不能证明 PTO 或牵引性能相同；本表不是油耗试验。",
    "如何在两款紧凑型四驱拖拉机之间选择？",
    "对于果园或狭窄地块，实际测量通道宽度和转弯空间。比较机具宽度、负载质量及相同测量位置的提升能力。标称发动机功率差异不能单独证明较大型号适配某一机具。",
    "作业时应采用 N 系列的哪个功率值？",
    "持续作业时核实适用的功率等级与发动机模式。PTO 机具应核对所需转速下有资料依据的 PTO 输出功率，而非发动机最大增功。牵引作业应核实牵引专用功率及条件。不能把 N175 最大增功视为牵引杆持续可用功率。"
  ],
  "hi": [
    "चुनने से पहले क्या जाँचें?",
    "HST और GEAR में कैसे चुनें?",
    "डीलर से उसी ट्रांसमिशन के कम गति नियंत्रण और बार-बार दिशा बदलने का प्रदर्शन माँगें। उपकरण की पुस्तिका में आवश्यक PTO गति और शक्ति देखें। समान घोषित इंजन शक्ति से समान PTO या खिंचाव प्रदर्शन सिद्ध नहीं होता; यह तालिका ईंधन खपत परीक्षण नहीं है।",
    "दो कॉम्पैक्ट 4WD मॉडलों में कैसे चुनें?",
    "बाग या संकरे खेत के लिए वास्तविक रास्ते की चौड़ाई और मोड़ की जगह मापें। उपकरण की चौड़ाई, भार सहित वजन और समान मापन बिंदु पर उठाने की क्षमता की तुलना करें। घोषित इंजन शक्ति का अंतर किसी खास उपकरण की अनुकूलता सिद्ध नहीं करता।",
    "मेरे काम में N सीरीज़ की कौन सी शक्ति लागू है?",
    "लगातार काम के लिए लागू शक्ति रेटिंग और इंजन मोड पूछें। PTO उपकरण के लिए अधिकतम इंजन बूस्ट की बजाय आवश्यक गति पर दस्तावेज़ित PTO आउटपुट देखें। खिंचाव के काम में खिंचाव-विशिष्ट रेटिंग और शर्तें जाँचें। N175 के अधिकतम बूस्ट को ड्रॉबार पर लगातार उपलब्ध शक्ति न मानें।"
  ],
  "pt-br": [
    "O que conferir antes de escolher?",
    "Como escolher entre HST e GEAR?",
    "Peça uma demonstração do controle em baixa velocidade e das inversões repetidas com a transmissão exata. Confira a rotação e a potência exigidas na TDP no manual do implemento. A mesma potência declarada do motor não prova desempenho igual na TDP ou na barra de tração; a tabela não é um ensaio de consumo.",
    "Como escolher entre os dois compactos 4WD?",
    "Em pomares ou áreas estreitas, meça a largura real das passagens e o espaço para manobras. Compare a largura do implemento, sua massa carregada e a capacidade de levante no mesmo ponto de medição. A diferença de potência declarada não comprova, por si só, a compatibilidade com um implemento específico.",
    "Qual potência da Série N se aplica ao meu trabalho?",
    "Para serviço contínuo, confirme a potência aplicável e o modo do motor. Para implementos acionados pela TDP, confira a potência documentada na rotação exigida, não o boost máximo do motor. Em tração, verifique a potência específica e suas condições. Não trate o boost máximo do N175 como potência disponível continuamente na barra de tração."
  ],
  "fr": [
    "Que vérifier avant de choisir ?",
    "Comment choisir entre HST et GEAR ?",
    "Demandez une démonstration à basse vitesse et lors d’inversions répétées avec la transmission exacte. Consultez le manuel de l’outil pour la vitesse et la puissance requises à la prise de force. Une puissance moteur déclarée identique ne prouve pas les mêmes performances à la prise de force ou à la barre de traction ; ce tableau n’est pas un essai de consommation.",
    "Comment choisir entre les deux compacts 4RM ?",
    "Dans un verger ou une parcelle étroite, mesurez la largeur réelle des passages et l’espace de manœuvre. Comparez la largeur et la masse en charge de l’outil ainsi que la capacité de relevage au même point de mesure. L’écart de puissance moteur déclarée ne suffit pas à prouver la compatibilité avec un outil précis.",
    "Quelle puissance de la série N correspond à mon travail ?",
    "Pour un travail continu, vérifiez la puissance applicable et le mode moteur. Pour un outil entraîné par la prise de force, consultez la puissance documentée au régime requis, pas le boost moteur maximal. En traction, vérifiez la puissance spécifique et ses conditions. Le boost maximal du N175 ne doit pas être assimilé à une puissance continue à la barre de traction."
  ],
  "de": [
    "Was sollte ich vor der Auswahl prüfen?",
    "Wie wähle ich zwischen HST und GEAR?",
    "Lassen Sie sich die Langsamfahrt und häufige Richtungswechsel mit dem konkreten Getriebe vorführen. Prüfen Sie die erforderliche Zapfwellendrehzahl und -leistung im Gerätehandbuch. Gleiche angegebene Motorleistung belegt keine gleiche Zapfwellen- oder Zugleistung; diese Tabelle ist kein Verbrauchstest.",
    "Wie wähle ich zwischen den beiden 4WD-Kompakttraktoren?",
    "Messen Sie im Obstbau oder auf schmalen Flächen die tatsächliche Durchfahrtsbreite und den Wendebereich. Vergleichen Sie Gerätebreite, beladene Masse und Hubkraft am gleichen Messpunkt. Der Unterschied der angegebenen Motorleistung allein belegt keine Eignung für ein bestimmtes Gerät.",
    "Welche Leistungsangabe der N-Serie gilt für meine Arbeit?",
    "Klären Sie bei Dauerarbeit die zutreffende Leistungsangabe und den Motormodus. Bei Zapfwellengeräten zählt die dokumentierte Zapfwellenleistung bei erforderlicher Drehzahl, nicht der maximale Motorboost. Prüfen Sie bei Zugarbeiten die dafür geltende Leistung und Bedingungen. Der maximale Boost des N175 ist keine dauerhaft an der Zugvorrichtung verfügbare Leistung."
  ],
  "ru": [
    "Что проверить перед выбором?",
    "Как выбрать между HST и GEAR?",
    "Попросите показать управление на малой скорости и частую смену направления с конкретной трансмиссией. Проверьте по руководству орудия требуемую частоту вращения и мощность ВОМ. Одинаковая заявленная мощность двигателя не доказывает равную мощность ВОМ или тяговые характеристики; таблица не является испытанием расхода топлива.",
    "Как выбрать между двумя компактными моделями 4WD?",
    "В саду или на узком участке измерьте фактическую ширину проходов и место для разворота. Сравните ширину орудия, массу с грузом и грузоподъёмность в одинаковой точке измерения. Разница заявленной мощности двигателя сама по себе не доказывает совместимость с конкретным орудием.",
    "Какой показатель мощности серии N подходит для моей работы?",
    "Для длительной работы уточните применимую мощность и режим двигателя. Для орудий с приводом от ВОМ проверьте документированную мощность ВОМ при требуемой частоте вращения, а не максимальную форсированную мощность двигателя. Для тяговых работ проверьте специальные показатели и условия. Максимальная форсированная мощность N175 не является постоянно доступной мощностью на тяговом устройстве."
  ],
  "ja": [
    "選定前に何を確認すべきですか？",
    "HSTとGEARはどう選ぶ？",
    "該当する変速機で低速操作と頻繁な前後進切替の実演を依頼してください。作業機の取扱説明書で必要なPTO回転数と出力を確認します。公表エンジン出力が同じでもPTO出力やけん引性能が等しいとは限らず、この表は燃費試験ではありません。",
    "2つの小型4WDモデルはどう選ぶ？",
    "果樹園や狭い区画では通路の実幅と旋回スペースを測定します。作業機の幅、積載時の質量、同じ測定位置での揚力を比較してください。公表エンジン出力の差だけでは特定の作業機との適合性は確認できません。",
    "Nシリーズのどの出力値が作業に適用される？",
    "連続作業では適用される出力値とエンジンモードを確認します。PTO駆動の作業機では最大エンジンブーストではなく、必要回転数での資料に基づくPTO出力を確認してください。けん引作業では専用の出力値と条件を確認し、N175の最大ブーストをけん引部で連続利用できる出力とみなさないでください。"
  ],
  "es": [
    "¿Qué comprobar antes de elegir?",
    "¿Cómo elegir entre HST y GEAR?",
    "Solicite una demostración de control a baja velocidad y cambios repetidos de sentido con la transmisión concreta. Compruebe las revoluciones y potencia de TDF requeridas en el manual del apero. La misma potencia declarada del motor no demuestra igualdad de rendimiento en la TDF o barra de tiro; esta tabla no es una prueba de consumo.",
    "¿Cómo elegir entre los dos compactos 4WD?",
    "En huertos o parcelas estrechas, mida la anchura real de los pasos y el espacio de giro. Compare la anchura del apero, su masa cargada y la capacidad de elevación en el mismo punto de medición. La diferencia de potencia declarada no demuestra por sí sola compatibilidad con un apero concreto.",
    "¿Qué potencia de la serie N corresponde a mi trabajo?",
    "Para trabajo sostenido, confirme la potencia aplicable y el modo del motor. Para aperos accionados por la TDF, compruebe la potencia documentada en la TDF al régimen requerido, no el refuerzo máximo del motor. En tracción, verifique la potencia específica y sus condiciones. No considere el refuerzo máximo del N175 potencia disponible continuamente en la barra de tiro."
  ]
};
export function reviewedFamilyDecisionNote(data:ReturnType<typeof reviewedFamilyFor>,lang:Locale){
 if(!data)return null;
 if(data.family.slug==="steyr-impuls"){
  const [question,answer]=STEYR_IMPULS_DECISION[lang];
  return {heading:question,question,answer};
 }
 const slots:Readonly<Record<string,number>>={"ls-j27":1,"tafe-compact":3,"valtra-n":5};
 const i=slots[data.family.slug];
 if(!i)return null;
 const c=FAMILY_DECISION_COPY[lang];
 return {heading:c[0],question:c[i],answer:c[i+1]};
}

// User actions on the existing comparison route, not additional indexed pages.
const FAMILY_COMPARE_COPY:Record<Locale,readonly [string,string]>={
  "en": [
    "Open full side-by-side comparison",
    "Compare {a} with {b}"
  ],
  "tr": [
    "Ayrıntılı yan yana karşılaştırma",
    "{a} ile {b} karşılaştır"
  ],
  "zh": [
    "打开完整并排对比",
    "对比 {a} 与 {b}"
  ],
  "hi": [
    "पूरी साथ-साथ तुलना खोलें",
    "{a} और {b} की तुलना करें"
  ],
  "pt-br": [
    "Abrir comparação completa lado a lado",
    "Comparar {a} com {b}"
  ],
  "fr": [
    "Ouvrir le comparatif détaillé côte à côte",
    "Comparer {a} avec {b}"
  ],
  "de": [
    "Vollständigen Direktvergleich öffnen",
    "{a} mit {b} vergleichen"
  ],
  "ru": [
    "Открыть полное сравнение",
    "Сравнить {a} и {b}"
  ],
  "ja": [
    "詳細な横並び比較を開く",
    "{a} と {b} を比較"
  ],
  "es": [
    "Abrir comparación completa lado a lado",
    "Comparar {a} con {b}"
  ]
};
export function reviewedFamilyPairLinks(data:ReturnType<typeof reviewedFamilyFor>,tractorId:string,lang:Locale){
 if(!data)return null;
 const models=data.models;
 const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
 if(models.length<2||new Set(models.map(m=>m.tractor_id)).size!==models.length||models.some(m=>!uuid.test(m.tractor_id)))return null;
 const current=models.find(m=>m.tractor_id===tractorId);
 if(!current)return null;
 const identity=(m:TractorRecord)=>[m.brand_name+" "+m.model_name,m.variant].filter(Boolean).join(" · ");
 const [heading,label]=FAMILY_COMPARE_COPY[lang];
 const links=models.filter(m=>m.tractor_id!==tractorId).map(m=>{
  const params=new URLSearchParams({left:current.tractor_id,right:m.tractor_id});
  return {id:m.tractor_id,href:localizedPath(lang,"/compare/")+"?"+params.toString(),label:label.replace(/\{([ab])\}/g,(_,key)=>identity(key==="a"?current:m))};
 });
 return {heading,links};
}
