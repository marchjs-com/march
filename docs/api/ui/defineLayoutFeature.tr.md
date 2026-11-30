`defineLayoutFeature(name, make)`, Layout sistemine sayfa çapında kendi davranışını ekler ve onu bir adla kaydeder. Bundan
sonra herhangi bir Layout onu hazır özellikler (`scrollToTop`, `readingProgress`, …) gibi `features={{ help: true }}`
(ya da `{ help: { …seçenekler } }`) ile açar; sayfalar da `useLayout().use("help")` ile başlatabilir. Bir özellik,
düzen başlarken düzenin API'sini alan ve isterse bir temizlik işlevi döndüren bir işlevdir; düzen kaldırılınca ya da
özellik kapatılınca bu temizliği düzen çalıştırır.

## Ne zaman kullanılır

- Uygulamanın her sayfasında olması gereken ama bir bölge olmayan şey: köşede yardım düğmesi, "kaydedilmemiş
  değişiklik" koruması, yol değişiminde analitik, bir klavye kısayolu. Bir kez özellik olarak yaz, düzen ya da sayfa
  başına aç/kapa.
- Yalnızca tek bileşenin ihtiyacı olan şey: o bileşenin içinde yap (özellik sayfanın bütünü içindir).
- Köşede davranışı olmayan sabit içerik: Layout'ta `corners={{ "bottom-start": <Help/> }}` daha basittir.

## Nasıl çalışır

`make(options)` özelliğin kendisini, yani `(api) => void | temizlik` işlevini döndürür. `defineLayoutFeature` bunu bir
fabrikaya sarar, sonuca `featureName = name` damgasını vurur ve fabrikayı `name` anahtarıyla bir kayıt defterine koyar:

- `features={{ name: true }}` fabrikayı `{}` ile çağırır; `{ name: { … } }` o nesneyle çağırır; `false` onu dışarıda
  bırakır (ya da üst düzenin açtığını kapatır).
- `api.use("name", options)` adı aynı kayıt defterinde arar.
- Kurulan her özellik adını taşıdığı için aynı adla `api.use` çalışanı önce durdurur (bir özellik bir düzende en fazla
  bir kez çalışır), `api.disable(name)` onu durdurur, `api.features()` onu listeler; dıştaki Layout onu zaten
  çalıştırıyorsa içteki Layout yeniden başlatmaz.

Özellik düzenin sahibi (owner) altında çalışır; içinde çağrılan `onCleanup`, `effect` ve `listen`/`on` düzenle birlikte
temizlenir. `api`'nin sundukları: `add(region, node, order)`, `set(slot, content)`, `region(name)`, `use`, `disable`,
`features()`, `titleTemplate` (bkz. `useLayout`).

## Parametreler

- `name` — `features={{ … }}` içinde, `use` / `disable` tarafından kullanılan ve `features()`'ın gösterdiği anahtar.
  Aynı adı yeniden kaydetmek önceki fabrikanın yerine geçer.
- `make` — `(options) => (api) => void | (() => void)`. `options`, ayarda verilen nesnedir (`true` için `{}`).

## Dönüş değeri

`(options?) => LayoutFeature` fabrikası. Bir özellik değeri beklenen yerde kullan: `features` listesinde
(`features={[help({ corner: "bottom-start" })]}`) ya da `api.use(help())` ile.

## Örnek

```tsx
import { defineLayoutFeature, Layout, IconButton } from "march/ui";
import { onRouteChange } from "march/router";
import { helpCircle } from "march/icons";

// A help button in a corner; options choose the corner and what the button does.
export const help = defineLayoutFeature("help", (opts: { corner?: "bottom-start" | "bottom-end"; open?: () => void }) =>
  (api) => api.add(opts.corner ?? "bottom-start",
    <IconButton icon={helpCircle} label="Help" on:click={() => opts.open?.()} />, 5));

// Page views for analytics: no DOM, just a route effect that is disposed with the layout.
export const pageViews = defineLayoutFeature("pageViews", (opts: { send: (path: string) => void }) => () => {
  onRouteChange((m) => { if (m) opts.send(m.path); });
});

export const AppLayout = Layout.extend({
  features: {
    help: { open: () => window.open("/help") },
    pageViews: { send: (p: string) => navigator.sendBeacon("/pv", p) },
  },
});
```

## Sık yapılan hatalar

- Özelliği, Layout çizilmeden önce uygulamanın hiç içe aktarmadığı bir modülde tanımlamak: ad henüz kayıtlı değildir,
  `features={{ help: true }}` sessizce hiçbir şey yapmaz. Önce `defineLayoutFeature`'ı çağıran modülü içe aktar (ya da
  fabrikanın sonucunu bir listede ver).
- Sahibin izlemediği bir şey için (bir `setInterval`, üçüncü taraf bir bileşen) temizliği unutmak: onu durduran bir
  işlev döndür.
- `true`'nun senin seçtiğin varsayılan seçenekler anlamına geleceğini sanmak: `true`, `{}` geçirir; varsayılanları
  `make` içinde ver (`opts.corner ?? "bottom-start"`).
