// Bulut ayarları: yalnız herkese açık değerler (gizli anahtar YOK).
// Firebase'in web "apiKey" değeri gizli değildir; projeyi tanıtır. Güvenlik Firebase'in
// izinli alan adları (aerdik.github.io) ve e-posta onayı ile sağlanır.
// Google "OAuth istemci kimliği" (clientId) de herkese açıktır.
// Değerler boşsa uygulama bugünkü gibi hesapsız çalışır; Ayarlar › Hesap kurulum adımlarını gösterir.
export const CLOUD = {
  firebase: { apiKey: 'AIzaSyCPFWrUjNhdJsvbv_xKkbM0k7HtRUBGoSQ', authDomain: 'layerline-163d6.firebaseapp.com', projectId: 'layerline-163d6' },
  google: { clientId: '387461783966-k2lea2a0jtnto25t1gb10o21mj2jft0p.apps.googleusercontent.com' },
};
