`Chevron`, açılıp kapanan bir şeyin yanındaki küçük oktur: akordeon başlığı, "Ayrıntıları göster" düğmesi, ağaç satırı,
gruplanmış tablo satırı, seçim kutusu. Kapalıyken bir yöne bakar (`direction`); içerik açılınca kısa bir animasyonla
döner. Yalnızca süstür: içeriği açan denetim durumu yardımcı teknolojiye kendisi bildirir (`aria-expanded`), ok onu
yalnızca gösterir. Accordion, Disclosure, TreeView, DataGrid, NavMenu ve Breadcrumbs oklarını bununla çizer; tek bir
tema değişikliği hepsini birden yeniden biçimlendirir.

## Ne zaman kullanılır

- Kendi açılır kapanır denetimini kuruyorsun ve standart oku istiyorsun: **Chevron**.
- Başlığı ve içeriğiyle bütün bir açılır bölüm gerekiyor: **Disclosure** ya da **Accordion** (Chevron içlerindedir).
- "Oraya git" anlamında, hiç dönmeyen bir ok (sonraki sayfa, dış bağlantı): `march/icons`'tan bir ikon (`chevronRight`,
  `arrowRight`); Chevron değil.

## Nasıl çalışır

`Chevron` bir kez çalışır ve satır sonuna bakan tek bir şekil içeren `<span class="m-chevron" aria-hidden="true">`
döndürür (soldan sağa metinde sağ). Gerisi CSS'tir: iki özel değişken kapalı açıyı (`--m-chevron-from`) ve açılınca
ne kadar döneceğini (`--m-chevron-turn`) belirler; `--m-chevron-open` (0 ya da 1) hangisinin geçerli olduğunu seçer.

`--m-chevron-open` değerinin nereden geldiği `open`'a bağlıdır:

- `open` verildiyse (boolean ya da sinyal): span `is-open` / `is-closed` alır ve değeri kendisi koyar. Sinyal
  değişince ok döner.
- `open` verilmediyse: span `is-auto` alır ve değeri durumu taşıyan en yakın atadan **miras alır**. `aria-expanded=
  "true"` / `"false"` taşıyan her element bu değeri koyar; bir `<details>` elementinin `<summary>`'si de (açık ya da
  kapalı). Bu yüzden tetikleyici düğmenin içindeki Chevron, hiçbir bağlantı kurmadan düğmeyi izler.

`direction` kapalı açıyı ve dönüşü belirler: `end` (varsayılan) ve `start` yana bakar, aşağı döner; `down` yukarı
döner; `up` aşağı döner. Sağdan sola bir sayfada (`:dir(rtl)`) `end` ve `start` aynalanır. Dönüş bir CSS transform
geçişidir; `prefers-reduced-motion: reduce` onu kapatır.

## Prop'lar

- `open` — açık durumu: `true`, `false`, bir sinyal ya da erişimci. En yakın `aria-expanded` atasını ya da `<details>`
  özetini izlemesi için hiç yazma.
- `direction` — kapalıyken baktığı yön: `"end"` (varsayılan), `"start"`, `"down"`, `"up"`. Reaktif.
- `size` — `"xs"` (0.75rem), `"sm"` (varsayılan, 0.875rem), `"md"` (1rem), `"lg"` (1.25rem). Reaktif.
- `motion` — `"smooth"` (varsayılan: temanın yavaş süresi, ease-out), `"spring"` (yaylı bir eğri) ya da `false`
  (geçişsiz sıçrar). Reaktif.
- `icon` — ok şekli yerine kendi işaretin: `march/icons`'tan bir ikon, metin ya da düğüm. Satır sonuna bakacak şekilde
  çiz; aynı şekilde döner. `false` hiçbir şey çizmez.
- `leaf` — `true` okun kutusunu korur ama şekli gizler (`visibility: hidden`); açılacak bir şeyi olmayan ağaç yaprağı,
  oku olan kardeşleriyle hizalı kalır.
- `class` — ek sınıflar. Diğer öznitelikler (`id`, `data-*`) span'e geçer. `m:color` oku vurgu rengiyle boyar.

## Örnek

```tsx
import { If, For } from "march";
import { Chevron, Button } from "march/ui";

function OrderSummary(props: { items: { name: string; qty: number }[] }) {
  let $open = false;
  return <section class="summary">
    {/* the Chevron inside follows the button's aria-expanded: no `open` needed */}
    <Button variant="ghost" aria-expanded={$open} aria-controls="order-lines" on:click={() => { $open = !$open; }}>
      {props.items.length} items <Chevron direction="down" />
    </Button>
    <If when={$open}>
      <ul id="order-lines">
        <For each={props.items}>{(item) => <li>{item().qty} × {item().name}</li>}</For>
      </ul>
    </If>
  </section>;
}

// driven directly, with a spring and a larger size
const Row = (p: { open: boolean }) => <Chevron open={p.open} motion="spring" size="lg" m:color="primary" />;
```

## Erişilebilirlik ve klavye

Ok `aria-hidden="true"`'dur: ekran okuyucular onu atlar. Durumu açıp kapayan denetime koy (düğmede `aria-expanded`);
`open` verilmediğinde okun izlediği de odur. Ok odaklanmaz ve klavye davranışı yoktur. Azaltılmış hareket tercihi
animasyonu kapatır.

## Sık yapılan hatalar

- Ağaç içinde otomatik moda güvenmek: iç içe bir satırın en yakın `aria-expanded` atası açık bir üst öğe olabilir;
  kapalı alt öğenin oku da döner. Her satıra `open` ver.
- Tetikleyicide `aria-expanded` olmadan durumu yalnızca Chevron ile göstermek: gören kullanıcı görür, ekran okuyucu
  kullanıcısı duymaz.
- Kendi `icon`'unu aşağı bakacak şekilde çizmek: dönüş, şeklin satır sonuna baktığını varsayar; yanlış açıda kalır.
