# OZBET REV04  ·  19 Aralık 2026

## Durum

Geliştirme kopyası, kaynak tabanı `3ef243f53ccbaa46f34014cf713aab38a29246a5`. Siteye ve GitHub hesabına yazılmadı. Ana bültenin seçim yöntemini değiştirmeyen sanal MBS 1 araştırma ekranı eklendi. İnternet olmadan açılan HTML aynı ekranın 19–20 Aralık tarihli sabit kopyasıdır.

## Özellikler

- Bülten ve maç ayrıntılarından **Simülasyon laboratuvarı** açılır. Doğrudan yol `#/lab/2026-12-19`. Takıma veya lig koduna göre arama yapılabilir.
- 19 Aralık için 49 ve 20 Aralık için 28 geçerli maç kaydedildi. Kayıtlar 19 Aralık 13.40 TSİ'de oluşturuldu. Oranlar eldeki arşivden alındı. 19 Aralık'ın oran saati 02.01, 20 Aralık'ınki 18 Aralık 19.47 TSİ. Arşivdeki oranların o anda hâlâ geçerli olduğu doğrulanmadı.
- İlk geçerli kayıt maçtan en az 60 dakika önce sabitlenir. Kayıt saatini sonradan geçmişe çekme veya maç başlarken yeni fiyat yazma yok. 77 kaydın 72'sinde her iki takım için de geçmiş xG bulundu. Bu sayılar maç başına en az bir tarihsel xG gözlemini gösterir.
- Ana tek maç defteri `data/singles/`, özeti `data/singles.json`. Araştırma defteri `data/lab/` altında bağımsız tutulur. Çevrimdışı HTML skorları güncellemez. Günlük puanlama ancak kod dağıtılıp çalıştırıldığında devam eder.
- İki farklı Premier Lig kodu aynı kabul edilir. Lig farkı, skor uyuşmazlığı, erteleme ve yinelenen kayıtlar için kontroller eklendi. Eski kayıt araması 45 güne uzatıldı. 329 eksik satırın 132'si tek kaynaklı aday, 1'inde saat uyuşmazlığı var, 6 satır yinelenen kimlik nedeniyle dışarıda ve 190 kayıtta eşleşme yok. Adaylar karneye eklenmedi. İki kaynak eşleşse de laboratuvarın denetim listesi tek başına ana skoru değiştirmez.
- Ücretli anahtarlar devre dışı. Yeni abonelik ve ücretli veri isteği yok. Mevcut iş akışına tek bir laboratuvar adımı eklendi. Yeni zamanlanmış görev açılmadı.

## Hesap ve değerlendirme

1. Yalnız geçmiş maçlar kullanılır. En çok 540 günlük sonuç alınır. Aynı gün, aynı taraflar ve lig anahtarında skor çelişirse maç atlanır. Yerel sonuçların kayıt günü tahmin gününden önce olmalıdır. Dış arşivlerin geçmiş sürümleri tümüyle bilinmediği için geriye dönük deney keşif amaçlıdır.
2. Asgari 40 lig maçı, her takım için en az 5 maç ve son 90 günde en az bir maç aranır. Takım başına en çok 30 maç kullanılır. Yarı ömür 100 gün, Elo başlangıcı 1500, ev etkisi 60, güncelleme katsayısı 20. Gol ve xG ağırlıkları veri varken %65 ve %35, eksikken sadece gerçekleşen gol kullanılır. Takım hücum ve savunma etkileri lig ortalamasına doğru küçültülür. Gamma önselinin şekil ve hız parametreleri 10'dur.
3. Maç başına 500 takım gücü örneği ve örnek başına 40 Poisson skor çekilişi yapılır. Dixon–Coles düşük skor düzeltmesinde başlangıç rho değeri −0,06'dır. 1-X-2 olasılıkları aynı örnekler üzerinde analitik Skellam hesabıyla bulunur. 20.000 ağırlıklı skor çekilişi bununla karşılaştırılır. %90 aralık parametre belirsizliğini gösterir. Gerçek isabet garantisi vermez.
4. Ev veya deplasman gol beklentisinin %15 düşmesi iki ayrı varsayımsal senaryodur. Bunlar doğrulanmış kadro eksikliği sayılmaz. Laboratuvarın piyasa harmanı, OZBET'in mevcut logit kalibrasyonunu kullanır. Maç sonucu model katkısı %15'tir. Parametreler araştırma varsayımlarıdır.
5. 19 Kasım – 18 Aralık 2026 döneminde 22 maç gününde 357 eşlenmiş karşılaşma ölçüldü. Aynı maçlar ve aynı OZBET arşiv oranları kullanıldı. Sadece maç öncesi model ve oran zaman damgaları olan, tamamlanmış ve tekil kayıtlar alındı. Arşiv seçilimi ve yayın gecikmesi yanlılık yaratabilir.

| Yöntem | İsabet | Brier | Log kaybı |
|---|---:|---:|---:|
| OZBET | 168/357 | 0,613797 | 1,023153 |
| Marjı giderilmiş piyasa | 173/357 | 0,614673 | 1,024476 |
| Simülasyon | 170/357 | 0,624981 | 1,038543 |
| Harman | 171/357 | 0,613159 | 1,022176 |

Brier üç sonuç için kare hata toplamının ortalamasıdır. 10.000 günlük blok yeniden örneklemesiyle harman eksi piyasa Brier farkının %95 aralığı −0,00321 ile +0,00017 arasındadır. Sıfırı içerdiğinden üstünlük gösterilmiş sayılmaz. İleriye dönük sonuçlanmış kayıt henüz yok. 90 gün ve 1.000 kayıt hedefi izleme ölçütüdür. Sistemin otomatik bahis veya gerçek para işlemi yoktur.

## Yeni kaynaklar

- [XG Mind / QiuXiaoCe](https://github.com/ddzyx/xgmind-football-xg-dataset) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 14.773 satır. En az 31 gün geciktirilen lig verilerinden takım istatistikleri türetildi. Güncel ücretli API kullanılmıyor.
- [OpenFootball](https://github.com/openfootball/football.json) · CC0. 2.752 skor satırı. Skor dizisi ve nesne biçimi desteklenir. Türkiye 2026/27 dosyası 404 verdiği için bu sezon o kaynaktan alınmadı.
- [OpenLigaDB](https://www.openligadb.de/) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). 634 bitmiş maç. Almanya ve üç Avrupa kupası için yalnız normal süre kullanılır. Saatler Türkiye saatine çevrilir.
- Satırlar kaynaklar arası örtüşür. Ham yeni kaynak dosyaları pakete eklenmedi. Sağlayıcıya göre dosya hataları ve son maç tarihleri ekrandan görülebilir. Küresel kupon ve para dağılımı için izinli temsilî veri doğrulanmadığından bu veri modele eklenmedi.

## Teknik kullanım

Paketin içindeki yama aynı dosyaların değişikliklerini taşır. Ana depoda yeni bir çalışma dalında önce yamanın uygulanabilirliğini denetlemek için `git apply --check OZBET_REV04.patch` çalıştırılır. Yama temizse `git apply OZBET_REV04.patch` kullanılabilir. Tam kopyadaki eski günlük dosyaları daha yeni depo verilerinin üzerine yazmayın. Geri dönüş için değişikliğin commit'ini geri alın ve sonradan oluşmuş veri kayıtlarını koruyun.

Python 3.12 ortamında `pipeline` dizininden çalıştırılır.

```sh
python -m pip install -r requirements.txt
python -m pytest -q tests
python -m ozbet.run --no-llm
python -m ozbet.lab
```

Son iki komut günlük dosyaları günceller. Tekrar sınama için canlı defterin bulunmadığı ayrı bir veri kopyasında `OZBET_DATA_DIR` ayarlanır. Kaynaklar yenilendikçe geçmiş test sonuçları değişebilir.

```sh
python -m ozbet.lab --replay 2026-12-19 --output denetim.json
```

Web doğrulaması `web` dizininde yapılır.

```sh
npm ci
npm run build
node scripts/lab-preview.mjs OZBET_Simulasyon_REV04.html
```

457 Python testi ve üretim derlemesi geçti. Chromium'da 360, 390 ve 1280 piksel genişliklerde gün değiştirme, arama, stres senaryosu, bültenden laboratuvara geçiş ve kayıtsız maç görünümü denetlendi. GitHub Actions ve Pages üzerinde yayın sınanmadı.
