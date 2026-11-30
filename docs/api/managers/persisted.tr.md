`persisted(key, initial, opts?)`, değeri sayfa yenilense de kalan bir sinyal üretir. Oluşturulurken kayıtlı değeri okur, her
`set`'te tarayıcı depolamasına yazar ve (`localStorage` için) diğer sekmelerdeki değişiklikleri izler. Kullanıcının kalmasını
beklediği küçük ayarlar için kullan: tema, kenar çubuğu genişliği, "sıkı görünüm" anahtarı.

## Ne zaman kullanılır

- Sekmeden uzun yaşaması gereken tercih ya da küçük arayüz durumu: `persisted("theme", "light")`.
- Sekme kapanınca sıfırlanacak sekmeye özel durum: `{ area: "session" }`.
- Büyük veri, kayıtlar, dosyalar ya da eşzamansız depolama gerektiren her şey: `storage().area("idb")`.
- Kalıcılığı olmayan düz durum: her zamanki gibi `let $x = ...`.

## Parametreler

- `key`: değerin saklandığı ad. Yöneticinin `prefix` değeri (varsayılan `"m."`) önüne eklenir.
- `initial`: hiçbir şey saklı değilse (ya da saklı değerin süresi dolmuşsa) kullanılır. İlk `set`'e kadar yazılmaz.
- `opts.area`: `"local"` (varsayılan) ya da `"session"`.
- `opts.ttl`: saklı değerin bu kadar ms ya da `"30s"`, `"5m"`, `"1d"` sonra geçersiz olması. Süre her yazmada yeniden başlar.

## Dönüş değeri

Sıradan bir March `Signal<T>`: okumak için çağır, yazmak için `.set(v)` ya da `.update(fn)`. İki yazma yolu da depolamaya
kaydeder. Değerler JSON'dan geçer; düz veri (metin, sayı, boolean, dizi, düz nesne) kullan. Yöneticinin `version` ve
`migrations` ayarları da geçerlidir.

## Nasıl çalışır

Yalnızca `"local"` tarayıcının `storage` olayını dinler: başka bir sekme anahtarı değiştirir ya da silerse bu sinyal de
güncellenir (silinen anahtar sinyali `initial`'a döndürür). `"session"` sekmeye özeldir, izlenecek bir şey yoktur.
Depolama engelliyse ya da doluysa değer bellekte kalır ve depolama yöneticisi bir `error` olayı bildirir; hiçbir şey
fırlatılmaz.

## Örnek

```tsx
import { persisted } from "march/managers";

// Created once at module level, shared by every component that imports it.
export const theme = persisted<"light" | "dark">("theme", "light");

export function ThemeToggle() {
  return (
    <button on:click={() => theme.set(theme() === "light" ? "dark" : "light")}>
      Theme: {theme()}
    </button>
  );
}
```

## Sık yapılan hatalar

- Aynı `persisted` anahtarını farklı yerlerde iki kez oluşturmak: her çağrı kendi sinyalini üretir, birbirlerini yalnızca
  depolama olaylarıyla (ve yalnız `"local"` için) görürler. Bir kez oluştur ve dışa aktar.
- Nesneyi yerinde değiştirmek (`prefs().dense = true`): yazmanın olması için yeni nesne ver.
- Gizli bilgi saklamak: `localStorage` sayfadaki her betik tarafından okunabilir.
