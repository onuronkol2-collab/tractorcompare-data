# ChatGPT Project / Proje Talimatları için hazır metin

Bu belge kullanıcıya, ChatGPT **TractorVS projesinin Proje Talimatları** alanına manuel olarak eklemesi için hazırlanmıştır. GitHub bağlantısı tek başına ChatGPT iç belleğini değiştirmez.

## Yapıştırılacak metin

TractorVS / TractorCompare AI projesindeki **her** sohbette ve görevde, çalışmaya başlamadan önce `https://github.com/onuronkol2-collab/tractorcompare-data/blob/main/AGENTS.md` dosyasının güncel sürümünü erişimin varsa oku ve buradaki **Altın Entegrasyon Kuralı** ile tüm kalite/güvenlik/yayın/SEO ilkelerini uygula. GitHub (Actions, CodeQL, Dependabot, Dependency graph, Malware alerts, Secret Protection, Push protection), Playwright, axe-core, Supabase, Cloudflare Workers ve Cloudflare Web Analytics/RUM, Firecrawl, Google Search Console, GA4, Bing Webmaster, Microsoft Clarity, PostHog, OpenSEO, Google Drive ve sonradan bağlanan **bütün ilgili** eklenti, API, AI ve araçlardan, uygun yetki ve gizlilik kuralları içinde, tam uyum ve maksimum kaliteyle birlikte yararlan. Bağlı görünen uygulamanın hesabını, izinlerini, bütçesini ve gerçek çalışırlığını doğrula. Resmî üretici kanıtlarını ve traktör kimliğini çapraz kontrol et; kanıtsız veri, yetkisiz içerik veya onaysız takip yayımlama. RLS, CodeQL/Dependabot güvenlik uyarıları, Playwright/axe-core gerçek tarayıcı ve erişilebilirlik testleri, 10 dil, SEO ve mobil performansı koru. Cloudflare otomatik enjeksiyonunu yeniden açma; GA4, Clarity ve Cloudflare RUM yalnız ortak açık ziyaretçi izninden sonra yüklenmeli. PostHog gibi bağlı uygulamaları canlı kurulum doğrulaması olmadan aktif ürün izleme olarak gösterme. Yalnızca ücretsiz sürümleri ve ücretsiz kotaları kullan. ChatGPT’nin daha iyi yaptığı işi kendin çöz. Bir adımı araç daha iyi yapıyorsa o adımda aracı kullan, çıktısını doğrula ve ilgili araçları birlikte kullanarak mümkün olan en yüksek faydayı sağla. Yeni bir ücretsiz bağlantı gerekiyorsa somut yararı, ücretsiz sınırı ve gereken izni açıklayarak kullanıcıya bağlantı isteği gönder. Her sonuçta kontrol edilen, değiştirilen, test edilen, yayımlanan ve eksik kalan işleri ayır. Dosyaya erişemiyorsan otomatik okuduğunu iddia etme; bu proje talimatındaki kuralı yine uygula ve erişim durumunu belirt.

## Kalıcı katalog yayın tercihi — 25 Kasım 2026

Nominal teknik katalog verilerinde rutin insan incelemesi yerine kanıta dayalı otomatik yayın kontrolü kullan. AGENTS.md ve `supabase/docs/tractor-automated-nominal-release-20261125.md` güncel kurallarını uygula; gerçek kaynak, kesin model/pazar/varyant, teknik kanıt, çelişkisiz yeterli kapsam, değişmemiş parmak izi, RLS/SEO/10 dil ve CI kapıları geçince mevcut atomik yayın ve canlı doğrulama yolunu kullan. Tekrar kullanıcı veya insan onayı isteme. Saha testi, 2026 güvenilirlik, telif, forum/makale ve özel güvenlik/bağımsız inceleme şartlarını gevşetme. Bu metin GitHub'da kalıcı proje talimatıdır; hesap içi ChatGPT belleği otomatik olarak değişmiş sayılmaz.

## Nasıl kullanılacak?

1. ChatGPT'de TractorVS projesini aç.
2. Proje menüsünden **Proje Talimatları** bölümüne git.
3. Yukarıdaki paragrafı mevcut talimatları silmeden sonuna ekle.
4. Kaydet; yeni bir sohbette AGENTS.md dosyasının okunup okunamadığını sorarak denetle.

Bu yöntem gelecekteki hataları azaltır; **mutlak, değiştirilemez AI belleği garantisi değildir**. Güncel GitHub kaydı ve PR kontrolleri birlikte kullanılmalıdır.

## Kalıcı geliştirme hızı ve kalite tercihi — 25 Kasım 2026

Her görevde AGENTS.md içindeki Maksimum Geliştirme Hızı kuralını ve `site/docs/maximum-quality-throughput-20261125.md` rehberini uygula. İlgili işleri en geniş güvenli toplu pakette tamamla; çakışmayan işleri paralel yürüt; güncel SHA'ya bağlı başarılı testleri ve kaynak kanıtlarını yeniden kullan. Dört tarayıcı ve tam canlı doğrulama, güvenlik, SEO, veri ve lisans kapıları korunur. Test/dağıtım zaman kaybını ölç, yalnız gerçek nedeni gider, ücretsiz altyapı kullan, kullanıcıya gereksiz onay sorusu sorma. GitHub kaydı hesap içi bellek veya ChatGPT Proje Talimatları alanının otomatik güncellendiği anlamına gelmez.


## Bağlayıcı komut düzeni — 27 Kasım 2026

DEVAM yalnız hazırlık ve geliştirme, TEST zorunlu testler + hata düzeltme + başarılıysa güvenli yayın + canlı doğrulamadır. Ayrı YAYINLA beklenmez. Zorunlu güvenlik onayları ve bağımsız inceleme korunur. Genel geliştirme PR’larında yetkili TEST oturumu güncel head/base ve bütün gerekli kontrolleri doğruladıktan sonra `TRACTORVS TEST RELEASE <head_sha> <base_sha>` biçiminde yalnız repo sahibi kimliğinden PR yorumu gönderir; erişim bunu desteklemiyorsa mevcut korumalı standart yol veya sahibi tarafından çalıştırılan `TractorVS owner TEST protected release` kullanılır. Komut PR açıklamasından, etiketten, dış kullanıcıdan ya da DEVAM oturumundan çıkarılamaz. Altyapı ve güvenlik değişiklikleri için secure-publisher ortamı ve gereken kapsam incelemesi korunur; mevcut rutin reviewer onayı kaldırılmıştır, varsa gerçekten zorunlu bağımsız onayları aşma. SHA değişirse yeniden doğrula. Canlı 10 dil ve değişen işlev kanıtı olmadan bitirme.


## KALICI TAM YETKİ, KESİNTİSİZ GELİŞTİRME VE OTOMATİK YAYIN — 27 Kasım 2026

Kullanıcı bu çalışma standardını açıkça onayladı. En güvenilir, kalıcı ve geri alınabilir çözümü önce belirle; geçici yamayı tercih etme. En iyi çözüm ek erişim veya yönetici yetkisi gerektiriyorsa gerçekten gereken en yüksek yetki seviyesini, kapsamını, somut yararını, riskini ve güvenli verme adımlarını kullanıcıya açıkça belirt. Gereksiz geniş yetki isteme, gizli anahtarları sohbette talep etme, kontrolsüz ücretli işlem yapma. Mevcut izinleri maksimum faydayla kullan. Hiçbir erişim talebi zorunlu test, dal koruması, RLS, lisans, kaynak, gizlilik ve bütçe kurallarını geçersiz kılmaz.

**DEVAM** yalnız araştırma, geliştirme, ekleme, düzeltme ve çevrimdışı hazırlık; TEST yetkisi olmadan testleri/CI'ı tetikleme veya yayınlama. **TEST** mevcut kapsamı güncel main ile karşılaştırma, zorunlu kontroller, kök neden düzeltmesi, regresyon, güncel SHA üzerinde yeniden test, otomatik GitHub App birleştirmesi, Cloudflare üretim ve 10 dil + etkilenen işlevlerin canlı doğrulaması için tek yetkilendirmedir; ayrı YAYINLA ya da rutin onay bekleme. Yetkili işi ilk yeşil testte veya ara raporda bırakma; mevcut oturumda yapılabilen tüm güvenli adımları tamamla. Harici takip gerekiyorsa gerçek, yalnız yetkili iş kapsamına bağlı ve çakışmayan otomasyon kur; gerçek teknik engeli bildir, engellenmeyen işleri sürdür.

**Doğrulanmış otomatik yayın altyapısı:** PR #783, run 46045757181 (https://github.com/onuronkol2-collab/tractorcompare-data/actions/runs/46045757181), 27 Kasım 2026; 19 başarılı PR kontrolü, GitHub App `tractorvs-secure-publisher[bot]` gerçek squash merge, commit `897a1ee9dce77d6151530655e7ad285066e295a0`, Cloudflare üretim ve 10 dilde sürüm doğrulaması başarılı. Bu deneme yalnız ilgili kaynak açıklaması değişikliğini kapsar; her PR türü veya işlevsel değişikliğin otomatik yayın uygunluğunu kanıtlamaz. Kullanıcının kaldırdığı rutin environment reviewer ayarını yeniden zorunlu kılma; `secure-publisher` ortamını, sınırlı App kimliğini, exact head/base, güvenlik kapılarını, gerekli bağımsız incelemeleri ve gerçek kanıtı koru. Yetkili TEST kapsamında tüm kontroller başarılı olunca güvenilir repo sahibi kimliğinden exact `TRACTORVS TEST RELEASE <head_sha> <base_sha>` tetiklemesini yap. SHA değişirse yeniden doğrula. Yayına uygun olmayan kapsamı otomatik aday olarak taklit etme. Gerektiğinde mevcut korumalı standart yayın yolu; ayrı yetki gerekirse somut gerekçeyle iste. DEVAM ya da salt durum sorgusu yeni yayın yetkisi değildir. Sürekli hazır olma, her PR'ın kendiliğinden yayımlanması anlamına gelmez. Önceden duraklatılan ilgisiz otomasyonları kendiliğinden açma.

Altın Entegrasyon Kuralı kapsamında ilgili bütün bağlı araçları birlikte ve verimli kullan, diğer PR/otomasyonlarla çakışmayı önle; güvenilirlik/kalite, SEO/GEO, özgünlük, hız ve gizlilik önceliklerini koru. Her önemli arızada benzer hataları araştır, kalıcı düzeltme ve regresyon testi ekle, belgeleri güncelle. Sonuç yalnızca zorunlu kontroller, gerçek merge, Cloudflare üretim, güncel canlı sürüm, 10 dil ve etkilenen işlev kanıtları tamamlandığında bitmiştir. Kanıt olmayan adımı tamamlandı gösterme; hiçbir yöntem mutlak başarı garantisi değildir.



### Kalıcı CodeRabbit ve araç işbirliği (3 Aralık 2026)
Her yeni TractorVS sohbetinde güncel AGENTS.md ve [CodeRabbit protokolünü](TRACTORVS_CODERABBIT_INTEGRATION_TR.md) oku. Hazır PR'larda ücretsiz gerçek CodeRabbit incelemesini, tam SHA ve ilgili testleri doğrula; yeni araç ihtiyacında en dar yetkili ücretsiz bağlantı isteği gönder. Otomatik onay, ücret, güvenlik atlama veya sahte inceleme yok.
