# Google Play: mağaza kaydı ve kapalı test

Bu klasör Play Console'a girilecek her şeyi tutar: mağaza metinleri (TR/EN), görseller, Veri güvenliği ve
içerik derecelendirmesi cevapları, kapalı test adımları.

| Dosya | Play Console'da nereye |
|---|---|
| `../icon-512.png` | Ana mağaza kaydı › Uygulama simgesi (512×512) |
| `feature-graphic-tr.png`, `feature-graphic-en.png` | Ana mağaza kaydı › Öne çıkan grafik (1024×500) |
| `screenshots/tr/1-7.png`, `screenshots/en/1-7.png` | Ana mağaza kaydı › Telefon ekran görüntüleri (1080×2160) |
| `../privacy.html` | Uygulama içeriği › Gizlilik politikası (GitHub Pages adresi, aşağıda) |
| CI'daki **aab** artifact'i | Test › Kapalı test › Yeni sürüm oluştur |

Ekran görüntüleri (v3.0 arayüzü) Playwright ile oyunun kendisinden alındı (400×800, ×2,7): 1 şantiye, 2 pazarlık, 3 ekipler,
4 ihale masası, 5 araştırma enstitüsü, 6 mega proje, 7 uzay çağı. 1–4 gündüz, 5–7 gece teması. Yeniden üretmek için:
`node tools/store-shots/gen-saves.mjs 0.08 0.5 4 12 21 32 && node tools/store-shots/shoot.mjs docs/play-store/screenshots`
(bot, sabit tohumla oynar ve o saatlerdeki kaydı alır).

## AAB nereden gelir

Her push ve PR'da CI, APK'nın yanında `ConcreteEmpire-<sürüm>.aab` üretir (Actions › ilgili çalışma ›
Artifacts › **aab**, zip içinde). AAB, `ANDROID_KEYSTORE_BASE64` ile aynı `katkarsiligi` anahtarıyla imzalanır;
Play bu anahtarı **yükleme anahtarı** olarak kaydeder, kullanıcılara giden sürümü Google kendi
uygulama imzalama anahtarıyla imzalar. Dosya adında `-TESTKEY` varsa secret'lar eksiktir; o dosyayı Play'e yükleme.

- targetSdk 36 (Android 16): Google Play, 31 Ağustos 2026'dan sonra yeni uygulamalarda bunu ister. minSdk 24.
- Her yeni yüklemede `android/build.sh` içindeki `VERSION_CODE` bir artmalı; Play aynı numarayı ikinci kez kabul etmez.
- Play'den kurulan sürüm Google'ın anahtarıyla imzalanacağı için itch.io'daki APK'nın üstüne kurulmaz
  (ve tersi). v3.0'dan beri kayıt kodu yok; kayıt cihazda kalır.

## Gizlilik politikası adresi

`docs/privacy.html` ve oyunun web sürümü `.github/workflows/pages.yml` ile GitHub Pages'e yayınlanır. Bir kerelik ayar: repo
**Settings › Pages › Build and deployment › Source: GitHub Actions**. Tanıtım sayfası (mağaza kaydındaki "Web sitesi" alanı için): https://theaob.github.io/concrete-empire/ , web sürümü: https://theaob.github.io/concrete-empire/play/ , kullanım koşulları: https://theaob.github.io/concrete-empire/terms.html . Gizlilik adresi:

**https://theaob.github.io/concrete-empire/privacy.html**

---

## Mağaza metinleri

### Türkçe (tr-TR, varsayılan dil)

**Uygulama adı** (en çok 30): `Concrete Empire: İnşaat Tycoon`

**Kısa açıklama** (en çok 80):
> Kat karşılığı pazarlık et, bina dik, ihale kazan, mega projelerle uzaya uzan!

**Tam açıklama** (en çok 4000):

```
Concrete Empire'da küçük bir müteahhit olarak başlıyorsun. Arsa sahipleriyle kat karşılığı pazarlık et, binayı kendi cebinden yap, daireleri sat ya da kirala. Tek bloktan koca sitelere, devlet ihalelerine, mega projelere ve sonunda uzaya uzan!

🤝 GERÇEK BİR PAZARLIK
Her arsa sahibinin bir mizacı ve sabrı var. Kaç daire vereceğini, ne kadar nakit ekleyeceğini sen belirlersin. Kârlı aralığı ve zarar uyarısını ekranda görürsün; fazla sıkıştırırsan masadan kalkar.

🏗️ CANLI ŞANTİYE
Hafriyattan çatıya bina kat kat yükselir. Gündüz ve gece temalı yeni arayüz, telefona göre tasarlanmış alt menü. Şantiyeye dokunarak işi hızlandır.

🧑‍💼 EMLAK MÜDÜRÜ VE ÇEVRİMDIŞI İNŞAAT
Sen yokken emlak müdürün parselleri imzalar, inşaat sürer, kiralar işler. Gece bekçisi tutarsan firma saatlerce çalışmaya devam eder. Döndüğünde ne kazandığını görürsün.

🏠 SAT YA DA KİRALA
Teslimde hepsini sat, yarısını kirala ya da hepsini kiraya ver. Ekonomik, Standart ya da Lüks kalite seç; kalite fiyatı ve itibarını etkiler.

📈 FİRMANI BÜYÜT
Kalfa, usta, kalıpçı ve demirci ekipleri, beton pompası, kule vinç, beton santrali… Geliştirmelerle firmanı güçlendir, günlük görevleri tamamla.

🏛️ DEVLET İHALELERİ
Okul, üniversite, köprü, tünel, otoyol, baraj ve havalimanı. Hakediş ya da yap-işlet-devret modelini seç, komisyonla pazarlık et. İstersen zarf ver; ama soruşturma riskini de göze al!

🔬 ARAŞTIRMA ENSTİTÜSÜ
İnşaat Teknolojileri Araştırma Enstitüsü'nü kur: kendiliğinden yerleşen beton, prefabrik modüller, BIM, deprem izolatörleri, 3B beton baskı ve daha fazlası.

🏟️ MEGA PROJELER
Şehir hastanesi, olimpiyat stadyumu, hızlı tren hattı, bin metrelik kule, yapay ada, kanal, akıllı şehir ve Uluslararası Uzay Araştırmaları Merkezi. Her biri firmana kalıcı bir bonus kazandırır.

🚀 UZAY ÇAĞI
Araştırma merkezinde uzay teknolojileri geliştir, asteroit kuşağına maden gemileri gönder; Ay'ı, Mars'ı, Venüs'ü ve ötesini terraform et.

⭐ MARKA DEĞERİ
Firmayı yeniden kur, bu şirkette kazandığın tüm marka puanlarını al ve daha güçlü başla.

✔ Sonu olmayan oyun, kendi hızında oyna
✔ Oynamak için internet ve hesap gerekmez
✔ İsteğe bağlı ödüllü reklamlar: yalnızca sen basınca
✔ Google Play Games başarımları ve liderlik tabloları
✔ Türkçe ve İngilizce
```

### English (en-US)

**App name** (max 30): `Concrete Empire: Build Tycoon`

**Short description** (max 80):
> Haggle for land, raise towers, win tenders and build your way to space!

**Full description** (max 4000):

```
In Concrete Empire you start as a small contractor. Strike flat-for-land deals with landowners: they give you the plot, you build out of your own pocket and hand them the agreed units. The rest are yours to sell or rent out. Grow from single blocks to huge estates, government tenders, mega projects and finally space!

🤝 REAL HAGGLING
Every landowner has a temper and limited patience. You decide how many units to give and how much cash to add. The profitable range and loss warnings are on screen; push too hard and they walk away.

🏗️ A LIVING SITE
The building rises floor by floor, from excavation to roof. A new day and night UI with a bottom bar made for phones. Tap the site to speed things up.

🧑‍💼 ESTATE MANAGER AND OFFLINE BUILDING
While you're away your estate manager signs plots, construction keeps going and rent keeps coming in. Hire a night watchman and the firm works for hours. See what you earned when you come back.

🏠 SELL OR RENT
On handover sell all, rent out half or rent out all. Pick Economy, Standard or Luxury quality; it changes prices and your reputation.

📈 GROW YOUR FIRM
Foremen, master crews, formwork and rebar teams, concrete pumps, tower cranes, batching plants… Invest in upgrades and complete daily tasks.

🏛️ GOVERNMENT TENDERS
Schools, universities, bridges, tunnels, motorways, dams and airports. Pick progress billing or build-operate-transfer and haggle with the commission. Slip an envelope if you dare, but mind the investigation!

🔬 RESEARCH INSTITUTE
Found the Construction Technologies Research Institute: self-compacting concrete, prefab modules, BIM, seismic isolators, 3D concrete printing and more.

🏟️ MEGA PROJECTS
City hospital, Olympic stadium, high-speed rail line, kilometre-high tower, artificial island, ship canal, smart city and the International Space Research Centre. Each gives your firm a permanent bonus.

🚀 SPACE ERA
Develop space technologies in the research centre, send mining ships to the asteroid belt, and terraform the Moon, Mars, Venus and beyond.

⭐ BRAND VALUE
Refound your firm, keep every brand point this company earned and start stronger.

✔ Endless game, play at your own pace
✔ No internet or account needed to play
✔ Optional rewarded ads, only when you tap
✔ Google Play Games achievements and leaderboards
✔ English and Turkish
```

**Kategori:** Oyun › Simülasyon. **Etiketler:** Tycoon, İnşaat, Boşta kalma (idle), Tek oyunculu, Çevrimdışı.

### Sürüm notları 3.0 (vc20)

Play Console › sürüm › "Bu sürümdeki yenilikler" kutusuna etiketleriyle birlikte yapıştır (dil başına en çok 500 karakter):

```
<tr-TR>
3.0: Yepyeni görünüm!
• Gündüz ve gece temalı yeni arayüz, alt menüden 5 sekme
• Yeni uygulama simgesi
• Tüm ekranlar sadeleşti, telefonda daha rahat dokunma
• Marka değeri Menü'ye taşındı
• Küçük ekranlarda Geliştir sekmesinin yana kayması düzeltildi
</tr-TR>
<en-US>
3.0: A whole new look!
• New day and night UI with 5 tabs in a bottom bar
• New app icon
• Simpler screens, easier tapping on phones
• Brand value moved to Menu
• Fixed the Upgrades tab sliding sideways on small screens
</en-US>
```

---

## Uygulama içeriği (App content) cevapları

v2.4'ten itibaren (AdMob ödüllü reklam + Play Games) cevaplar:

| Bölüm | Cevap |
|---|---|
| Gizlilik politikası | `https://theaob.github.io/concrete-empire/privacy.html` |
| Uygulama erişimi | Tüm işlevler özel erişim olmadan kullanılabilir |
| Reklamlar | **Evet**, reklam içeriyor (AdMob ödüllü video; yalnızca oyuncu "reklam izle"ye basınca) |
| İçerik derecelendirmesi | Kategori: Oyun. Şiddet, cinsellik, küfür, uyuşturucu, kumar: hayır. Kullanıcılar etkileşim kurabiliyor mu / içerik paylaşıyor mu: hayır. Konum paylaşımı: hayır. Dijital satın alma: hayır. Beklenen sonuç: PEGI 3 / Herkes |
| Hedef kitle | **13-15, 16-17, 18+** (13 altını seçme: Aile politikası ve reklam kısıtları devreye girer). "Çocuklara hitap ediyor mu?": Hayır |
| Haber uygulaması | Hayır |
| Veri güvenliği | Aşağıda |
| Kamu uygulaması / Finans özellikleri / Sağlık | Hayır / Hiçbiri / Hayır |
| Reklam kimliği (Advertising ID) | **Evet**, kullanıyor. Amaç: **Reklam veya pazarlama** (+ Analiz, Sahtekarlık önleme). Manifest'te `AD_ID` izni var |

### Veri güvenliği (Data safety)

Play Games Hizmetleri eklendiği için form artık **"Hayır" değil**. Oyunun kendisi veri göndermez (kayıt cihazdaki
WebView depolamasında durur, oyun ekranı çevrimdışı), ama Play Games SDK'sının topladıklarını beyan etmek gerekiyor.
Google'ın listesi: [Play Games Hizmetleri veri toplama](https://developer.android.com/games/pgs/data-collection).
O sayfaya göre önerilen cevaplar (formu doldururken sayfayla bir daha karşılaştır):

- Veri topluyor ya da paylaşıyor mu? **Evet**. Aktarımda şifreleniyor mu? **Evet** (HTTPS).
- Kullanıcı silme isteyebiliyor mu? **Evet**: Play Games profili veya Google Hesabı üzerinden.

| Veri türü | Toplanıyor | Paylaşılıyor | Zorunlu mu | Amaç |
|---|---|---|---|---|
| Kişisel bilgiler › Kullanıcı kimlikleri (Play Games oyuncu kimliği, oyuncu adı/avatar) | Evet | Hayır | İsteğe bağlı (giriş zorunlu değil) | Uygulama işlevselliği, Hesap yönetimi |
| Uygulama etkinliği › Diğer işlemler (başarımlar, skorlar) | Evet | Hayır | İsteğe bağlı | Uygulama işlevselliği |
| Uygulama bilgileri ve performansı › Teşhis | Evet | Hayır | Zorunlu | Analiz |
| Uygulama etkinliği › Uygulama etkileşimleri (SDK analizi) | Evet | Hayır | Zorunlu | Analiz |

"Paylaşılıyor: Hayır" çünkü veri Google'a hizmet sağlayıcı olarak gidiyor; Play'in tanımında bu paylaşım sayılmaz.

**AdMob (v2.4)** için yukarıdaki tabloya eklenecek satırlar ([Google'ın AdMob Veri güvenliği rehberi](https://developers.google.com/admob/android/privacy/play-data-disclosure)):

| Veri türü | Toplanıyor | Paylaşılıyor | Amaç |
|---|---|---|---|
| Cihaz veya diğer kimlikler (Reklam kimliği) | Evet | Evet | Reklam veya pazarlama, Analiz, Sahtekarlık önleme |
| Uygulama etkinliği › Uygulama etkileşimleri | Evet | Evet | Reklam, Analiz |
| Uygulama bilgileri ve performansı › Kilitlenme ve teşhis | Evet | Evet | Analiz |
| Konum › Yaklaşık konum (IP'den) | Evet | Evet | Reklam, Sahtekarlık önleme |

Aktarımda şifreli: Evet. Reklam verisi zorunlu (reklam izlemek isteğe bağlı ama SDK açılışta çalışıyor).
"Reklamlar: Evet" ve "Reklam kimliği: Evet" beyanları v2.4 AAB'si ile **aynı anda** gönderilmeli; manifest'teki
`com.google.android.gms.permission.AD_ID` izni bu sürümde eklendi. AdMob kurulumu: [admob.md](admob.md).

**Bildirimler (hatırlatmalar):** Uygulama `POST_NOTIFICATIONS` izni ister (Android 13+). Hatırlatmalar cihazda
zamanlanan yerel bildirimlerdir; sunucu, push servisi veya Firebase yok, hiçbir veri gönderilmez. Veri güvenliği
formuna **eklenecek satır yok**, Play Console'da ayrıca izin beyanı da gerekmez.

---

## Kapalı test ve 14 gün kuralı

13 Kasım 2023'ten sonra açılan **kişisel** geliştirici hesaplarında üretime çıkmak için: bir kapalı testte
**en az 12 test kullanıcısı**, **kesintisiz 14 gün** boyunca katılmış (opt-in) kalmalı. Sayaç 12. kişi katıldığı
gün başlar; biri ayrılırsa ve 12'nin altına düşülürse sayaç durur. 14 gün dolunca Kontrol paneli › "Üretime
erişim başvurusu" açılır.

Adım adım:

1. **Hesap doğrulama**: Play Console'da kimlik doğrulaması ve Play Console mobil uygulamasıyla Android cihaz
   doğrulaması bitmiş olmalı (yoksa uygulama oluşturma kilitli kalır).
2. **Uygulama oluştur**: Tüm uygulamalar › Uygulama oluştur. Ad `Concrete Empire`, varsayılan dil Türkçe,
   Oyun, Ücretsiz. Beyanları onayla.
3. **Paket adını sabitleyen ilk yükleme**: Test ve yayınla › Test › **Kapalı test** › Alfa (varsayılan kanal) ›
   Sürüm oluştur. "Play Uygulama İmzalama" sorulursa **Google tarafından oluşturulan anahtar (önerilen)**.
   CI'daki `aab` artifact'ini indir, zipten `ConcreteEmpire-x.y.aab`'yi çıkar ve yükle. Sürüm notu: "İlk kapalı test sürümü".
4. **Test kullanıcıları**: Aynı kanalda Test kullanıcıları › E-posta listesi oluştur, 12'den fazla Gmail adresi
   ekle (15-20 koy; biri bırakırsa sayaç durmasın). Ya da bir Google Grubu kullan. Geri bildirim adresi gir.
5. **Ülkeler**: Kanalın Ülkeler/bölgeler sekmesinde Türkiye (ve istersen diğerleri).
6. **Kontrol panelindeki görevler**: Uygulama içeriği (yukarıdaki tablo), Ana mağaza kaydı (metin + görseller),
   Uygulama kategorisi ve iletişim bilgileri (geliştirici e-postası zorunlu).
7. **İncelemeye gönder**: Yayınlama genel bakışı › Değişiklikleri incelemeye gönder. İlk inceleme birkaç saatten
   birkaç güne sürebilir.
8. **Katılım linki**: Onaydan sonra kanalın Test kullanıcıları sekmesindeki **"Web'de katıl"** linkini testçilere
   gönder. Her biri linkte "Test kullanıcısı ol"a basmalı ve uygulamayı Play'den **kurmalı**. 14 gün boyunca
   kaldırmasınlar.
9. **14 gün sonra**: Kontrol paneli › Üretime erişim başvurusu. Formda test sürecini (kaç kişi, ne geri bildirim
   geldi, ne düzeltildi) anlat. Onay gelince üretim kanalına sürüm çıkar.

Test sırasında yeni sürüm: `VERSION_CODE`'u artır, PR'ı birleştir, CI'nın `aab`'ini aynı kapalı kanala yükle.
Testçiler güncellemeyi Play'den alır, 14 gün sayacı sıfırlanmaz.
