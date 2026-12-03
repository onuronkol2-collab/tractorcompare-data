# TractorVS — Kalıcı CodeRabbit ve bütünleşik araç protokolü

**3 Aralık 2026. Kullanıcının açık kalıcı talimatı.** Ana kural: [AGENTS.md](../AGENTS.md). Bu belge mevcut yayın güvenliğini değiştirmez.

## Doğrulanmış başlangıç
- Repo herkese açık; CodeRabbit GitHub App gerçek `coderabbitai[bot]` yorumu ve exact-head check ile doğrulandı: #933, head d2e834ed82e4095012a909848047357dcf837c7b, check 144164545761, [inceleme](https://github.com/onuronkol2-collab/tractorcompare-data/pull/933#issuecomment-7374491506). Sağlayıcı o incelemede uygulanabilir bulgu bildirmedi; bu bağımsız insan onayı değildir.
- Ücretsiz açık depo koşulu ve 10 yıldızdan az depoda manuel talep gereği: https://kb.coderabbit.ai/articles/8856795235-how-do-i-activate-coderabbit-pro-for-my-open-source-project . Gerçek plan, repo görünürlüğü ve kota yeniden doğrulanır. Ücretli kullanım ve kullanım bazlı ek ücret açılmaz; kredi bayrağı kullanılmaz.
- Kalıcı V2 yapılandırması resmi referansa göre: https://docs.coderabbit.ai/reference/configuration.md . Kaynak koduna özgü inceleme kuralları, Türkçe ayrıntılı çıktı, otomatik onay ve kod düzeltme kapalı. Otomatik ilk inceleme desteklenirse açık; her küçük push için tekrar inceleme kapalı. Taslaklar ve QA-only/makine adaylarının otomatik incelemesi dışarıda. Makine adayına manuel bot komutu da gönderme; bot değişiklikleri adayın kimliğini bozabilir.
- Bu kurallar yalnız inceleme servisidir; yeni GitHub zorunlu status kuralı, yeni API anahtarı, ücretli ajan, üretim yetkisi veya mevcut yayın motorunda değişiklik yok. Yapılandırmanın gerçek etkinliği korumalı birleşim sonrasında sağlayıcıdan doğrulanır.

## Her görevde tek çalışma döngüsü
1. En güncel AGENTS.md, #777, ilgili PR, exact head/base, aktif araç erişimi ve ücretsiz kapsamı doğrula. Çakışan paketleri ayır. Aynı kanıtı tekrar tüketme.
2. Kod değişikliğini toplu ve güvenli biçimde hazırla, uygun teknik testleri başlat. CodeRabbit inceleme kapsamı gerçekten hazır olduğunda güncel check ve bot yorumunu incele. Gerekirse yalnız bir kez `@coderabbitai review` yorumunu gönder (https://docs.coderabbit.ai/reference/review-commands.md). İstek öncesi exact SHA için check ve yorum geçmişini, açık talep kaydını ve tek inceleme sahibi kimliğini doğrula. Gönderilmiş ama henüz yanıtlanmamış istek de mevcut istektir; yeniden gönderme. Önceki talep aynı SHA için sonuçlanmadan yeni talep yok. Sahiplik/istek geçmişi belirsizse yalnız salt okunur doğrulama yap. Gönderilen yorum ID'sini ve exact head/base çiftini hemen kalıcı kayda ekle. Bu koordinasyon ilkesi dağıtık atomik kilit değildir; çakışmayı önlemek için tek görev sahibi şartı vardır. Yeni SHA'ya anlamlı düzeltme yapıldıktan sonra incelemeyi yinele. Tam yeniden inceleme yalnız önemli yeniden yapılanma veya eksik önceki kapsam varsa; kota durumunda `@coderabbitai rate limit` ile kapasiteyi denetle.
3. Başarı durumunu gerçek bot yorumu ve incelenen commit/kapsam ile doğrula; `Review rate limited`, atlanan taslak, eksik kapsam, servis hatası veya yalnız yeşil check, tamamlanmış inceleme değildir (https://docs.coderabbit.ai/management/rate-limits.md). Bulguları kod ve testlerle incele; doğru bulguyu düzelt, yanlış bulguyu gerekçesiyle kaydet. Otomatik onay, approve/resolve ile toplu kapatma veya doğrudan kod/yayın komutu kullanma. V2 `reviews.finishing_touches.resolve_merge_conflict.enabled: false` ile merge-conflict yazma yolu da kapalıdır (resmî V2 referansı, 2 Aralık 2026 güncellemesi).
4. CodeQL, Dependabot, Playwright, axe-core, CI ve değişikliğe uygun gerçek veri/SEO/Cloudflare kanıtını birlikte değerlendir. CodeRabbit veya Qwen yardımcı bağımsız model görüşü sağlar; zorunlu gerçek bağımsız inceleme, insan onayı gerektiğinde insan onayı, trusted-main üretim kanıtı ve korumalı yayın süreci yerine geçmez. Kapsam dışı taslağı yayın adayı yapma.
5. Mevcut yetkili korumalı TEST/yayın yolunu uygula. Gerçek merge ve canlı doğrulama olmadan yayımlandı deme. #777/PR kaydında araç, SHA, inceleme kapsamı, sonuç ve engeli ayır.

## Araçların uygun görevleri
| Araç | Kullanım | Doğrulama sınırı |
|---|---|---|
| GitHub | Kod, PR, CI, koordinasyon | Exact SHA ve güncel dal, gerçek yetki |
| CodeRabbit, Qwen | Bağımsız teknik görüş, hata adayları | İnceleme kapsamı/kanıtı; insan veya yayın onayı değil |
| CodeQL, Dependabot, bağımlılık taraması | Güvenlik ve tedarik zinciri | Gerçek güncel test; güvenlik kuralı atlanmaz |
| Playwright, axe-core | Mobil, masaüstü, erişilebilirlik | Gerçek tamamlanan vaka; skip/flaky ayrımı |
| Cloudflare | Dağıtım ve canlı doğrulama | Trusted build, on dil, gizlilik ve izin |
| Supabase | Kaynaklı katalog ve forum, RLS | Yetkili kapsam; anonim görünüm, veri ve sır koruması |
| Ubersuggest ve bağlı SEO/arama araçları | SEO/GEO/AEO ve performans | Kota, güncellik, kapsam; ölçümler ayrıştırılır |
| Bağlı çeviri, tasarım, belge, analiz ve diğer araçlar | Uygun gerçek görevde çapraz kontrol | Gerçek erişim, lisans, KVKK/GDPR, ücretsiz kapsam |

Yeni araç gerekiyorsa önce mevcutların kapasitesini kontrol et; somut eksik, beklenen fayda, ücretsiz kota, en dar erişim ve doğrudan bağlantı ile kullanıcıya istek gönder. Bağlantıyı veya ücreti kendiliğinden onaylama; bağlantı gelene kadar diğer hazır işleri yürüt. İlgisiz araçları sırf bağlı diye çağırma. Tüm hesaplarda aynı kaynak kuralları geçerlidir.

## Kalıcılık ve geri alma
- AGENTS.md tek proje kaynağıdır; GitHub, Claude, Gemini, Cursor ve ChatGPT proje talimatları ona bağlanır. Golden Rule CI dosyaların ve temel kural işaretlerinin varlığını denetler; AI davranışını veya YAML şemasını tek başına ispatlamaz.
- CodeRabbit yapılandırma hatası, erişim/plan değişimi ya da kota durumunda gerçek sonucu kaydet; mevcut güvenli alternatifleri kullan. Korumalı PR ile yapılandırmayı düzelt veya geri al. Başka çalışan servisleri ve yayın kurallarını değiştirme.
