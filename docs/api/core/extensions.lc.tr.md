`extensions` (küçük harfli), eklenti sisteminin **inceleme ve araç nesnesidir**. Uygulaman için bir şey kaydetmez (bunu
`extend`, `intercept`, `<Extensions>` yapar); araçların, testlerin ve bir devtools panelinin neyin kayıtlı olduğunu ve
belirli bir öğede neyin çalıştığını görmesini sağlar. `<Extensions>` bileşeniyle karıştırma.

## Ne zaman kullanılır

- Bir test temiz başlangıç ister: `afterEach` içinde `extensions.clear()`.
- Bir devtools ya da Özellikler paneli eklentileri listeler ya da bir düğmenin neden öyle göründüğünü gösterir.
- Üretim derlemesi fonksiyon adlarını kısaltıyor ve bir araç gerçek bileşen adlarına ihtiyaç duyuyor: `extensions.name(...)`.

## Üyeler

- `extensions.list()` — tüm kayıtlar (yerleşik `m:` üyeleri hariç): `{ name, target, scope: "global" | "scoped", order,
  does, props }`. `does` içinde `"adds"` (tanımlanan prop'lar), `"props"` (props fonksiyonu), `"on"`, `"render"` ve
  `"setup"` bulunur. Reaktiftir: bir etki ya da bağlama içinde okursan kayıtlar değişince yenilenir. Kapsamlı eklentiler
  bir `<Extensions>` içinde kullanıldıktan sonra görünür.
- `extensions.of(el)` — kökü `el` olan bileşende, yoksa en yakın bileşen kökü olan üst öğede çalışanlar:
  `{ component, steps: [{ name, did, before?, after? }] }`. Props adımında `before` ve `after`, prop'ların o anki
  değerleriyle anlık görüntüsüdür. Hiçbir eklenti çalışmadıysa `undefined` döner. İzler geliştirme derlemesinde tutulur.
- `extensions.within(root)` — aynısı, `root` içindeki (kendisi dahil) her bileşen için bir dizi olarak.
- `extensions.clear()` — yerleşik `m:` üyeleri ve `m:parts` kalmak üzere tüm global eklentileri kaldırır; kapsamlı geçmiş
  de temizlenir. Çizilmiş bileşenler aldıklarını korur.
- `extensions.name(components)` — bileşenlere ad verir (`extensions.name({ Button, Card })` ya da tüm modül için
  `extensions.name(await import("march/ui"))`: büyük harfle başlayan her dışa aktarım). Paketleyici fonksiyon adlarını
  küçülttüğünde gerekir; böylece `{ test }` hedefleri, izler ve `list()` `t` değil `Button` gösterir.
- `extensions.propsOf(component)` — global eklentilerin o bileşene eklediği prop'lar, eklentiye göre gruplu: bunları
  listeleyen bir Özellikler paneli için. Reaktiftir.

## Örnek

```tsx
import { extensions, extend } from "march";
import { Button } from "march/ui";

// in a test: start clean, register, inspect, clean up
afterEach(() => extensions.clear());

test("track is applied to Button", () => {
  extend(Button, { name: "track", props: { track: { type: "string" } } });
  const el = document.createElement("div");
  render(() => <Button track="a">Go</Button>, el);

  console.log(extensions.list().map((e) => e.name));          // ["track"]
  console.log(extensions.of(el.querySelector("button"))?.steps); // [{ name: "track", did: [...] }]
});
```

## Sık yapılan hatalar

- Uygulama kodunda `extensions.clear()` çağırmak: başka modüllerin kaydettiği eklentileri de siler. Onu testlerde kullan;
  uygulama kodunda `extend` / `intercept`'in döndürdüğü kaldırıcıyı sakla.
- Üretim derlemesinde `of(el)`'den veri beklemek: izler yalnız geliştirmede vardır.
