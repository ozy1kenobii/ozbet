# OZBET REV15 • 19 Aralık 2026

Hazır kuponlar → Model karşılaştırması. REV14 varsayılan kalır. REV15 deneysel olarak aynı adayları yeniden sıralar. Ortak seçim yalnız Tek maç sekmesinde açıktır. Bu seçenek iki sıralamanın birincisi aynıysa REV14 olasılığını gösterir. Sayfa yeniden açıldığında varsayılan motora döner.

## Arşiv deneyi

5 Kasım–18 Aralık 2026 arşivinde 570 uygun MBS 1 maçı. 28 Kasım öncesi eğitim, 28 Kasım–7 Aralık doğrulama. 12 ayar arasından doğrulama logaritmik kaybı en düşük olan seçildi. 429 maçla yeniden eğitim yapıldı. 8–18 Aralık için sonuçlar eğitime girmedi. Maç öncesine ait fikstür, model ve oran zamanları arandı. Skor ayrı tutuldu. Eksik sonuçlar, çakışmalar ve tekrarlar kapsamı daraltır. Sonradan düzeltilmiş kayıtlar ve eski temel modelin eğitim geçmişi bağımsız olarak doğrulanamadı. Bu çalışma gerçek zamanlı kupon geçmişi değildir.

Her maçta uygun pazarların en yüksek olasılıklı tek tercihi değerlendirildi. Aynı maç farklı alt tablolarda yer alır. Satırlar toplanmaz. CSV içinde ana ölçüm için Grup sütununda Tek seçilir.

| Pazar | Maç | REV14 doğru | REV15 doğru | REV14 net | REV15 net |
|---|---:|---:|---:|---:|---:|
| Tek |141|112|107|-13,34|-19,43|
| Maç sonucu |140|67|65|-28,28|-33,32|
| 2,5 gol |141|87|84|-14,62|-20,12|
| Karşılıklı gol |141|83|80|-18,01|-23,38|
| 1,5 gol |105|79|79|-16,98|-16,98|
| 3,5 gol |133|84|83|-24,84|-26,72|

Her tercihe bir sanal birim. Doğruysa oran eksi bir, yanlışsa eksi bir. Ana testte isabet %79,43 → %75,89. Brier hatası 0,1666 → 0,1835. Düşük hata daha iyidir. 20 tercih değişti. 4 yanlış düzeldi, 9 doğru bozuldu, 7 maçta iki farklı tercihin doğruluk durumu aynı kaldı. Test sonrasında incelenen ortak seçim 96/121, %79,34 ve −12,98 birim. Bağımsız bir doğrulama gerektirir.

Saat 18.00 TSİ itibarıyla mevcut olan sonuçlu alt kümede günlük en fazla dört kupon denemesi yapıldı. Tek maç 6/8 ve 6/8, en az 4 oranlı karma 1/8 ve 0/8. Tüm bülten ve tüm saatler kapsanmadığı için bu küçük ek örnekten karar çıkarılmamalı.

## Yeni modele giren 29 etkin değişken

1. Marjsız olasılığın eşit dağılımdan uzaklığı
2. Takım modeli ve piyasa farkı
3. Farkın maç sonucuna özgü etkisi
4. Farkın karşılıklı gole özgü etkisi
5. Orta veri kalitesinde fark düzeltmesi
6. Piyasa marjı ile favori olasılığı etkileşimi
7. Ev ve deplasman yönü
8. Beraberlik düzeltmesi
9. Alt ve üst yönü
10. Karşılıklı gol var ve yok yönü
11. 1,5 gol çizgisi için ayrı düzeltme
12. 3,5 gol çizgisi için ayrı düzeltme
13. İlk kayıt ile son oran arasındaki logaritmik değişim
14. Son iki oran arasındaki logaritmik değişim
15. Beklenen gol farkının taraf seçimine etkisi
16. Mutlak gol beklentisi farkının beraberliğe etkisi
17. Toplam gol beklentisinin üst ve alta etkisi
18. Toplam gol beklentisinin karşılıklı gole etkisi
19. Takımların gol beklentisi farkının karşılıklı gole etkisi
20. Ağırlıklı form farkı
21. İç ve dış saha form farkı
22. Atılan ve yenilen gol ortalamalarından güç farkı
23. Sahaya özgü gol dengesi farkı
24. 14 günle sınırlandırılmış dinlenme farkı
25. İki takımın maçlarındaki toplam gol temposu
26. Geçmiş 2,5 üst sıklığı
27. Geçmiş karşılıklı gol sıklığı
28. İç ve dış sahada gol yemeden bitirilen maçlar
29. Form farkının beraberliğe etkisi

Ek iki xG ve xGA katsayısı bu eğitimde sıfır kaldı. Etkin sayıya dahil edilmedi. Bu değişkenler birlikte sınandı, tek başına her birinin faydası kanıtlanmadı. Girdi uçları sınırlandı. Katsayılar L2 cezasıyla öğrenildi. Seçilen taban marjsız piyasa oldu. Düzeltmelerden sonra her pazar kendi içinde yüzde yüze normalize edildi. Hesaplanamayan pazarda REV14 korunur. Testte 141 birinci tercihin tamamı yeni hesaplamayı kullandı.

## Tekrar çalıştırma

Aynı arşiv kopyası ile web klasöründe npm ci ardından node scripts/rev15/extract.mjs ve node scripts/rev15/eval.mjs çalıştırılır. OZBET_DATA_DIR arşiv dizinini belirler. İkinci komut fit.json dosyasını yeniden yazar, audit15.csv ve metrics15.json üretir. Yeni dönem doğrulaması yapılana kadar katsayılar dondurulmalıdır. Ücretli servis kullanılmaz.
