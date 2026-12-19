# OZBET REV16 • 19 Aralık 2026

## Sonuç

PAS. Kârlı olduğu doğrulanan bir yöntem bulunmadı. Kartlar sanal deney içindir. Pazarın tekli oynanabildiği ve kuponun kabul edileceği garanti edilemez. Yeni ücretli servis veya otomatik bahis işlemi yoktur.

Hazır kuponlar → Karma veya Gol → Kupon planı. Varsayılan toplam oran en az 3,00. 3 veya 4 farklı maç, en az iki pazar ailesi, en çok 6 sanal kupon. İsteğe göre 1–10 kupon sınırı, tekrarsız veya maç başına en fazla 2 ya da 3 kullanım. Aynı iki kupon en çok bir maçı paylaşabilir. Aynı maç için ikinci bir seçim kullanılmaz. Kurallar yüzünden daha az kupon çıkabilir. Yeni bir deney seçimi maç sayısını 3 veya 4 ayarına geri getirir. Her deneyin geçmişi standart karma planına aittir. Tek maç ekranı ayrı çalışır.

## Testin sınırları

OZBET arşivi, 5 Kasım–18 Aralık 2026. Önce 570 uygun MBS 1 maçı saptandı. Tüm maçlar kombineye girmedi. Sonuçlu maçlar, kaydedilmiş zaman damgaları ve çakışma kontrolleri kullanıldı. Maç öncesi oran, fikstür ve model kaydının en geç olanından önce maç havuza giremez. Veri en çok 6 saatliktir. 09.00 TSİ'den başlayarak 15 dakikada bir, 18.00 öncesi en az 6, sonrasında en az 3 uygun maç bulunan ilk anda tek bir bülten oluşturuldu. Bu koşul 24 günde sağlandı. Arşivde sonuçsuz veya eski kaydı üzerine yazılmış maçlar bulunabilir. Bu, oynanmış kupon geçmişi veya yeni bir ileriye dönük doğrulama değildir. Aynı tarihler önceki model deneylerinde de kullanıldı.

Kısa liste, REV14 adayları arasından p × (p × oran)^0,35 ölçüsüne göre en fazla 10 maç içerir. Maç başına en fazla 4 seçim, önce her aileden en iyi örnek alınır. Arama bu alt kümede yapılır. Fiyatlar yüzde bir hassasiyette çarpılır. Toplam oran 3–100. Model olasılıkları bağımsızlık varsayımıyla çarpılır. Gerçek sonuçlar ve ortak maçlar bağımlı olabilir. Dengeli sıralama ln(p) + 0,35 × ln(p × oran) − 0,6 × en büyük mutlak model ve piyasa farkı. Bu katsayılar deneysel. Sanal net = doğruysa toplam oran − 1, yanlışsa −1. Getiri = toplam net / kupon sayısı. Brier = ortalama (p − sonuç)². Kayıp serisi ve tepe noktasından düşüş günlük seçim sırasındadır.

## Karşılaştırma

İlk 18 gün 7 Aralık dahil geliştirme döneminde, son 6 gün kontrol dönemindedir. Geliştirmede en az 10 gün ve 25 kupon üreten 54 yöntemden en yüksek getirili 30 numara bile 53 kuponda 2,98 birim kaybetti. Kontrolde 24 kuponda 17,66 birim daha kaybetti. Kazanan bir yöntem olarak sunulmuyor.

60 deneyden 59'u en az bir kupon üretti. 57 numara pozitif teorik getiri bulamadı. 5.292 deney satırı 2.323 farklı kupona karşılık geldi. İki eski motor karşılaştırması ve üç yapı kontrolü ile toplam 5.696 satır ve 2.500 farklı kupon var. Aynı maçları içeren sonuçlar bağımsız sayılmamalı. 63 ve 64, 21 ve 22 için çapraz kontroldür. Eski ikililer en fazla 4 kupon ve tekrarsız çalışır. Bu nedenle motorlar arası fark sadece maç sayısına bağlanamaz.

Sadece 28 numara, aynı saatte başlayan maçlar, tüm arşivde artıda kaldı. İlk dönemde 6/20 ve −0,90 birim. Son dönemde 3/6 ve +3,42 birim. 60 denemeden sonra seçilmiş bu küçük örnek güvenilir kâr kanıtı sağlamaz. Toplam net yuvarlanmamış değerlerden hesaplanır.

## Yeniden üretim

Aynı arşiv kopyasında OZBET_DATA_DIR veri klasörünü gösterirken web klasöründen npm ci, node scripts/rev15/extract.mjs, node scripts/replay16.mjs, npm run build ve npm run test:desk çalıştırılır. Çıktılar oz16.csv, audit16.csv ve uygulamadaki study16.json dosyalarıdır. Yöntemleri yeni sonuçlar üzerinde sınarken mevcut kuralları sabit tutun.

## Deney numaraları
1. Dengeli
2. En yüksek olasılık
3. Beklenen getiri
4. Zayıf halka
5. Piyasa sırası
6. Takım sırası
7. Kötümser olasılık
8. Kötümser getiri
9. Piyasa ve takım uzlaşısı
10. En düşük marj
11. Düşük görüş farkı
12. Pozitif takım sapması
13. Düşük oynaklık
14. Oran dengesini koru
15. Taze oran önceliği
16. Kısa zaman aralığı
17. Maçları zamana yay
18. Farklı lig önceliği
19. Pazar çeşitliliği
20. Farklı başlama saatleri
21. Yalnız üçlü
22. Yalnız dörtlü
23. Tüm ligler farklı
24. Aynı lig tekrarı
25. Üç pazar ailesi
26. İki pazar ailesi
27. Tüm saatler ayrı
28. Tek saat
29. İki saat içinde
30. Son bir saatin oranları
31. Maç sonucu içersin
32. Yalnız gol
33. KG içersin
34. KG hariç
35. Toplam gol hariç
36. Üst içersin
37. Alt içersin
38. Alt ve üst birlikte
39. Ev sahibi galibiyeti
40. Deplasman galibiyeti
41. KG var
42. KG yok
43. 1,5 üst
44. 2,5 üst
45. 2,5 alt
46. 3,5 alt
47. Düşük oranı ele
48. Yüksek oranı ele
49. Her ayak en az %55
50. Oran farkı en çok 0,40
51. Toplam 3–4
52. Toplam 4–6
53. Toplam 6 ve üzeri
54. Her ayakta model önde
55. Ortalama marj en çok %15
56. Görüş farkı en çok 8 puan
57. Teorik başa baş üstü
58. Takım modeli başa baş üstü
59. Bir ayakta pozitif beklenti
60. Her ayakta marj en çok %20
61. REV14 ikili 4+
62. REV14 ikili 3+
63. REV16 üçlü
64. REV16 dörtlü
65. REV16 tekrarsız
