# TractorVS toplu fotoğraf tamamlama

30 Kasım 2026

**Durum:** Fotoğraf kaynakları, katalog eşleştirmeleri ve yerel dosyalar çalışma dalında hazırlandı. CI, birleştirme ve canlı yayına alma henüz tamamlanmadı. Bu belge canlı sitede yayınlandığı anlamına gelmez.

## Ölçülen sonuç

Başlangıçtaki **36 markaya ait 304 eksik katalog kaydının tamamı incelendi**. Batı araştırması 134 kaydı, Asya araştırması 169 kaydı kapsadı. Önceki çalışmadan kurtarılan IRUM kaydıyla başlangıç envanterinin 304 satırı tamamlandı. Kabul edilen kaynak veya OEM aile kanıtı bulunan **51 kayıt** bu pakette fotoğraf kazandı.

| Ölçüm | Sonuç |
| --- | ---: |
| Yayımlanmış katalog kaydı | 495 |
| Başlangıçta fotoğraflı kayıt | 191 |
| Başlangıçta eksik kayıt | 304 |
| Bu pakette fotoğraf kazanan kayıt | 51 |
| Kaldırılan yanlış HSX → CL eşleşmesi | 1 |
| Çalışma dalında fotoğraflı kayıt | **241** |
| Uygun fotoğrafı hâlâ eksik kayıt | **254** |
| Yeni eklenen fotoğraf kaynağı | **13** |
| Eklenen JPEG dosyası | **157** |
| Mevcut kaynaklar için tamamlanan eksik JPEG | **118** |

Hesap: **191 + 51 − 1 = 241** fotoğraflı kayıt ve **495 − 241 = 254** eksik kayıt. Sayılar katalog UUID’leri ve önceki/sonraki fotoğraf kayıtlarından yeniden hesaplandı. JSON kanıt dosyası önceki fotoğraflı kayıtları, eklenenleri, kaldırılanı ve kalanları ayrı satır listeleriyle içerir.

## Fotoğraf paketi

13 kaynak için **39 gerçek 480/960/1920 piksel JPEG türevi** hazırlandı. Bunlara mevcut 60 fotoğraf kaynağının eksik **118 dosyası** eklendi. Toplam **157 dosyanın** yolu, boyutu, SHA-256 özeti, kaynak sayfası ve lisansı JSON manifestinde kayıtlıdır. Kaynak sayısı 179’dan 192’ye çıktı. Bir kaynak birden çok açıkça etiketli katalog kaydında kullanılabildiği için fotoğraf kaynağı sayısı ile fotoğraflı katalog kaydı sayısı aynı değildir.

Önceki sohbetten kurtarılan üç fotoğraf da pakete dahildir:

| Fotoğraftaki model | Fotoğrafçı ve kaynak | Lisans |
| --- | --- | --- |
| IRUM TAGRO 102 | [MarcelX42](https://commons.wikimedia.org/wiki/File:IRUM_Tagro_102_Agritechnica_2019_-_Front_and_right_side.jpg) | CC BY-SA 4.0 |
| Versatile 365 | [MarcelX42](https://commons.wikimedia.org/wiki/File:Versatile_365_Agritechnica_2017_-_Front_and_right_side.jpg) | CC BY-SA 4.0 |
| Versatile 405 | [MarcelX42](https://commons.wikimedia.org/wiki/File:Versatile_405_Agritechnica_2017_-_Front_and_right_side.jpg) | CC BY-SA 4.0 |

Eski pakette 1920 adı taşıyan bazı dosyalar 960 piksel türevinin aynısıydı. Bu üç fotoğrafın asılları indirildi ve dokuz türev gerçek boyutlarıyla yeniden üretildi. Yıl, fotoğrafın çekildiği etkinlik tarihidir; katalog kaydının kesin model yılı veya donanımı olarak sunulmaz. Versatile 365 fotoğrafında kaput açıktır.

23 büyük 1920 piksel türev, web aktarımı için yeniden JPEG kodlamasıyla toplam 21.632.499 bayttan 16.880.790 bayta indirildi. Genişlik, yükseklik ve kompozisyon korundu; JPEG piksel kodlaması kayıplıdır. Kaynak asılları korunur, yeni dosya hashleri manifestte bulunur. Bu işlem yalnız bu pakette yeni eklenen türevlerde yapıldı.

## Model ve aile eşleştirmeleri

**19 kaynak grubunda 40 ek UUID eşleştirmesi** bulunur. Her temsil eşleşmesi üretici kaynağına dayanır, yalnız belirtilen katalog UUID’si ve model adı için çalışır. Fotoğrafta görünen gerçek model ve donanım açıklaması korunur. Tüm yeni fotoğraflar ve aile temsilleri için kesin varyant iddiası kapalıdır.

Önemli sınırlar:

- [Zetor’un üretici tablosu](https://www.zetor.com/zetor-forterra-technical-parameters) CL, HSX ve HD ayrımını korur. 140 HSX yalnız incelenen HSX kayıtlarına, 140 HD yalnız incelenen HD kayıtlarına genişletildi. Eski 110 fotoğrafı HSX olduğu için 110 CL eşleşmesi kaldırıldı.
- [Versatile MFWD tablosu](https://www.versatile-ag.com/NA/downloads/specs/Versatile_Specs_MFWD.pdf) 275/315/335 ile 365’in aile ilişkisini destekler. Kurtarılan önden/yan 365 fotoğrafı bu üç kayıt için açık temsil olarak kullanılır. Arkadan 295 çekimi genişletilmedi.
- [TYM F50C sayfası](https://www.tym.world/en/products/tractors/series-3/f50c) F50CN manuel ve F50CHN HST sürümlerini ayrı gösterir. İki ek T3048 UUID’sine yalnız DSC04655 ön fotoğrafı, gerçek F50CHN kabin/HST açıklamasıyla verildi. Diğer iki fotoğrafın önceki kesin UUID kapsamı korundu.
- Kabin/platform, 4WD/2WD ve model gücü farkları olan Başak, New Holland, TAFE ve Solis eşleştirmeleri gerçek fotoğraf modeli belirtilerek sunulur. Bu görseller hedef varyantın birebir fotoğrafı olarak tanımlanmaz.

Gerçek fotoğraf kimliği 10 dildeki alt metne, erişilebilir buton etiketine, tam ekran açıklamasına, karşılaştırma önizlemesine, sosyal görsel açıklamasına ve yapılandırılmış görüntü açıklamasına aktarılır. Standart temsil ve yeniden boyutlandırma uyarıları da 10 dilde mevcuttur.

## Kalan 254 kayıt

[CSV envanteri](photo-bulk-remaining-20261130.csv) her eksik kayıt için marka, model, varyant, pazar, katalog UUID’si, durum, gerekçe ve varsa kaynak URL’sini içerir. “Bu taramada kaynak doğrulanamadı” ifadesi yapılan incelemenin sonucunu anlatır; internette böyle bir fotoğrafın hiç bulunmadığı iddiası değildir.

| Gerekçe grubu | Kayıt |
| --- | ---: |
| Bu taramada kaynak doğrulanamadı | 207 |
| Seri/nesil eşleşmesi doğrulanamadı | 9 |
| Pazar/nesil kanıtı gerekli | 7 |
| Palet/gövde eşleşmesi doğrulanamadı | 5 |
| Nesil eşleşmesi doğrulanamadı | 4 |
| Alt seri eşleşmesi doğrulanamadı | 4 |
| Özel seri/gövde kanıtı gerekli | 3 |
| Gövde/aktarma düzeni farklı | 3 |
| Özel gövde eşleşmesi doğrulanamadı | 2 |
| Telif kaynağı ve model eki incelenmeli | 2 |
| Seri eşleşmesi doğrulanamadı | 2 |
| Görsel açı/örtülme uygun değil | 1 |
| Nesil/gövde kanıtı gerekli | 1 |
| Özel varyant geometrisi farklı | 1 |
| Nesil/motor eşleşmesi doğrulanamadı | 1 |
| Yeniden kullanım lisansı doğrulanamadı | 1 |
| Yanlış varyant eşleşmesi kaldırıldı | 1 |

Bekletilen önemli örnekler: McCormick TM/TF palet düzeni farkı; Deutz-Fahr Türkiye/Avrupa nesil ve şasi belirsizliği; Mahindra Vineyard geometrisi ve eski Ultra-1 nesli; Solis 75N ile CRDi nesli; LS MT1 kaynağının telif kökeni ve model eki belirsizliği. LS MT1 için yükleyicinin hakkı bulunmadığı sonucuna varılmadı; mevcut doğrulama yeterli olmadığı için kaynak bu pakete alınmadı. Tümosan 8095 üretici görselleri için kabul edilen yeniden kullanım lisansı doğrulanmadı.

## Doğrulama

- **Ayrı asistan ajanının 817/817 bağımsız kontrolü** geçti. Bu, insan incelemesi veya GitHub onayı iddiası değildir. Katalog kimlikleri, yanlış/eksik UUID’ler, model ve marka sınırları, eski kapsamların korunması, HSX/HD ayrımı, F50 ön çekim sınırı ve kaldırılmış T495 arka çekim adresinin kapalı kalması kontrol edildi.
- **59/59 mevcut regresyon testi** geçti: model SEO, fotoğraf erişilebilirliği ve kaynak/karşılaştırma bağlantıları.
- **157/157 JPEG dosyası** hash ve çözümleme kontrolünden geçti. Yeni türevler doğru boyutta, en-boy oranını koruyor ve büyütülmüyor.
- **26 kaynak × 10 dil = 260 fotoğraf etiketi** ve **5 temsil örneği × 10 dil = 50 yapılandırılmış açıklama** kontrol edildi.

Ayrıca fotoğraf kapsamındaki birleşik 116 mevcut test ve yeni toplu paket için 7 anlamlı regresyon testi geçti. Yeni testler 157 dosyanın gerçek JPEG boyutları ve hashleri, 51 yeni kayıt, eski kapsamın korunması, 10 dilde gerçek fotoğraf modeli ve kaldırılmış arka çekim adresinin kapalı kalmasını doğrular.

Tüm site birim/regresyon paketi yerel Node 24.22.3 ortamında **1833/1833** geçti. Zorunlu CI, deponun sabitlenmiş Node 26.13.1 ve npm 12.2.3 ortamında ayrıca çalışacaktır.

Bu kontroller yerel hazırlık ve hedefli regresyon kanıtıdır. CI, birleştirme ve canlı yayın doğrulaması bu aşamada tamamlanmış değildir.

## Makine tarafından okunabilir kanıt

[JSON kanıt dosyası](photo-bulk-completion-evidence-20261130.json) 13 kaynak, 19 kapsam grubu, 157 dosya, katalog satır listeleri, bekletilen adaylar ve bağımsız inceleme sonuçlarını içerir. Başlangıç main commit’i: `9a0d281d08e62e75579ab9858e3dbbc542b1e42a`.
