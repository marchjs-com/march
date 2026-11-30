`createVault`, tarayıcıda gizliler (API anahtarları, token'lar, özel notlar) için şifreli bir depo sağlar. Kullanıcı tek
bir parola seçer; kasaya koyduğunuz her şey o paroladan türetilen anahtarlarla şifrelenir ve IndexedDB'ye yazılır.
Diskte yalnızca şifreli veri bulunur; kayıtların adları bile gizlidir. Anahtarlar yalnızca bellekte yaşar; tarayıcı
kapanınca, kasa kilitlenince ya da kullanıcı bir süre (varsayılan 15 dakika) etkin olmayınca silinir. Yalnızca
tarayıcının WebCrypto'sunu kullanır, bu yüzden `https` ya da `localhost` gerekir.

## Ne zaman kullanılır

- Kullanıcının kendi anahtarını getirdiği (yapay zekâ sağlayıcı anahtarı, Git token'ı) ve düz `localStorage`'da
  tutmak istemediğiniz uygulamalar: **createVault**.
- Gizli olmayan ayarlar (tema, dil): `localStorage` ya da `march/db`.
- Sunucuya gitmesi gereken gizliler: bu, sunucu tarafı gizli yönetiminin yerini tutmaz; kasa, kullanıcının
  tarayıcısındaki duran veriyi korur.

## Nasıl çalışır

Kasanın bir **durumu** vardır; `vault.state()` bir sinyal erişicisidir: `"loading"` (disk okunuyor), `"new"` (kasa yok:
`create` çağırın), `"locked"` (var: `unlock` çağırın), `"unlocked"` (okuma ve yazma). Arayüzünüzü bundan yönetin.

- `create(passphrase, { hint })` kasayı oluşturur ve açar. `VaultError` kodları: `"exists"`, `"short"` (`minLength`'ten
  kısa), `"hint"` (ipucu parolayı ele veriyor).
- `unlock(passphrase)` `true` döner; yanlış parolada `false`. Parola, anahtarlar zaten bellekteyken (kasa açıkken) de
  denetlenir; yanlış parola o zaman da `false` döner. Üç yanlıştan sonra her deneme daha uzun beklemelidir
  (1 sn, 2 sn, 4 sn … en çok 5 dakika, bkz. `unlockDelay`); beklerken `VaultError` `"wait"` fırlatır. Sayaç diskte
  tutulur, sayfayı yenilemek sıfırlamaz. `vault.waitMs()` form için canlı geri sayımdır.
- `set(name, value)`, `get(name)`, `has(name)`, `remove(name)`, `names(prefix?)` JSON'a çevrilebilen değerleri bir adla
  saklar. Kilitliyken `VaultError` `"locked"` fırlatırlar. Her kullanım otomatik kilidi öteler.
- `value(name)` her zaman güncel bir erişici döndürür: kilitliyken ya da kayıt yokken `undefined`; yazma, kilitleme,
  açma ya da başka sekmedeki değişiklikte yeniden okur. Bileşenlerde bunu kullanın.
- `lock()` anahtarları burada ve diğer sekmelerde unutur. `touch()` etkinlik sayılır. `changePassphrase(current,
  next)` anahtarları yeniden sarar (veri yeniden şifrelenmez). `reset()` her şeyi siler: unutulan parolanın başka
  dönüş yolu yoktur.
- `info()` kasa açılmadan gösterilebilecek bilgidir: ipucu ve `rememberLength` açıksa parolanın uzunluğu (form, o
  kadar karakter yazılınca düğmesiz gönderebilir; diski ele geçiren biri yalnızca uzunluğu öğrenir).

Aynı `name` ile yapılan çağrılar **aynı** kasa nesnesini döndürür; sonraki çağrıların seçenekleri yok sayılır.

## Seçenekler

- `name` — varsayılan `"march"`; her ad için ayrı veritabanı.
- `autoLock` — kilitlenmeden önceki hareketsizlik (ms), varsayılan `900000` (15 dk); `0` hiç. Sayfada tıklama ve tuş
  basışı kullanım sayılır.
- `iterations` — **yeni** kasa için PBKDF2 turu, varsayılan 600 000 (var olan kasa kendi değerini korur).
- `minLength` — en kısa parola, varsayılan 10; `passLength`'in saydığı gibi karakterle sayılır (NFC kod noktaları: emoji
  ya da aksanlı harf 1'dir).
- `shareTabs` — varsayılan `true`: yeni sekme, aynı tarayıcıdaki açık sekmeden anahtarları alır; kullanıcı parolayı
  bir kez yazar. Her sekme kendisi sorsun diye `false`.
- `memory` — veriyi yalnızca bellekte tut (test). `rememberLength` — varsayılan `true`.

## Örnek

```tsx
import { createVault, VaultError } from "march/vault";
import { Button, Input } from "march/ui";

const vault = createVault();
const apiKey = vault.value<{ key: string }>("ai:anthropic"); // live; undefined while locked

export function KeyScreen() {
  let $pass = "";
  let $error = "";
  const submit = async () => {
    try {
      if (vault.state() === "new") await vault.create($pass);
      else if (!(await vault.unlock($pass))) $error = "Wrong passphrase";
    } catch (e) {
      $error = e instanceof VaultError ? e.message : "Something went wrong";
    }
  };
  return (
    <div>
      <Input type="password" value={$pass} on:input={(e: Event) => ($pass = (e.target as HTMLInputElement).value)} />
      <Button variant="primary" on:click={submit}>{vault.state() === "new" ? "Create vault" : "Unlock"}</Button>
      <p>{$error}</p>
      <p>{apiKey() ? "Key stored" : "No key yet"}</p>
    </div>
  );
}
```

## Sık yapılan hatalar

- `state()`'e bakmadan `get()` çağırmak: `"locked"` fırlatır. Görünümlerde `value()` kullanın.
- Yanlış `unlock`'un hata fırlatacağını sanmak: `false` döner; yalnızca yavaşlatma fırlatır.
- İpucuna parolayı ya da ona yakın bir şeyi yazmak (reddedilir).
- `reset()`'in geri alınamadığını unutmak.
