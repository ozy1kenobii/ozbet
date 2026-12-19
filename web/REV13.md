# OZBET REV13 · Günlük kullanım

Bülten günlük maçları, Hazır kuponlar modelin oluşturduğu seçenekleri, Takibim ise bu cihazda maçtan önce kaydettiğin kuponları gösterir. Kuponum kendi seçtiğin oranlarla deneme yapman içindir. Karne, OZBET'in eski tahmin geçmişini ayrı tutar.

## 30 değişiklik

### Ana sayfa ve telefon
1. Yeni OZBET işareti, uygulama simgeleri ve yüksek kontrastlı yazı düzeni.
2. Üst menü ve başparmakla kullanılabilen alt menü.
3. Yenilenen açık ve koyu tema.
4. Temsili formalarla öne çıkan maçlar ve kaydırarak maç değiştirme.
5. Gün, veri saati ve tek tuşla son yayımlanmış dosyayı tekrar okuma.
6. Telefonlarda ayrıntıları erteleyen küçük bülten dosyası ve tam dosyaya dönüş.
7. Ana menüde yoğunluğu azaltan Diğer bölümü ve klasik bültene erişim.

### Maç araştırması
8. Türkçe karakter ve noktalama farklarına toleranslı takım, lig ve maç kodu arama.
9. Yaklaşan, tüm ve sonuçlanmış karşılaşma görünümü.
10. Ligleri açıp kapatma ve listeyi kademeli yükleme.
11. Gelecek iki saatteki maçlara özel filtre.
12. Takım verisiyle hesaplanan maçları ayıran filtre.
13. Maç sonucu, gol sınırları ve karşılıklı gol oranlarına tek listeden geçiş.
14. Orana dokunarak kişisel deneme kuponuna ekleme ve tekrar dokunarak çıkarma.
15. Sayfadan ayrılmadan maç özeti, form ve olasılık dağılımı.
16. Özette model ile başa baş olasılığını aynı satırda karşılaştırma.
17. Favori maçların bültende ve Takibim ekranında saklanması.

### Günlük sanal kuponlar
18. Günün verisinden otomatik ve tarihe bağlı ayrı hazır kupon sayfası.
19. Karma, gol ve tek maç seçenekleri.
20. Karma ve gol kuponlarında varsayılan 4,00 alt sınırı ve değiştirilebilir eşik.
21. İkili kuponlarda farklı pazarlar ve farklı maçlar. Aynı listedeki bir maç tek kuponda yer alır.
22. Çelişkili maç kimliği, eski oran, eksik model ve başlama saati denetimi.
23. Eşleşme bulunmadığında eleme nedenleri ve adetleri.
24. Seçim gerekçeleriyle birlikte model, marjsız piyasa ve başa baş olasılığı.
25. Kupon metnini tarih ve oranlarla kopyalama.

### Sonuç kontrolü
26. Başlama öncesinde oran ve tahmini sabitleyerek sanal kayıt oluşturma.
27. Seçilen gün tekrar açılınca sonuçları o günün yayımlanmış skorlarıyla değerlendirme.
28. Belirsiz, değişmiş veya çelişkili sonuçları ayrı işaretleme.
29. Gün bazında kazanan, sonuçlanan, net birim ve getiri hesabı.
30. Kişisel kayıtları sistem karnesinden ayırma ve ayrıntılı raporları açılır bölümlere taşıma.

## Hesap ve sınırlar

Karma kuponlarda geçerli oranlar iki farklı maçtan ve iki farklı pazar grubundan gelir. Gol kuponlarında karşılıklı gol ile bir toplam gol seçimi eşleştirilir. Tek maç sekmesi bir maç için bir seçim gösterir. Bültenin MBS bilgisi maç düzeyindedir. Ayrı bahis pazarının güncel tekli uygunluğu doğrulanmaz.

Model yalnızca orta veya yüksek veri kalitesindeki takım modelini kullanır. İki ya da üç seçenekli bir pazarın bütün oranları normalleştirilir. Model olasılığı ve marjı çıkarılmış piyasa olasılığı eşit ağırlık alır. İkisi arasındaki fark 20 yüzde puanından fazlaysa veya ortalama %30 altındaysa seçim elenir. Bunlar deneysel ayarlardır. Önceki sohbetlerde kullanılan araştırma simülasyonlarıyla birebir aynı hesabı yapmaz.

Maçların bağımsız olduğu varsayılır. İki seçim olasılığı çarpılır. Her maç çifti için eşik üzerindeki en yüksek tahmin alınır. Sonra yüksek tahminden aşağı doğru, aynı maçı tekrar etmeden en fazla dört kupon seçilir. Bu yöntem tüm kuponların toplam performansını eniyilediği iddiası taşımaz. Yeterli eşleşme yoksa liste kısa kalabilir.

Başa baş olasılığı 1 / toplam oran. Sanal birim başına beklenen net getiri, tahmin ile oranın çarpımından 1 çıkarılarak bulunur. Tek bir yüksek yüzde, kârlılık kanıtı sayılmaz. Olasılıkların geçmiş başarıyla uyumu henüz doğrulanmadı.

Her kayıt bir sanal birimdir. Bir seçim kesin kaybettiğinde kupon kaybeder. Kazanç için tüm sonuçlar doğrulanmalıdır. Bahis iptali, iade ve operatör kararı otomatik tahmin edilmez. Bu site bahis işlemi yapmaz. Kayıtlar tarayıcıya özeldir ve silinirse geri getirilemez.

## Teknik notlar

Bülten #/ yolunda, günlük kuponlar #/hazir ve takip listesi #/takip yolundadır. Tarihli görünüm örneği #/hazir/2026-12-19. Tanımlı günler Türkiye saatine göre okunur. Oranın zaman damgası altı saati aştığında hazır kupon üretiminde kullanılmaz. Açık sayfa beş dakikada bir en son yayımlanmış bülteni denetler. Veri üretim sıklığı mevcut GitHub Actions planına bağlıdır.

Web klasöründe Node 22 ile sırasıyla npm ci, npm run build ve npm run test:desk çalıştırılır. Derleme, hafif bülten dosyalarını dist/data/desk altına ekler. Mevcut yayın iş akışı tam veriyi daha sonra kopyalar. Ücretli hizmet ve API anahtarı gerekmez.
