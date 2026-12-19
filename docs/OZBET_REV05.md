# OZBET REV05 · 19 Aralık 2026

Bu paket çevrimdışı geliştirme kopyasıdır. GitHub'a gönderilmedi. Yeni ücretli istek, anahtar veya abonelik yok. Günlük güncelleme, mevcut GitHub Actions akışının çalıştığı bir depoya uygulandığında devreye girer.

## Kullanım

Bültenden **MBS 1 · Simülasyon laboratuvarı** açılır. Takım adı veya lig kodu aranır. REV05 olasılıklarının altındaki puanlar önceki harmana göre değişimi gösterir. Yerel oran grafiğinde 1, X ve 2 ayrı seçilir. “Gün gün test” bölümünde lig veya tek değişken etkisi incelenebilir. Önizleme HTML'si 19–20 Aralık verilerinin sabit bir kopyasıdır.

## Ölçüm

19 Kasım – 18 Aralık arşivinden REV04 ile aynı 357 karşılaşma kullanıldı. Eğitim için aynı maç kodu, lig, başlama saati ve skorun eşleştiği tarih damgalı aylık kayıtlar arandı. Maç başladıktan en az 105 dakika sonra kaydedilmiş ve test gününden önce bilinen sonuçlar eğitime alındı. Son eğitimde 317 örnek vardı. Diğer 40 kayıt, eğitim için gerekli doğrulamayı geçmedi.

Her test günü sıfırdan eğitildi. En az 80 maç ve 5 farklı maç günü gerektiren ilk dönem sonrasında 27 Kasım – 14 Aralık arasındaki 16 maç gününde 265 karşılaştırma yapılabildi. Daha önce arşivlenmiş dış verilerin geçmişteki her sürümü doğrulanamıyor. Bu nedenle geriye dönük sonuçlar keşif amaçlıdır.

| Yöntem | Doğru | Üç sonuçlu Brier |
|---|---:|---:|
| Arşivdeki OZBET | 122 | 0,621704 |
| Marjsız piyasa | 125 | 0,623205 |
| REV04 harmanı | 125 | 0,621911 |
| REV05 birleşik deney | 125 | 0,619619 |

Brier, üç sonuç için olasılık ile gerçekleşme göstergesi arasındaki farkların kareleri toplamının ortalamasıdır. Düşük değer daha iyidir. REV05 eksi REV04 farkı −0,002292. Maç günlerini birlikte tutan 5.000 yeniden örneklemede %95 aralık −0,01251 ile +0,00772 arasındadır. Sıfırı içerir. Sürekli üstünlük ve kârlılık kanıtlanmadı.

## Tek tek sınanan etkenler

Her satırdaki iki ölçüm aynı maçları kapsar. Farklı satırlar birbirleriyle doğrudan karşılaştırılmamalıdır.

| Ek değişken | Maç | Önceki isabet | Deney isabeti | Önceki Brier | Deney Brier |
|---|---:|---:|---:|---:|---:|
| Son lig maçından beri geçen gün | 265 | 125 | 123 | 0,621911 | 0,622400 |
| Şehirler arası mesafe | 265 | 125 | 129 | 0,621911 | 0,622375 |
| Yerel oran değişimi | 243 | 115 | 116 | 0,619078 | 0,619994 |
| Uluslararası referans | 245 | 118 | 119 | 0,617627 | 0,616429 |
| Kalibrasyon | 265 | 125 | 125 | 0,621911 | 0,618501 |

İki tarafta da eksik kaydı bulunan 25 arşiv satırı vardı. Sonuç zamanı da doğrulandığında hiçbir test gününde kadro için en az 25 eğitim örneği oluşmadı. Kadroya katkı atanmamıştır. Uluslararası oran geçmişi ilk doğrulanmış gözlemle başlar. Daha eski dış fiyatlar geriye doğru üretilmez. Tek bir referans piyasası dünya kupon dağılımı olarak gösterilmez.

## Model ve sınırlar

- REV04 harmanının log olasılıklarına her değişken için ayrı öğrenilen doğrusal düzeltmeler eklenir. Çok sınıflı logaritmik kayıp, L2 cezası 12 ile en aza indirilir. Katsayılar ±0,45 ve toplam merkezlenmiş düzeltme ±0,25 ile sınırlandırılır. Bu değerler deney varsayımlarıdır. Yeni olasılıklar softmax ile normalize edilir.
- Kalibrasyon, tahminin fazla veya az kesin olmasını düzeltir. En az 40 eğitim maçı olan liglerde ortak katsayıya lige özgü düzeltme eklenir. Mevcut örnekte yalnız ENG2 eşiği geçti. 13 lig için ayrı sonuç görüntülenebilir. Az örnekli ligler karar dayanağı sayılmaz.
- İlk koşuda 49 ve 28 maç için REV05 kayıtları 19 Aralık 13.46 TSİ'de üretildi. Önceki 77 REV04 kaydı değiştirilmedi. 77 maçta mesafe, 73 maçta son lig maçı aralığı, 73 maçta uluslararası referans ve 44 maçta iki veya daha fazla farklı yerel oran kaydı mevcut. İki takımda eksik listesi bulunan 5 maç var. Tek taraflı bilgi karşı tarafa sıfır eksik atamak için kullanılmaz.
- Kulüp şehir merkezleri kuş uçuşu mesafe için kullanılır. Stat, gerçek rota, dinlenme saati ve takımın seyahat programı doğrulanmamıştır. Maç aralığı son lig maçından hesaplanır. Başka turnuvalar dikkate alınmadığı için bu değer gerçek yorgunluk ölçüsü değildir.
- Şehir ve koordinat kaynağı [GeoNames](https://www.geonames.org/export/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 19 Aralık 2026 tarihli [cities15000, cities500 ve PT](https://download.geonames.org/export/dump/) dosyalarından 216 takım anahtarı için seçilmiş şehir adları, koordinatlar ve GeoNames kimlikleri kullanıldı. Kulüp eşlemesi ve mesafe hesabı OZBET çalışmasıdır. Diğer kaynaklar için OZBET_REV04.md dosyasına bakın.

## Dosyalar ve güncelleme

Paket tam kaynak kopyası ile birbirinin alternatifi olan iki yama içerir. Mevcut deponun yeni tarihli günlük dosyalarını paketle değiştirmeyin.

- Ana kaynak sürümü 3ef243f53ccbaa46f34014cf713aab38a29246a5 için OZBET_REV05.patch kullanılır.
- REV04 geliştirme kopyası 1694f8f için REV04_REV05.patch kullanılır. İki yama birlikte uygulanmaz.
- Mevcut depoda önce yeni bir dalda seçilen yama için git apply --check, ardından git apply çalıştırılabilir. Geri dönüşte değişiklik commit'i geri alınır. Sonradan oluşan canlı kayıtlar ayrı korunur.
- Günlük akışta pipeline dizininden sırasıyla python -m ozbet.run --no-llm, python -m ozbet.lab ve python -m ozbet.context_run çalışır. Son komut yeni referans gözlemlerini ayrı ekler. Eğitim kümesi data/context/training.json içinde teslim edilmiştir. Boş test kopyasında yeniden kurmak için python -m ozbet.context_run --seed Denetim_357.json kullanılır.
- 467 test, web üretim derlemesi, 360 / 390 / 1280 piksel ekran testleri ve temiz kopyaya yama uygulama denetimi yapıldı. GitHub üzerindeki zamanlanmış çalışma ve yayın doğrulanmadı.
