# OZBET REV18 • 19 Aralık 2026

## Karar

Varsayılan REV17 motoru korunuyor. REV17 arayüzündeki adı REV14 olan bu yöntem, takım ve marjsız piyasa olasılığının ortalamasını kullanır. REV17 laboratuvarındaki piyasa adayı ayrı bir karşılaştırmadır. Hazır kuponlar → Model karşılaştırması → REV18 ile deneysel motor açılır. Maç kartında arşiv özeti ve Model laboratuvarında pazar kırılımları bulunur. Kâr doğrulanmadı.

## Kaynak ve temizleme

[OpenFootball](https://github.com/openfootball/football.json) kamu malı olarak sunulan 57 sezon-lig dosyası. 6 Ağustos 2021 – 20 Eylül 2026 arasında 14 ligde 17.250 farklı maç. 16.086 maçta ilk yarı skoru mevcut. Sezonlar ve ligler tam değil. Kaynaklar dosyası her indirme bağlantısını, kayıt sayısını ve SHA256 özetini içerir. İlave ücretli hizmet veya otomatik bahis yoktur.

Doğrudan [0, 0] olarak kaydedilmiş sıfır skoru dahil edildi. Skoru olmayan fikstürler, 1 Kasım 2026 ve sonrası, açık uzatma veya penaltı alanı olan kayıtlar, geçersiz skorlar ve yinelenen karşılaşmalar dışarıda tutuldu. Aynı lig, gün ve takım için çift maç görülmedi. Ad ve tarih düzeltmeleri için ikinci sağlayıcı teyidi yoktur.

## A • Oransız tarihsel test

1 Temmuz 2024 sonrası en az 6 takım geçmişi ve 50 lig kaydı bulunan 8.565 maç. Aynı gün maçları toplu işlenip sonuçları günün tüm tahminlerinden sonra eklenir. Önceki en çok 380 lig maçındaki en sık sonuç %43,43 isabet ve 0,65218 üç sonuçlu Brier hatası verdi. REV18 arşiv bileşeni %48,36 ve 0,61676 verdi. Bu testin karşılaştırması lig sıklığıdır. REV17 için aynı maçların maç öncesi model verileri ve oranları bulunmadığından burada REV17 karşılaştırması veya kâr hesabı yapılamaz.

Son 20 kayıtta takım başına atılan ve yenilen gol ortalamaları, en yeni kayıttan geriye 0,94 üzeri sıra ile ağırlıklandırılır. İlgili saha ortalaması, 6 maç ağırlığında genel takım ortalamasıyla dengelenir. Beklenen gol, hücum ile rakip savunma ortalamasının yarı yarıya birleşimidir. 0–15 gollük bağımsız Poisson matrisi normalize edilir. İlk yarıda gol görülme sıklığı, son beş maç puanı ve gol yemeden bitirme oranı açıklama alanlarıdır. Bunlar kadro, xG veya olay verisi değildir.

## B • OZBET oranlı karşılaştırması

Daha önce incelenmiş 8–18 Aralık 2026 döneminde 141 maç. Arşiv eşlemesi aynı ligde normalleştirilmiş ad ve elle tanımlı eş adlar ile yapılır. 210 günden eski takım bilgisi veya yetersiz kayıt durumunda standart motor kullanılır. 68 maçta iki takım eşleşti. Bu grupta 54/68 ve −5,75 birimden 52/68 ve −7,77 birime geçildi. Diğer 73 maçta standart hesap kullanıldı. 8 tek maç tercihi değişti. Deneysel karışım %75 standart + %25 arşiv. Ağırlık bir deneme varsayımıdır. Yeni arşiv özeti 1 Kasım 2026 öncesindeki karşılaşmalara uygulanmaz.

Her seçimde bir sanal birim. Doğru seçim neti oran eksi bir, yanlış seçim neti eksi bir. Getiri net toplamın seçim sayısına bölümüdür. Aynı maç farklı pazarlarda yer alır, gruplar toplanmaz. Brier tek seçilen olayın ikili hatasıdır. Kuponlar aynı bülten anlarında 3–4 farklı maç, en az iki pazar ailesi ve toplam en az 3,00 ile üretildi. Tekrar eden maçlar nedeniyle bağımsız değildir. Az sayıda kupondan kalıcı iyileşme sonucu çıkmaz.

| Pazar | Motor | İsabet | Yüzde | Net birim | Getiri | Brier |
|---|---|---:|---:|---:|---:|---:|
|Tek|REV17|112/141|79.43%|-13.34|-9.46%|0.16655|
|Tek|REV18|110/141|78.01%|-15.36|-10.89%|0.16890|
|Tek|Piyasa|112/141|79.43%|-14.68|-10.41%|0.16465|
|MS|REV17|67/140|47.86%|-28.28|-20.20%|0.23644|
|MS|REV18|69/140|49.29%|-23.47|-16.76%|0.24092|
|MS|Piyasa|65/140|46.43%|-33.38|-23.84%|0.23073|
|KG|REV17|83/141|58.87%|-18.01|-12.77%|0.24473|
|KG|REV18|80/141|56.74%|-22.53|-15.98%|0.24480|
|KG|Piyasa|79/141|56.03%|-25.06|-17.77%|0.24343|
|2,5|REV17|87/141|61.70%|-14.62|-10.37%|0.23180|
|2,5|REV18|85/141|60.28%|-17.57|-12.46%|0.23384|
|2,5|Piyasa|86/141|60.99%|-17.16|-12.17%|0.23078|
|1,5|REV17|79/105|75.24%|-16.98|-16.17%|0.18188|
|1,5|REV18|79/105|75.24%|-16.98|-16.17%|0.18278|
|1,5|Piyasa|79/105|75.24%|-16.98|-16.17%|0.18260|
|3,5|REV17|84/133|63.16%|-24.84|-18.68%|0.22789|
|3,5|REV18|83/133|62.41%|-26.26|-19.74%|0.22891|
|3,5|Piyasa|83/133|62.41%|-26.72|-20.09%|0.22644|
|Kupon|REV17|2/24|8.33%|-17.66|-73.59%|0.09647|
|Kupon|REV18|3/23|13.04%|-13.49|-58.66%|0.12668|

## Kapsam ve kurulum

Kadro, sakatlık, hava, kaleci etkisi, şut konumları ve dünya bahis hacmi bu kaynağın dışında kaldı. Arşiv sabit bir kesittir. Yeni veri için yeniden oluşturulmalıdır. Gelecek dönemde eşleşme azaldığında standart motora dönüş beklenir. Arşiv tarihi bağımsız yayın anı garantisi vermez. Doğrudan gerçek para kullanımı için kanıt yoktur.

Windows ZIP içeriğini çıkarın. Yalnız yayımlamaya karar verirseniz OZBET_REV18_YAYINLA.cmd çalıştırılıp Y ile onaylanır. Önceki web sürümünün Git geçmişi korunur. Canlı siteye otomatik yükleme yapılmadı.

Tekrar çalışma için web klasöründe npm ci sonrası python scripts/archive18.py raw klasor ve node scripts/check18.mjs rows.json komutları kullanılır. raw kaynak JSON dizini, klasor mevcut çıktı dizinidir. Dahili teknik ZIP'te kaynak girdileri ve REV17 tabanına uygulanan değişiklikler bulunmaktadır.
