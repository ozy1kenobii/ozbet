# OZBET REV12 • 19 Aralık 2026

## Yayın kararı

MBS 1 maçlarında araştırma ekranı. REV05 veya ana bültendeki tercihler otomatik değişmez. Kombine, para yatırma, kupon gönderme veya bahis otomasyonu eklenmedi. Yeni ücretli veri hizmeti veya yeni zamanlama yok. Üçüncü taraf verisinin güncelliği ve mevcut hesabın çalışma kotaları ayrıca izlenmeli.

Bültenden **REV12 · Maç laboratuvarı** bağlantısını aç. Maç seçimi ve sıralama menüsünü kullan. **Senaryolar** olası skor değişimlerini, **Takım ve hakem** veri durumunu, **Modeller** tek tek tahminleri, **Karnemiz** iki bağımsız sınamayı, **Veri kontrolü** kaynakların tarihini gösterir. Eski sayfa REV05 düğmesindedir. Paket içindeki HTML sabit bir kopyadır. Analiz zamanı, oranın alınma zamanından farklı olabilir.

## Ne öğrendik?

27 Kasım – 14 Aralık aralığındaki 16 maç gününde eski 265 satırın 3'ünde maç kodu yoktu. İkisi farklı adlarla ikinci kez kaydedilmiş Borussia Mönchengladbach – Eintracht Frankfurt ve Blackburn – Derby, diğeri Auxerre – Toulouse. Bu üç satır çıkarıldı. Geriye dönük deney daha önce incelenmiş veriyi kullanıyor. Gelecek performansın bağımsız doğrulaması sayılmaz.

| En yüksek 1X2 olasılığı | Doğru / maç | Brier | Sanal net |
|---|---:|---:|---:|
| Piyasa | 125 / 262 | 0,620410 | −59,26 |
| REV05 | 125 / 262 | 0,617292 | −57,84 |
| REV12 | 118 / 262 | 0,630628 | −60,64 |

Bir maçta sanal net, doğruysa ondalık oran eksi bir, yanlışsa eksi birdir. Her karşılaşma eşit ağırlıktadır. Vergi ve ek kesintiler modellenmedi. Gerçek kupon kaydı kullanılmadı. Brier her sonuç için tahmin ile gerçekleşen 0/1 göstergesi farkının kareleri toplamının maç ortalamasıdır. Düşük değer daha iyidir. REV12 ile piyasa farkının 5.000 günlük blok örneklemesiyle %95 aralığı −0,02160 ile +0,03893. Yalnız 16 günün bulunduğu bu örnekte sonuç belirsiz. 82 beraberliğe rağmen hiçbir yöntem beraberliği ilk sıraya koymadı. Kârlılık veya isabet artışı doğrulanmadı.

## Sürüm kapsamı

- **REV06** iki takım arasındaki piyasa favorisinin kazanamama olasılığı, beraberlik kalibrasyonu ve 1/X/2 hata yönlerini ayırır. En yüksek olasılığa ve model farkına göre sıralama yapılır.
- **REV07** 22 lig kodunda 2010/11–2025/26 dönemine yayılan 78.265 maç içerir. Tüm liglerde her sezon tam değildir. 63.087 maç 1 Temmuz 2023 öncesi eğitime, 3.422 maç takip eden sezonda ağırlık ayarına, 11.756 maç 2024/25 ve 2025/26 sınamasına ayrıldı. Aynı gün maçları topluca tahmin edilir, sonra sonuçlar işlenir. Geçmiş skorlar sonradan düzeltilmiş olabilir.
- **REV08** 881 ayrıntılı maçta ilk 11, golcü, hakem ve kartları işler. Geçen sezonun kadrosu bugünün doğrulanmış kadrosu sayılmaz. Oyuncular yalnız aynı takımda normalize edilmiş tam adla eşleşir. Hakem kısaltması yalnız aynı ligde tek adla eşleşirse kullanılır. Penaltı golü gösterilir, kaçan penaltı bilinmez. Faul ortalaması yeni veri hattında geçerli HF ve AF kayıtlarına bağlıdır. Puan senaryoları diğer maçlar sabitken hesaplanır. Takım motivasyonu için kanıtsız katsayı eklenmez.
- **REV09** 14 senaryoda dakika bazında Markov geçişleri kullanır. Her dakikada ev golü, konuk golü veya skorun değişmemesi mümkündür. İlk yarı temel hızın 0,90, ikinci yarı 1,10 katıdır. Öndeki takımın hızı 0,91, gerideki takımınki 1,10 ile çarpılır. Başlangıçta REV04 gol beklentileri kullanılır. Kırmızı kart, golcü yokluğu, yağış, yorgunluk, pres, kontra ve skoru koruma katsayıları ekran üzerinde görülür. Katsayılar varsayımdır. Uzatma, değişiklikler ve aynı dakikada iki gol modellenmez.
- **REV10** ilk piyasa olasılığı ve varsa uluslararası referansı ayrı tutar. 77 maçtan 73'ünde uluslararası referans, 5'inde geçmiş hakem profili var. Dünya geneli kupon sayısı doğrulanmadı. Yerel oranlarla veya yorumcu seçimleriyle doldurulmaz.
- **REV11** lig, Elo, lig ortalamasına çekilmiş Bayes gol tahmini, iç/dış saha, iki değişkenli Poisson, Dixon–Coles, rakip gücü, beraberlik düzeltmesi, çok sınıflı lojistik, XGBoost ve CatBoost'u karşılaştırır. Ortak gol bileşeni 0,12 ve düşük skor düzeltmesi 0,075 deneysel sabitlerdir. Son 24 maç ve 430 günlük pencere kullanılır. Takım gol ortalamasının önseli 8, saha ayrımınınki 10 eşdeğer maçtır. Sınıflandırıcılar ilk eğitim döneminde sabittir. Ağırlıklar geçmiş aylardaki Brier ortalamasının −110 katına softmax uygulanarak hesaplanır. Her ay eski sonuçlar 0,94 ile çarpılır. 100 doğrulanmış ileri test sonucu biriktikten sonra gelecekteki ağırlıkların en fazla %25'i yeni hata puanlarından gelir. Otomatik bahis veya yayına terfi yoktur.
- **REV12** iki cihaz düzeni, çevrimdışı önizleme, kaynak sağlığı, yetersiz veri için PAS ve ilk sanal kaydın korunmasını bir araya getirir.

Sezon testinde birleşik model 5.815/11.756 isabetle Brier 0,610144 elde etti. Lig ortalaması 0,650801, lojistik model 0,609789. Birleşik model tek başına en iyi model değil. Beraberlik ortalaması %25,83 ve gerçekleşme %26,12 iken yalnız bir maçta ilk sırada beraberlik vardı. Bu yüzden olasılık doğruluğu ile isabet birlikte gösterilir. Sezon testinde fiyat ve getiri hesabı yoktur.

## Kayıt kuralları

Günlük çalışma sırası mevcut hattın ardından ozbet.lab, ozbet.context_run ve ozbet.pro. Hazır günlerin deney kayıtları data/pro altında, sanal testin ilk uygun tahminleri data/pro/locked içinde tutulur. Maç günü, lig, ev ve konuk, kod, başlama saati ve zaman damgaları denetlenir. Sonuç günü geçmeden puanlama yapılmaz. İptal, çelişki ve kimlik değişimi karneye girmez. Kilitli kayıtta aynı andaki oranların Shin olasılıkları kullanılır. Ekrandaki ilk piyasa karşılaştırması eski laboratuvar kaydına aittir.

Başlama saatine en az 60 dakika kalması, oranın en çok 120 dakika önce alınması, iki takımda da en az 6 yakın dönem maçı, tam model seti ve takım modellerinde en fazla 30 yüzde puanı fark aranır. Bu eşikler ürün tercihleridir. Kazanç eşiği değildir. 19–20 Aralık görüntüsünde oranların tamamı bayat olduğu için 77 maçın tamamı PAS. Bu görüntü yayınlanınca kendiliğinden taze sayılmaz.

## İsteğe bağlı izinli ek veri

Depo kökünde inputs/YYYY-MM-DD.json dosyası, maç kimliğini aşağıdaki nesneye bağlayan sözlük olabilir. Kaynağı ve yeniden kullanım iznini önceden doğrula. Bu örnek yapaydır ve işlenmek üzere yüklenmemiştir. Hesap bilgisi veya anahtar ekleme. Yayınlanan depoda bu alanlar görülebilir. Güncel 11, antrenör, taktik ve oynanma bilgisi otomatik sağlanmaz. Bu veriler kanıt oluşana dek olasılıkları değiştirmez.

```json
{
 "ornek-id": {
  "permitted": true,
  "identity": ["2026-12-20","ENG1","ev","konuk"],
  "code": "ornek-kod",
  "kickoff": "2026-12-20T20:00:00+03:00",
  "source": "https://example.org/ornek",
  "at": "2026-12-20T18:30:00+03:00",
  "crowd": {"unit":"tickets","region":"örnek bölge","n":100,"p":{"1":0.40,"X":0.30,"2":0.30}},
  "home": {"confirmed":false,"xi":[],"coachSince":"2026-08-01","pressures90":44,"counters90":3,"leaderPoints":35,"safePoints":15},
  "away": {}
 }
}
```

Saat dilimi ve HTTPS adresi gerekir. En fazla iki saatlik, maçtan önce alınmış girdiler kabul edilir. İlk 11 için confirmed alanı true ve 11 farklı tam ad gerekir. Kupon payları 0–1 aralığında olmalı, toplamı bir olmalıdır. Sistem kaynağa kendiliğinden bağlanmaz, izni veya içeriğin doğruluğunu tek başına denetleyemez.

## Yeniden üretme

Python 3.12 ve Node ortamında pipeline klasöründe requirements.txt kurulur. Kaynak arşivinin [OpenFootball](https://github.com/openfootball/football.json) CC0 lisans metni ozbet/resources içindedir. Hazır sıkıştırılmış veri pakete dahildir. Yenileme için aynı dizin yapısındaki yerel OpenFootball kopyasıyla python -m ozbet.archive12 KLASÖR çalıştırılır. Kapsam değişikliğinde sınama tekrarlanmalıdır.

```sh
cd pipeline
python -m pip install -r requirements.txt
python -m pytest -q tests
python -m ozbet.audit12 kontrol.csv
python -m ozbet.lab
python -m ozbet.context_run
python -m ozbet.pro
cd ../web
npm ci
npm run build
node scripts/lab-preview.mjs OZBET_Simulasyon_REV12.html
```

Denetim komutu yalnız 19 Aralık'taki bütün gün dosyaları mevcutsa çalıştırılmalıdır. Günlük akışta çalışmaz. Veri sağlayıcılarının yanıtı ve o sıradaki ağ koşulları değişebilir. Ücretsiz veriler izin ve erişim koşullarına tabidir.
