// Bulut ayarları: yalnız herkese açık değerler (gizli anahtar YOK).
// Firebase'in web "apiKey" değeri gizli değildir; projeyi tanıtır. Güvenlik Firebase'in
// izinli alan adları (aerdik.github.io) ve e-posta onayı ile sağlanır.
// Google "OAuth istemci kimliği" (clientId) de herkese açıktır.
// Değerler boşsa uygulama bugünkü gibi hesapsız çalışır; Ayarlar › Hesap kurulum adımlarını gösterir.
export const CLOUD = {
  firebase: { apiKey: '', authDomain: '', projectId: '' },
  google: { clientId: '' },
};
