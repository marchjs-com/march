`viewport()` ortam yöneticisini döndürür: "ekran ne kadar büyük, kullanıcı neyi tercih ediyor ve tarayıcı hangi durumda"
sorularını reaktif değerler olarak yanıtlayan tek yer. `matchMedia` çağırıp `resize` dinleyicisi eklemek yerine bir
bağlama içinde `vp.mobile()` ya da `vp.dark()` okursun, arayüz onu izler. March kendisi de `matchMedia`'yı yalnız burada
çağırır; yani tüm uygulama aynı dinleyicileri paylaşır.

## Ne zaman kullanılır

- Genişliğe (kırılım noktaları) ya da bir öğenin kendi genişliğine (kapsayıcılar) bağlı yerleşim.
- Kullanıcı tercihlerine tepki: koyu mod, azaltılmış hareket, azaltılmış veri, yüksek karşıtlık.
- Girdi ve bağlantı durumu: dokunmatik / fare, hover, çevrimiçi / çevrimdışı, sekme görünür / gizli, yönlendirme, güvenli alanlar.
- `when:` prop'uyla bir öğeyi bildirimsel olarak göstermek ya da gizlemek.
- Tarayıcı sekmeleri arasında hangi sekmenin etkin olduğu için `appWindow()`, uygulamanın seçili teması için tema API'sini
  kullan (onu `dark` kaynağı olarak ver).

## Nasıl çalışır

Her okuma tembeldir: bir sinyal ilk okunduğunda oluşturulur ve o zaman dinlemeye başlar; `online`'ı hiç sormayan bir
uygulama `online` dinleyicisi eklemez. Bir yöntemi bağlama, `effect` ya da computed içinde okumak onu reaktif yapar; dışarıda
güncel değeri alırsın. Değerler yalnız gerçekten değiştiklerinde haber verir ve her değişiklik bir `viewport:change` olayı
(`{ name, value }`) olarak bildirilir.

Kırılım noktaları px cinsinden en küçük genişliklerdir, varsayılanlar `xs 0`, `sm 640`, `md 768`, `lg 1024`, `xl 1280`,
`xxl 1536`. `up("md")` "en az md genişliğinde", `down("md")` md'den dar, `breakpoint()` eşleşen en büyüğün adıdır.
`mobile()` `config.mobile`'ın (varsayılan `md`) altı, `desktop()` `config.desktop` (varsayılan `lg`) ve üstü, `tablet()`
ikisinin arasıdır. Bilinmeyen kırılım adı, geçerli adları sayan bir hata fırlatır.

## Dönüş değeri

`Viewport` nesnesi:

- Boyut: `width()`, `height()`, `breakpoint()`, `up(bp)`, `down(bp)`, `mobile()`, `tablet()`, `desktop()`.
- Tercihler: `dark()`, `reducedMotion()`, `reducedData()` (prefers-reduced-data ya da Save-Data ipucu), `highContrast()`.
- Girdi: `touch()` (birincil işaretçi kaba/parmak), `pointer()` (`"coarse" | "fine" | "none"`), `hover()`.
- Durum: `online()`, `visible()` (sekme görünür), `orientation()` (`"portrait" | "landscape"`),
  `safeArea()` (`env(safe-area-inset-*)` değerleri, px, `{ top, right, bottom, left }`).
- `media(sorgu)`: herhangi bir medya sorgusu boolean olarak, sorgu metni başına önbelleğe alınır.
- `container(el, breakpoints?)`: bir öğenin genişliğini `ResizeObserver` ile izler ve `{ width, name, up(bp) }` döndürür;
  geçerli adı öğeye `data-m-bp` olarak da yazar. Varsayılan kapsayıcı kırılımları `xs 0`, `sm 360`, `md 560`, `lg 800`.
  Bileşen içinde bileşenle birlikte durur.
- `flag(ad)`: `when:`'in kullandığı gibi bir bayrak adı için `() => boolean`.
- `dispose()`: tüm dinleyicileri kaldırır.

`dark()`, kaynak ayarlamazsan `prefers-color-scheme`'i izler: `configureViewport({ dark: () => resolvedTheme() === "dark" })`.

## `when:` prop'u

`<aside when:desktop>` öğeyi yalnız bayrak açıkken gösterir; `when:desktop={false}` yalnız kapalıyken gösterir. Bayraklar:
`mobile`, `tablet`, `desktop`, `dark`, `light`, `reducedMotion`, `reducedData`, `highContrast`, `touch`, `mouse`, `hover`,
`online`, `offline`, `visible`, `portrait`, `landscape` ya da herhangi bir kırılım adı ("en az bu genişlikte" anlamında).
Yazım hatası öğe oluşturulurken hata fırlatır. Öğe kaldırılmaz, `hidden` özniteliğiyle gizlenir; bir bileşenin hiç
oluşturulmaması gerekiyorsa `<Show>` kullan.

## Örnek

```tsx
import { viewport } from "march/managers";

function Dashboard() {
  const vp = viewport();
  let cardsEl!: HTMLElement;

  // The container's own width decides the grid, wherever the panel is placed
  const size = vp.container(cardsEl);

  return (
    <div>
      <aside when:desktop>Filters</aside>
      <p when:offline>You are offline: showing saved data.</p>
      <video when:reducedData={false} src="/intro.mp4" />
      <section ref={cardsEl} style={{ "padding-bottom": () => `${vp.safeArea().bottom}px` }}>
        {() => (vp.mobile() ? "One column" : `Grid for ${size.name()}`)}
      </section>
    </div>
  );
}
```

## Sık yapılan hatalar

- `vp.mobile()` değerini bir kez düz değişkene okumak: bu bir anlık görüntüdür. JSX `{() => ...}` ya da bir etki içinde oku.
- Öğenin hiç var olmaması gerekirken `when:` kullanmak: yalnız `hidden`'ı açıp kapatır.
- Öğe henüz yokken `container(el)` çağırmak ya da eksik bir öğe vermek.
- `reducedMotion()`'ın yazabileceğin bir ayar olduğunu sanmak: sistem tercihini yansıtır.
