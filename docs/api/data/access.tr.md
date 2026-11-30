`access()`, uygulamanın geçerli **erişim durumunu** döndürür: kimin oturum açtığı ve neler yapabileceği. Reaktif bir
fonksiyondur; bu yüzden JSX, `computed` ya da etki içinde okuyan her şey, `setAccess()` yeniden çağrıldığında (oturum açma,
kapatma ya da jeton yenileme sonrası) güncellenir. `can()`, `hasRole()`, `signedIn()`, `<Can>` ve `<Gate>`'in arkasındaki
ham nesnedir; çoğu kod bunların yardımcılarını kullanır.

## Ne zaman kullanılır

- Tüm tabloyu istediğinde: `user` nesnesi (ad ya da avatar göstermek için), `roles`, `perms` ve `methods` listeleri ya da
  sakladığın serbest `meta`.
- Evet/hayır sorusu için yardımcıları kullan: `can("users.edit")`, `hasRole("admin")`, `signedIn()`.
- Ekranın bir parçasını gizlemek: `<Can>`; tüm ekranı korumak: `<Gate>`.
- Unutma: bu yalnızca neyin **gösterileceğine** karar verir. Gerçek kuralları sunucu uygulamalıdır.

## Nasıl çalışır

March durumu tek bir sinyalde tutar. `setAccess(input)` onu bütünüyle değiştirir (donmuş kopya; roller, izinler ve
yöntemler dizi olur), `access()` bu sinyali okur. `setAccess()` hiç çağrılmadan önce ve `setAccess(null)` sonrası durum
boştur: `user: null`, boş `roles`, `perms`, `methods` ve `meta: {}`.

Dönen `AccessState` şunları içerir:

- `user` — verdiğin nesne (`{ id, name, … }`) ya da çıkış yapılmışsa `null`.
- `roles` — rol adları. İlki "birincil" roldür (`role()`).
- `perms` — izin adları; `"*"` her izni verir.
- `methods` — kişinin nasıl oturum açtığı (`"password"`, `"otp"`, `"passkey"`, `"phone"` ya da seçtiğin herhangi bir ad).
- `meta` — taşımak istediğin her şey.

## Dönüş değeri

`AccessState` (salt okunur).

## Örnek

```tsx
import { setAccess, access } from "march/data";

// after your sign-in call succeeds
setAccess({
  user: { id: 7, name: "Ada" },
  roles: ["editor"],
  perms: ["posts.edit"],
  methods: ["password"],
});

export function Greeting() {
  // re-renders the text when setAccess() is called again
  return <p>{access().user ? `Hello ${String(access().user?.name)}` : "Please sign in"}</p>;
}
```

## Sık yapılan hatalar

- Dönen nesneyi değiştirmek: donmuştur; yenisiyle `setAccess` çağır.
- Güvenlik için buna güvenmek: istemci durumunu herkes değiştirebilir; izinleri sunucuda denetle.
- Çıkışta `setAccess(null)` çağırmayı unutmak: eski izinler kalır.
