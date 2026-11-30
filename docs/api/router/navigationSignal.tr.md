`navigationSignal()` süren gezinmenin `AbortSignal`'ını döndürür. Başka bir gezinme başladığı anda iptal edilir; böylece
eski sayfaya ait iş (tembel bir sayfanın başlattığı istek) kimse için bitmek yerine durabilir.

## Ne zaman kullanılır

Bir sayfa ya da koruyucu yüklenirken istek başlatıyorsa ve kullanıcı bitmeden başka yere tıklayabiliyorsa: sinyali
`fetch`'e ver. Bileşenin tüm ömrüne bağlı işler için (yalnızca gezinmeye değil) bileşenin kendi temizliğini
(`onCleanup`) kullan.

## Nasıl çalışır

Yönlendirici her gezinme başladığında yeni bir `AbortController` oluşturur ve öncekini önce iptal eder.
`navigationSignal()` o denetleyicinin sinyalini döndürür; ilk gezinmeden önce `undefined`'dır. Reaktif bir değer değil,
düz bir fonksiyondur: isteği başlattığın anda çağır ve sonucu tut. Sinyali iptal edilen istek `AbortError` ile reddedilir;
yakalayıp yok say.

## Örnek

```tsx
import { navigationSignal } from "march/router";

// pages/users.tsx: a guard or loader that fetches while the page loads
export async function guard() {
  try {
    const res = await fetch("/api/permissions", { signal: navigationSignal() });
    return res.ok;
  } catch (e) {
    // the person clicked elsewhere: the navigation was replaced, nothing to do
    if ((e as Error).name === "AbortError") return;
    throw e;
  }
}
```

## Sık yapılan hatalar

- Modül düzeyinde bir kez çağırmak: o anda çalışan gezinmenin sinyalidir; işin içinde oku.
- `AbortError`'ı ele almamak: iptal edilen `fetch` reddedilir, yakalanmayan ret konsola düşer.
