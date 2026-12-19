# OZBET REV17 • 19 Aralık 2026

## Yayın kararı

Araştırma sürümü. Canlı GitHub deposu değiştirilmedi. Kârlılık veya isabet artışı kanıtlanmadı. 3,00 ve üzeri 3–4 maçlı standart sanal plan ve REV16 olasılıkları korunuyor. Yeni kupon filtresi isteğe bağlı.

## Değişiklikler

- Günlük panelde maç, model ve uygunluk sayıları ile arşiv özeti ayrıldı. Arşiv karnesi önceki sistemin ayrı takip kümesidir. Model laboratuvarı farklı tarih ve yöntem kullanır.
- Maç görünümüne mevcut veriye göre skor ısı haritası, form, saha performansı ve olasılık dağılımı eklendi. Entropi olası sonuçlara dağılımı ölçer. Başarı güvencesi vermez.
- Model laboratuvarı #/model17 ekranında 107 senaryo, oran, lig, pazar, günlük, haftalık ve aylık görünümler, yanlış tercihler, kalibrasyon ve sürüm geçmişi sunar. Arşiv sabittir. Yeni sonuçların laboratuvar tablosuna girmesi için deneylerin yeniden çalıştırılması gerekir.
- Açılan bültenlerde ilk uygun tek maç tahmini, veri sürümü ve sonuç kontrolü tarayıcıda tutulur. Geriye dönük boşluk doldurulmaz. Bu cihaz kaydı sunucu üzerinde değiştirilemez bir günlük değildir.
- Fikstür zaman damgası kısa bültende korundu. Gelecek tarihli kayıt ve eksik sonuç kontrolleri sıkılaştırıldı. İptal ve erteleme için inceleme durumu kullanılıyor.
- Yeni kupon testi, bağımlılık sınırları ve farklı lig/takım filtresi eklendi. Aynı arşivde 60 eski strateji ve kontrol kayıtları raporlandı.
- Otomatik öğrenme deney ortamında tarih sırasına göre yeniden eğitim şeklindedir. Canlı model kendi kendine değiştirilmez. Mevcut veri iş akışı korunmuştur.

## Tekrar çalıştırma

Kaynak paketini açıp web dizininde npm ci çalıştırın. Kök data klasörünün güncel kopyası değişirse deney örneği de değişebilir. Tam deney girdisi için kaynak ZIP içindeki web/rows.json kullanılır. Bu girdi ayrı deney verisidir ve yayın yamasına dahil edilmez. Arşivden yeniden çıkarmak için node scripts/rev15/extract.mjs komutunu kullanın. Ardından aşağıdaki komutlar çalıştırılabilir. Python için numpy, scipy, scikit-learn ve xlsxwriter gerekir. Deney komutu mevcut sonuç dosyalarını değiştirir.

```sh
node scripts/input17.mjs rows.json
python scripts/model17.py .
node scripts/coupons17.mjs
npm run build
npm run test:desk
node scripts/qa17.mjs rows.json
node scripts/forward17.mjs rows.json
```

## Bilinen sınırlar

Tekrar kullanılan dönem bağımsız ileri test değildir. Model deneyleri ayrı algoritmalar, ayarlar ve sıralamalar içerir. İstenen alt grup kotaları birebir karşılanmadı. Yalnızca mevcut maç öncesi veriler kullanıldı. Takım logoları, oyuncu ve kaleci etkileri, kadro haberleri, hava, saha, ilk yarı ve olay sınıfları, dünya bahis hacmi, doğrulanmış taktik ve xG zaman çizgileri eksiktir. Yeni bir dış veri akışı veya ücretli abonelik açılmadı. Araştırma, erişilebilen özet ve sayfa yapılarıyla sınırlıdır. Veri sağlayıcısı izinleri toplu kullanım öncesinde ayrıca doğrulanmalıdır.

# REV16 denetimi ve REV17 doğrulaması

| Mevcut durum | Tespit edilen sorun | Etkisi | Önerilen çözüm | Öncelik |
|---|---|---|---|---|
| Algoritma • REV14 sıralaması ve REV15 seçeneği | Aynı aday havuzu eşiklerle daralıyor | Seçim başarısı tüm maçları temsil etmiyor | Kapsamı ve ortak aday sonuçlarını birlikte göster | Yüksek |
| Formül • Ayak olasılıkları çarpılıyor | Bağımsızlık doğrulanmadı | Ortak etkenlerle hata büyüyebilir | Aynı takım ve lig riskini ayrıca ölç | Yüksek |
| Kaynak • 583 kaydın 541’inde oran kaynağı iddaa.com ve Nesine birlikte | Aynı akış iki bağımsız görüş sanılabilir | Aşırı güven | Kaynak sayısını model oyu sayma | Yüksek |
| Güncellik • 6 saatlik oran sınırı | REV16 model ve fikstür zamanını canlı seçimde denetlemiyordu | İleri zaman damgası kabul edilebilirdi | REV17 mevcut damgaları denetliyor | Kritik |
| Eksik veri • 570 uygun kaydın 563’ünde istatistik mevcut | Bazı eksikler varsayılan değerlere dönüyor | Yanlılık | Eksikliği ayrı değişken olarak sakla. Eksik olasılık tablosu artık seçim üretmiyor | Yüksek |
| Ağırlık • Takım ve marjsız piyasa eşit paylı | Lig veya pazar bazında optimum olduğu gösterilmedi | Piyasa etkisi karışıyor | Yalnız geçmiş dönemle ayarla, piyasa kıyası kullan | Yüksek |
| Güven • Yüksek ve orta kalite kabul ediliyor | 7 kayıtta güvenle ilgili uyarı var | Veri kalitesi isabetle karıştırılabilir | Uyarıyı koru, kalibrasyon ve örnek sayısını belirt | Yüksek |
| Maç seçimi • En çok 10 maç ve maç başına 4 tercih | Dar ön liste | Bazı alternatifler taranmıyor | Arama kapsamını ve PAS günlerini göster | Orta |
| Kupon • REV16 ortak maçlara izin veriyor | Kayıplar birlikte oluşabilir | Bağımsız örnek sayısı azalıyor | Tekrarsız planı ve günlük toplam riski karşılaştır | Yüksek |
| Kayıt • Tarayıcı deposu ve tarihli dosyalar | Kullanıcı kaydı silinebilir, geçmiş dosyası düzeltilebilir | Sonradan değişmezlik ispatlanamaz | İlk tahmini ve düzeltmeyi ayrı sürümle sakla | Kritik |
| Sonuç • Kimlik, kod, zaman ve takım doğrulanıyor | İptal veya eksik nihai skor beklemede kalabiliyordu | Belirsiz kayıtlar birikir | REV17 inceleme durumuna alıyor | Yüksek |
| Deney • 60 kural aynı arşivde | 5.292 satırda 2.323 farklı kupon, kontrol dönemi tekrar kullanıldı | En iyi kural şans eseri öne çıkabilir | Kuralları dondur ve sonraki maçlarda bağımsız test et | Kritik |
| Arayüz • 60 kural ve ek filtreler | Geçmiş tablo standart kurala ait | Kullanıcı özel filtreleri test edilmiş sanabilir | Tarih, model ve ayar kapsamını birlikte göster | Orta |
| Mobil • Uzun kupon ve seçim listeleri | Dar ekranda kaydırma maliyeti | Kritik sonuç gözden kaçabilir | PAS ve kapsamı ilk ekranda tut | Orta |
| Açılış • 19 Aralık REV16 tam JSON 11.953.128 bayt, kısa dosya 664.587 bayt | Tam dosyaya dönüş yükü artırır | Yavaş bağlantı etkilenir | Kısa veri yolunu izle. Boyut ölçümü ağ süresi değildir | Orta |
| Bakım • Python ve TypeScript olasılık hesapları farklı amaçlar taşıyor | Sürümler karıştırılabilir | Aynı maçta farklı değerler | Sürüm ve yöntemi kayda al, regresyonu otomatik çalıştır | Yüksek |

## Ek doğrulama

web klasöründe node scripts/qa17.mjs komutu, girdi olarak REV16 deneyinde saklanan rows.json ile çalıştırıldı. 52 kontrol geçti. Arşivdeki 583 satırın 570’i aday üretti. Uygun kayıtlarda kimlik, kod ve normalleştirilmiş takım çifti ile başlangıç zamanı birleşimi tekrarsızdı. Fikstür, model, oran, istatistik ve oran geçmişi zamanları denetlendi. Kayıt zamanına göre gelecekte kalan bir girdi bu kontrollerde saptanmadı. Kaynakların ilk oluşturuldukları andaki içeriği ve temel modelin özgün eğitim kümesi bu denetimle ispatlanamaz.

2.669 hesaplanabilir tam pazar grubunda marjsız piyasa ve REV15 düzeltmesinin toplam olasılığında en büyük mutlak sapma 2,22 × 10⁻¹⁶ oldu. Her uygun tekli sonuç arşiv skoruyla yeniden değerlendirildi. Sonuç doğrulaması aynı arşive dayanır. Dış sağlayıcı teyidi yapılmadı.

Bozulmuş kayıt kopyaları yalnızca hata testlerinde kullanıldı. Geçersiz oran, eksik veri, gelecek damgası, çift kayıt, erteleme, iptal, takım uyuşmazlığı, maç sonrası kayıt, TSİ gün değişimi ve grafik koordinatları sınandı. Ağ kesintisi, HTML, bozuk JSON, önbellek yeniden denemesi ve kısa dosya bulunmadığında tam veriye geçiş yerel yanıtlarla test edildi. Bunlar canlı sağlayıcının erişilebilirlik ölçümü değildir.
