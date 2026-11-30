`useLayout()`, çağıran bileşeni saran en yakın `Layout`'un API'sini döndürür; çevrede Layout yoksa `null` döner. Bununla
çerçevenin içindeki bir sayfa ya da herhangi bir bileşen çerçeveyle konuşabilir: sayfa köşesine bir düğme koymak,
gösterildiği sürece yan paneli değiştirmek, `<main>` elementini bulmak, sayfa çapındaki özellikleri başlatıp
durdurmak. Eklediği her şey çağıran bileşene bağlıdır; o bileşen gidince kaybolur, elle geri almana gerek yoktur.

## Ne zaman kullanılır

- Aside'da kendi filtrelerine ya da köşede kendi düğmesine ihtiyaç duyan sayfa: `useLayout()` ve `set` / `add`.
  Sayfa bir `Page` ise `layout` ve `corners` prop'ları aynı işi kodsuz yapar.
- Çerçevenin elementlerine ihtiyaç duyan bileşen (`<main>`'i kaydırmak, üst çubuğu ölçmek): `region(name)`.
- Bir özelliği yalnızca kendisi gösterilirken çalıştırması gereken sayfa (yalnızca makalelerde okuma çubuğu): `use`
  ya da Page'in `features` prop'u; `disable` düzenin çalıştırdığı bir özelliği durdurur.
- Bileşen ağacının dışında çalışan kod (bir store, yönlendirici koruması): orada "en yakın" düzen yoktur; ihtiyacın
  olanı bir bileşenden içeri ver.

## Nasıl çalışır

March bağlamı (context) sahip ağacında tutar. `Layout` API'sini `LayoutContext` ile sağlar; `useLayout()` geçerli
sahipten yukarı yürüyerek onu bulur. Bu yüzden bileşen kurulurken çağrılmalıdır; sonradan bir olay işleyicisinde, bir
zamanlayıcıda ya da `await`'ten sonra değil (o anda geçerli sahip yoktur ve `null` döner). Dönen nesneyi sakla,
sonra istediğin gibi kullan.

Bir şey ekleyen her çağrı, geri alma işlevini geçerli sahibe (`onCleanup`) kaydeder ve ayrıca döndürür; daha erken geri
almak istersen onu çağırırsın.

## Dönüş değeri

`LayoutApi | null`. Üyeleri:

- `add(region, node, order = 0)` — bir DOM düğümünü bir köşeye (`"top-start"`, `"top-end"`, `"bottom-start"`,
  `"bottom-end"`; gerektiğinde oluşturulur, `order`'a göre sıralı tutulur, küçük = kenara yakın) koyar ya da bir
  bölgenin (`"top"`, `"header"`, `"nav"`, `"aside"`, `"footer"`) sonuna ekler (orada `order` yok sayılır). `off()`
  döndürür. Düzenin çizmediği bir bölgede hiçbir şey yapmaz.
- `set(slot, content)` — çağıran yaşadığı sürece bölgede düzenin kendi içeriği yerine `content`'i gösterir. Birden çok
  çağıran üst üste yığılır: en yenisi görünür; herhangi biri (hangi sırayla olursa olsun) kalkınca kalanların en yenisi,
  hiç kalmadıysa düzenin içeriği görünür. Çizim sırasında düzene verilmemiş bir bölgeyi de doldurur (çerçeve sınıfları buna
  uyar). `restore()` döndürür.
- `region(name)` — bir bölgenin, köşenin ya da `"main"`'in elementi; düzenin çizmediği bölge için, ve düzende hiç bölge
  yoksa `"main"` için `null` (o zaman `<main>` yoktur).
- `use(feature, options?)` — bir özelliği başlatır: kayıtlı bir adı (`"readingProgress"`) seçeneklerle ya da bir
  özellik değerini. Aynı adla çalışan bir özellik varsa önce o durdurulur. Bilinmeyen ad hiçbir şey yapmaz. `off()`
  döndürür.
- `disable(name)` — çalışan bir özelliği durdurur (yeniden `use` edilene kadar). Onu yeniden başlatan `restore()` döndürür.
- `features()` — çalışan özelliklerin adları. Reaktiftir: bir etkide ya da JSX'te okunursa özellik başlayınca ya da
  durunca güncellenir.
- `titleTemplate` — düzenin belge başlığı kalıbı (`"%s · Acme"`, varsayılan `"%s"`); Page başlığını bunun üzerinden
  yazar.

## Örnek

```tsx
import { useLayout, Button } from "march/ui";
import { Filters } from "./filters";

function OrdersPage() {
  const layout = useLayout(); // during setup: the owner tree is known here
  let $compact = false;

  // While this page is shown, the aside holds its filters; the layout's own aside returns when it leaves.
  layout?.set("aside", <Filters />);
  // A page-specific action in the bottom-end corner, removed with the page.
  layout?.add("bottom-end", <Button variant="primary" on:click={() => newOrder()}>New order</Button>, 5);
  // A reading bar only while this page is shown: use() ties the feature to this component.
  layout?.use("readingProgress", { label: "List progress" });

  return <section>
    <Button pressed={$compact} on:click={() => { $compact = !$compact; layout?.region("main")?.scrollTo(0, 0); }}>
      Compact
    </Button>
    <p>Running features: {() => layout?.features().join(", ")}</p>
  </section>;
}

declare function newOrder(): void;
```

## Sık yapılan hatalar

- `useLayout()`'u bir tıklama işleyicisinde ya da `await`'ten sonra çağırmak: orada `null` döner. Bileşenin başında
  çağır, sonucu sakla.
- `add`'e DOM düğümü olmayan bir şey (metin, liste) vermek: `add` tek bir `Node` alır; metni bir elemente sar.
- `disable(name)`'in sayfa gidince kendiliğinden geri alınacağını sanmak: düzenin özelliğini kalıcı olarak durdurur.
  Döndürdüğü `restore()`'u çağırana kadar durur: `onCleanup(layout.disable("scrollToTop"))`. (Page'in
  `features={{ name: false }}` prop'u tam bunu senin için yapar: sayfa gösterildiği sürece düzenin özelliği kapalıdır.)
