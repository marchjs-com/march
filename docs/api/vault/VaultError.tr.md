`VaultError`, `march/vault` bir çağrıyı, üzerine aksiyon alabileceğiniz bir nedenle yapamadığında fırlattığı hatadır:
kasa kilitli, parola çok kısa, denemeler yavaşlatılıyor. `Error`'dan türer ve makine tarafından okunabilir bir `code`
taşır; böylece arayüzünüz mesaj ayrıştırmak yerine tepki verir (kilit açma formunu gösterir, geri sayım gösterir).

## Ne zaman kullanılır

Kasa çağrılarının etrafında yakalayın ve `code`'a göre dallanın. Diğer hatalar (bozuk tarayıcı, WebCrypto yok) düz
`Error`'dur.

## Alanlar

- `code` — şunlardan biri:
  - `"locked"` — kasa kilitliyken `get`, `set`, `has`, `remove` ya da `names`. Önce kilidi açın.
  - `"exists"` — var olan kasada `create`. Kilidini açın ya da `reset()` yapın.
  - `"missing"` — kasa henüz oluşturulmamışken `unlock` ya da `changePassphrase`. `create` çağırın.
  - `"short"` — `create` ya da `changePassphrase`'ta parola `minLength`'ten (varsayılan 10) kısa.
  - `"wait"` — yanlış denemelerden sonraki yavaşlatma sırasında `unlock`. `retryIn` ne kadar bekleneceğini söyler.
  - `"wrong"` — `changePassphrase`'a yanlış mevcut parola verildi. (`unlock` hata fırlatmaz, `false` döner.)
  - `"hint"` — ipucu parolayı ele vereceği için reddedildi.
- `retryIn` — `"wait"` ile, sonraki denemeye izin verilene kadar milisaniye; diğer kodlarda `0`.
- `message` — günlükler için İngilizce bir cümle, kullanıcıya göstermek için değil. `name` `"VaultError"`'dır.

## Örnek

```ts
import { createVault, VaultError } from "march/vault";

const vault = createVault();

export async function tryUnlock(passphrase: string): Promise<string> {
  try {
    return (await vault.unlock(passphrase)) ? "ok" : "Wrong passphrase";
  } catch (e) {
    if (e instanceof VaultError && e.code === "wait") return `Try again in ${Math.ceil(e.retryIn / 1000)} s`;
    if (e instanceof VaultError && e.code === "missing") return "Create a vault first";
    throw e; // not ours
  }
}
```

## Sık yapılan hatalar

- `e.message` metnine bakmak; `e.code` kullanın.
- Kütüphanenin iki kopyası arasında `instanceof` kullanmak; orada `e.name === "VaultError"` denetimi de işe yarar.
- `unlock`'ta yanlış parolanın `VaultError` olacağını beklemek: `false` döner.
