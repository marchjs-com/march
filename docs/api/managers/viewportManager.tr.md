`viewportManager`, viewport yöneticisinin kendisinin tutamacıdır: `viewport()`, `configureViewport()` ve
`disposeViewport()`'un arkasındaki tembel oluşturulan tekil nesne. Ekran ölçümlerini değil, yaşam döngüsünü ve seçenekleri
taşır.

## Ne zaman kullanılır

- Kırılım noktalarını ya da mobil/masaüstü ayrımını değiştirmek: `viewportManager.configure({ breakpoints: { sm: 600, lg: 1100 } })`.
- Uygulamanın temasını `dark()`'a bağlamak.
- `alive()` denetlemek ya da `config()` okumak.
- Ortamı okumak için `viewport()` kullan.

## Nasıl çalışır

Yönetici bir ayar (varsayılanlar: kırılımlar `xs 0 / sm 640 / md 768 / lg 1024 / xl 1280 / xxl 1536`, kapsayıcılar
`xs 0 / sm 360 / md 560 / lg 800`, `mobile: "md"`, `desktop: "lg"`, `dark: null`) ve en fazla bir canlı `Viewport`
tutar. `configure(kısmi)` seçenekleri birleştirir (verdiğin `breakpoints` nesnesi varsayılan kümenin tamamının yerine
geçer) ve canlı örneği kapatıp dinleyicilerini kaldırır. `get()` bir sürüm sinyalini izlediğinden `viewport()` üzerinden
okuyan bağlamalar yeni örneğe yeniden abone olur ve kendiliğinden güncellenir; `when:` bağlamaları da öyle. Başlatma ve
kapatma `viewport:start` ve `viewport:dispose` olarak bildirilir.

## Dönüş değeri

`{ name: "viewport", get(), alive(), configure(kısmi), config(), dispose() }`.

## Örnek

```ts
import { viewportManager, viewport } from "march/managers";
import { resolvedTheme } from "march/ui"; // the app theme

// Do it at startup. The mobile/desktop names must exist in `breakpoints`.
viewportManager.configure({
  breakpoints: { sm: 0, md: 700, lg: 1100 },
  mobile: "md",
  desktop: "lg",
  dark: () => resolvedTheme() === "dark", // follow the app's theme instead of the system's
});

console.log(viewportManager.alive());       // false until viewport() is called
console.log(viewport().breakpoint());       // "sm", "md" or "lg"
```

## Sık yapılan hatalar

- Kısmi bir `breakpoints` verip `mobile: "md"`'yi korumak: `md` kümende yoksa `mobile()` "unknown breakpoint" hatası
  fırlatır. `mobile` ve `desktop`'u tanımladığın adlara yönlendir.
- Geç yapılandırmak: tüm dinleyiciler bırakılıp yeniden kurulur; ucuzdur ama kırılımlar değişiyorsa göz kırpması olarak
  görünebilir.
