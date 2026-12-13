// Hesap, Google ile giriş ve Drive kurulumu: yalnız uygulama sahibinin bir kez yapacağı adımlar (sade Türkçe).
export const SETUP_STEPS = [
  ['Firebase projesi aç', 'console.firebase.google.com adresine Google hesabınla gir. “Proje oluştur”a dokun, adını Layerline yap. Google Analytics sorusuna “Şimdilik hayır” de.'],
  ['E-posta ile girişi aç', 'Sol menüde Derleme › Authentication › “Başlayın”. Oturum açma yöntemi sekmesinde “E-posta/Şifre”yi seç, ilk anahtarı aç, Kaydet.'],
  ['Alan adını izinli yap', 'Authentication › Ayarlar › Yetkili alan adları › “Alan adı ekle”: aerdik.github.io yaz, Ekle.'],
  ['Web yapılandırmasını kopyala', 'Proje ayarları (dişli) › Genel › “Uygulamalarınız” altında </> (Web) simgesi. Takma ad Layerline, Hosting kutusu boş kalsın, Kaydet. Çıkan firebaseConfig metnini (apiKey, authDomain, projectId olan kısım) kopyala.'],
  ['Drive bağlantısını aç', 'console.cloud.google.com adresinde üstten aynı Layerline projesini seç. “API’ler ve Hizmetler › Kitaplık”ta Google Drive API’yi bul, Etkinleştir.'],
  ['İzin ekranını doldur', 'API’ler ve Hizmetler › OAuth izin ekranı (Google Auth Platform). Uygulama adı Layerline, destek e-postası seninki, kitle “Harici”. Veri erişimi bölümüne …/auth/drive.file iznini ekle (Google ile giriş için gereken e-posta ve profil izinleri zaten hazır gelir). En sonda Kitle sayfasında “Uygulamayı yayınla”ya dokun ve onayla. Bunu yapmazsan uygulama “test” aşamasında kalır, Google girişi ve Drive “erişim engellendi” der. drive.file hassas olmayan bir izin olduğu için Google’ın incelemesi gerekmez.'],
  ['İstemci kimliği oluştur', 'İstemciler (Kimlik bilgileri) › “İstemci oluştur” › Web uygulaması. Yetkili JavaScript kaynakları: https://aerdik.github.io  Yetkili yönlendirme URI’leri: https://aerdik.github.io/LayerLine/  Oluştur, çıkan “…apps.googleusercontent.com” ile biten kimliği kopyala.'],
  ['Google ile girişi aç', 'Firebase’e dön: Authentication › Oturum açma yöntemi › “Yeni sağlayıcı ekle” › Google. Anahtarı aç, proje destek e-postası olarak kendi adresini seç. Aynı sayfadaki “Web SDK yapılandırması” bölümünde “Harici projelerdeki istemci kimliklerini izin listesine ekle” kısmına adım 7’deki kimliği ekle (zaten aynı projedeyse de zararı yok), Kaydet. Böylece herkes hangi cihazda olursa olsun Google hesabıyla tek dokunuşla girer.'],
  ['Ana ekran uygulamasında Google girişi ve otomatik yedek (Firestore)', 'iPhone’da ana ekrana eklenen uygulamada Google girişi ayrı bir pencerede biter; oturumun uygulamaya geçmesi ve çalışmaların hesaba otomatik yedeklenip diğer cihazlara gelmesi için ücretsiz bir Firestore veritabanı gerekir. console.firebase.google.com › Layerline projesi › sol menü Build (Oluştur) › Firestore Database (Firestore veritabanı) › Create database (Veritabanı oluştur). Standard edition (Standart sürüm) seçili kalsın › Next (İleri). Location (Konum): eur3 (Europe) › Next (İleri). Start in production mode (Üretim modunda başlat) › Create (Oluştur). Açılınca üstteki Rules (Kurallar) sekmesine geç, içindekinin tamamını sil, aşağıdaki “Kuralları kopyala” ile aldığın metni yapıştır › Publish (Yayınla). Kurallar yenilenirse (uygulama söyler) yalnız bu son kısım tekrarlanır. Ücretli plan gerekmez.'],
  ['Değerleri gönder', 'Kopyaladığın firebaseConfig metnini ve istemci kimliğini bana yaz. İkisi de herkese açık değerlerdir, şifre değildir. İstersen hemen denemek için buraya, “Kurulum değerlerini yapıştır”a da yapıştırabilirsin.'],
];

export const DRIVE_BLOCKED_HELP = 'Google “test” ya da “erişim engellendi” diyorsa: console.cloud.google.com’da istemci kimliğinin olduğu projeyi seç › Google Auth Platform › Kitle › “Uygulamayı yayınla”. Hemen denemek istersen aynı sayfada “Test kullanıcıları”na kendi Gmail adresini ekle.';

// E-posta spama düşüyorsa (Firebase'in kendi gönderici adresi yüzünden olağan)
export const MAIL_TIPS = [
  'Gelen onay e-postasını gereksiz (spam) klasöründe bulursan “Spam değil” de. Gmail sonrakileri gelen kutusuna koyar.',
  'Firebase › Authentication › Şablonlar › E-posta adresi doğrulama › kalem simgesi: Gönderen adını “Layerline”, Yanıtla adresini kendi Gmail adresin yap, konuyu “Layerline hesabını onayla” gibi açık bir şey yaz, Kaydet. Aynı sayfada şablon dilini Türkçe seç.',
  'En kalıcı çözüm kendi alan adından göndermektir (ör. layerline.com). Alan adın olursa aynı sayfadaki “Alan adını özelleştir” ile bağlanır.',
  'Google ile giriş açıksa onay e-postası hiç gerekmez: Google hesabı zaten onaylıdır.',
];
