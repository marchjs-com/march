`configureViewport`, tüm uygulama için kırılma noktalarını ve "mobile", "tablet", "desktop" ile "dark" kavramlarının
anlamını ayarlar. Viewport yöneticisi (`viewport()`), March'ın tarayıcıya ortamını sorduğu tek yerdir: ekran genişliği
ve düştüğü kırılma noktası, kapsayıcı boyutu, karanlık mod, azaltılmış hareket ve veri, işaretçi türü, çevrimiçi durumu,
sekme görünürlüğü, yönelim ve güvenli alanlar. Her cevap bir sinyaldir; yani değişince şablon ve etkiler güncellenir.

## Ne zaman kullanılır

- Tasarımınız varsayılanlardan farklı genişlikler kullanıyorsa (900 px'te kırılma ya da `compact` gibi adlar).
- Mobil başka bir genişlikte bitsin ya da "desktop" başka yerde başlasın istiyorsanız.
- Uygulamanızın kendi tema anahtarı varsa ve `dark()` sistem ayarı yerine onu izlemeliyse: `dark` verin.
- Varsayılanlar uygunsa hiç çağırmayın; doğrudan `vp.up("lg")`, `vp.mobile()` ya da `when:` nitelikleri kullanılır.

## Nasıl çalışır

`configureViewport(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır; sonraki `viewport()` çağrısı yenisini
kurar. Yöneticiyi okuyan bağlar yeni örneği izler; bu yüzden çalışırken yeniden yapılandırmak ekrandakini günceller. Her
sinyal ilk okumada dinlemeye başlar. `when:` nitelikleri (`<aside when:desktop>`) bayrak kapalıyken öğeyi gizler;
`when:md={false}` onu yalnız o kırılma noktasının altında gösterir. Kapsayıcı kırılma noktaları
(`viewport().container(el)`) kendi değerinizi vermezseniz `config.containers` kullanır.

## Parametreler

- `config.breakpoints` — ad → en küçük genişlik (px) `Record<string, number>`. Varsayılan `xs 0, sm 640, md 768, lg
  1024, xl 1280, xxl 1536`. Verdiğiniz nesne varsayılan kümenin tamamının yerine geçer.
- `config.containers` — kapsayıcı sorguları için aynı biçim. Varsayılan `xs 0, sm 360, md 560, lg 800`.
- `config.mobile` — altında viewport'un "mobile" olduğu kırılma noktası adı. Varsayılan `"md"`.
- `config.desktop` — "desktop" olmaya başladığı kırılma noktası; ikisi arası "tablet". Varsayılan `"lg"`.
- `config.dark` — `dark()` değerini belirleyen `() => boolean`; `null` (varsayılan) `prefers-color-scheme` kullanır.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
import { configureViewport, viewport } from "march/managers";
import { resolvedTheme } from "march/ui";

configureViewport({
  breakpoints: { phone: 0, tablet: 700, desktop: 1100 },
  mobile: "tablet",
  desktop: "desktop",
  dark: () => resolvedTheme() === "dark", // follow the app's theme, not only the OS
});

const vp = viewport();
<nav when:mobile>…</nav>;
<aside when:desktop>{() => (vp.up("desktop") ? "wide" : "narrow")}</aside>;
```

## Sık yapılan hatalar

- Kısmi bir `breakpoints` nesnesi verip dışarıda bıraktığınız adı kullanmak: nesne varsayılan kümenin yerine geçer.
- `mobile` ya da `desktop` için var olmayan bir kırılma noktası adı vermek.
