// Hesap, Google ile giriş ve Drive kurulumu: yalnız uygulama sahibinin bir kez yapacağı adımlar (sade Türkçe).
export const SETUP_STEPS = [
  ['Firebase projesi aç', 'console.firebase.google.com adresine Google hesabınla gir. “Proje oluştur”a dokun, adını Layerline yap. Google Analytics sorusuna “Şimdilik hayır” de.'],
  ['E-posta ile girişi aç', 'Sol menüde Derleme › Authentication › “Başlayın”. Oturum açma yöntemi sekmesinde “E-posta/Şifre”yi seç, ilk anahtarı aç, Kaydet.'],
  ['Alan adını izinli yap', 'Authentication › Ayarlar › Yetkili alan adları › “Alan adı ekle”: aerdik.github.io yaz, Ekle.'],
  ['Web yapılandırmasını kopyala', 'Proje ayarları (dişli) › Genel › “Uygulamalarınız” altında </> (Web) simgesi. Takma ad Layerline, Hosting kutusu boş kalsın, Kaydet. Çıkan firebaseConfig metnini (apiKey, authDomain, projectId olan kısım) kopyala.'],
  ['Drive bağlantısını aç', 'console.cloud.google.com adresinde üstten aynı Layerline projesini seç. “API’ler ve Hizmetler › Kitaplık”ta Google Drive API’yi bul, Etkinleştir.'],
  ['İzin ekranını doldur', 'API’ler ve Hizmetler › OAuth izin ekranı (Google Auth Platform). Uygulama adı Layerline, destek e-postası seninki, kitle “Harici”. Veri erişimi bölümüne …/auth/drive.file iznini ekle (Google ile giriş için gereken e-posta ve profil izinleri zaten hazır gelir). Herkes kullanabilsin diye sonunda “Uygulamayı yayınla”ya dokun.'],
  ['İstemci kimliği oluştur', 'İstemciler (Kimlik bilgileri) › “İstemci oluştur” › Web uygulaması. Yetkili JavaScript kaynakları: https://aerdik.github.io  Yetkili yönlendirme URI’leri: https://aerdik.github.io/LayerLine/  Oluştur, çıkan “…apps.googleusercontent.com” ile biten kimliği kopyala.'],
  ['Google ile girişi aç', 'Firebase’e dön: Authentication › Oturum açma yöntemi › “Yeni sağlayıcı ekle” › Google. Anahtarı aç, proje destek e-postası olarak kendi adresini seç. Aynı sayfadaki “Web SDK yapılandırması” bölümünde “Harici projelerdeki istemci kimliklerini izin listesine ekle” kısmına adım 7’deki kimliği ekle (zaten aynı projedeyse de zararı yok), Kaydet. Böylece herkes hangi cihazda olursa olsun Google hesabıyla tek dokunuşla girer.'],
  ['Değerleri gönder', 'Kopyaladığın firebaseConfig metnini ve istemci kimliğini bana yaz. İkisi de herkese açık değerlerdir, şifre değildir. İstersen hemen denemek için buraya, “Kurulum değerlerini yapıştır”a da yapıştırabilirsin.'],
];
