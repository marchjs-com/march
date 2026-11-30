`setRestyleTransition(fn, prepare?)`, sayfa çapındaki her yeniden stillemenin (açık / koyu mod, renk teması ya da
`restyleAhead` ile kendi ayarlayıcılarınız) etrafına bir animasyon koymanızı sağlar. Kutudan çıktığı gibi bir yeniden
stilleme tek adımda gerçekleşir; bir geçiş kuruluysa kullanıcının bastığı düğmeden dalga gibi yayılabilir, çapraz
solabilir vb. `march/motion`'daki `installThemeWave()` hazır olanıdır ve bu fonksiyonu sizin yerinize çağırır.

## Ne zaman kullanılır

- Tema dalgasını istiyorsunuz: `march/motion`'dan `installThemeWave()` çağırın; içeride `setRestyleTransition` kullanır.
- Kendi efektinizi istiyorsunuz (View Transition ile çapraz geçiş, perde): burada kurun.
- Efekti geri kaldırmak: `setRestyleTransition`'ın döndürdüğü fonksiyonu çağırın ya da `null` verin.
- Sayfa çapında *olmayan* değişikliklerin etrafında geçiş oynatmak: motion yardımcılarını doğrudan kullanın.

## Nasıl çalışır

March aynı anda tek bir geçiş tutar; bunu hem tema kodunun hem `march/motion`'ın içe aktardığı küçük bir modülde yapar
(biri diğerini içe aktarmaz). `setTheme`, `setColorTheme` ya da başka bir ayarlayıcı sayfayı yeniden stilleyeceği zaman
asıl değişikliği `apply` olarak `fn`'inize verir:

```ts
fn((apply) => { ... apply(); ... })
```

`fn`, `apply`'ı **tam bir kez** çağırmalıdır; şimdi ya da sonra (örneğin `document.startViewTransition(apply)` içinde).
`apply`, yeni `data-theme` / `data-m-theme` özniteliğini, CSS geçişleri tek bir stil geçişi için kapatılmışken yazar; yüzlerce
öğe kendi geçişini başlatmaz. `fn` hata fırlatırsa değişiklik yine de uygulanır; bozuk bir geçiş tema değişimini asla
kaybettirmez. `setAccent` geçişi bilerek atlar (vurgu değişimi hemen olur).

`prepare` isteğe bağlıdır ve daha önce çalışır: bir ayarlayıcının seçimin değişeceğini öğrendiği anda, hiçbir şeyi
değiştirmeden (bkz. `restyleAhead`). Eski görünümün anlık görüntüsünü almak için kullanın; yeni görünüm daha sonra
gelebilir, örneğin renk temasının stil dosyası yüklendikten sonra. `prepare` hataları yutulur.

## Parametreler

- `fn` — `(apply: () => void) => void`, ya da geçişi kaldırmak için `null`.
- `prepare` — `() => void`, isteğe bağlı; `fn` `null` ise yok sayılır.

## Dönüş değeri

Bu geçişi kaldıran bir fonksiyon; bu arada daha yeni bir geçiş kurulduysa hiçbir şey yapmaz.

## Örnek

```ts
import { setRestyleTransition } from "march/ui";

// a cross-fade with the browser's View Transitions, where available
const off = setRestyleTransition((apply) => {
  if (!document.startViewTransition) { apply(); return; }
  document.startViewTransition(apply);
});

// later, for example in tests or when the user prefers reduced motion
if (matchMedia("(prefers-reduced-motion: reduce)").matches) off();
```

## Sık yapılan hatalar

- `apply`'ı hiç çağırmamak (ya da iki kez çağırmak): tema hiç değişmez; March çift çağrıyı korur, hiç çağrılmamasını değil.
- `apply`'dan önce yavaş iş yapmak: sayfa bekler, kullanıcı hiçbir şey olmadığını görür.
- İkinci bir geçiş kurup ikisini birden beklemek: yenisi eskisinin yerini alır.
- Azaltılmış hareketi yok saymak: `prefers-reduced-motion`'a uyun ya da dalgayı kapalı bırakın.
