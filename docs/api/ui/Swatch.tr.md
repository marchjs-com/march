`Swatch` bir rengin ya da gradyanın küçük bir örneğidir: bir paletin kareleri, gradyan düzenleyicinin hazır ayarları,
bir tema ölçeğinin tonları, bir etiket renginin yanındaki nokta. Herhangi bir CSS rengi (`"#ff7a1a"`,
`"oklch(70% .15 50)"`, `"rgb(0 0 0 / .4)"`), bir gradyan (`"linear-gradient(…)"`) ya da bir March renk belirteci
(`"brand-blue"`) verirsin. `onClick` yoksa bir resimdir; `onClick` ile ekran okuyuculara seçili olup olmadığını söyleyen
bir düğmeye dönüşür. Saydam renkler, saydamlıkları görünsün diye dama deseni üstünde çizilir.

## Ne zaman kullanılır

- Sabit bir kümeden bir rengi göstermek ya da seçtirmek (palet satırı, etiket renkleri, tema vurguları): her renk için
  bir **Swatch**, `selected` ve `onClick` ile.
- Kullanıcının herhangi bir rengi yazması ya da seçmesi: **ColorInput** (Swatch olarak çizilen yerel seçici ve hex alanı).
- Paletler, gradyanlar ve karşıtlık denetimiyle tam bir seçici: **ColorPicker**.
- Başka bir şeyin arkasında yalnızca dama deseni: `CHECKER` sınıfı.

## Nasıl çalışır

Bileşen bir kez çalışır ve elementini oluşturulurken belirler: `onClick` verilmişse `<button type="button">`, yoksa
`<span>`. Değişebilen diğer her prop (`color`, `selected`, `label`, `size`, `shape`, `checker`, `disabled`, `class`) bir
değer ya da erişimci alır ve yalnızca dokunduğu yeri günceller.

- **Renk.** Bir renk belirteci (tema belirteçlerinden biri ya da herhangi bir `brand-*` / `cat-*` adı) `data-m-color`
  olarak yazılır ve rengi tema verir. Diğer her şey CSSOM üzerinden `--m-sample` özel özelliğine yazılır, asla stil
  metni olarak değil; böylece katı bir İçerik Güvenliği Politikası (CSP) altında da çalışır.
- **Seçili.** Seçili örneğin çevresine bir halka çizilir (metin renginde, her rengin üstünde görünsün diye). Nasıl
  duyurulduğu elemente bağlıdır: düğme `aria-pressed` der; `role="radio"`, `"checkbox"`, `"switch"`, `"menuitemradio"`
  ya da `"menuitemcheckbox"` ile `aria-checked`, başka bir `role` ile (`"option"`) `aria-selected`. `selected` hiç
  verilmemişse hiçbir şey duyurulmaz.
- **Durağan örnek.** `label` varsa etiketle adlandırılan `role="img"`'dir; yoksa `aria-hidden` bir süstür. Alt öğesi
  varsa (rengin üstündeki içerik) ikisi de değildir; içerik erişilebilir kalır.
- **İşaret.** `mark` yalnızca seçili örneğe bir şey çizer: `true` bir tik, ya da kendi ikonun / metnin / düğümün.

## Prop'lar

- `color` — CSS rengi, gradyan ya da renk belirteci. Canlı.
- `selected` — `true` halkayı (ve işareti) çizer ve yukarıdaki ARIA durumunu yazar. Canlı.
- `label` — erişilebilir ad ("Turuncu"); tıklanabilir örnekte `title` ipucu da olur.
- `size` — `"xs"`, `"sm"`, `"md"` (varsayılan), `"lg"`.
- `shape` — `"round"` (varsayılan, yuvarlak köşeli kare), `"square"`, `"circle"`.
- `checker` — rengin altında dama deseni, varsayılan `true`; `false` yerine sayfa yüzeyini koyar.
- `mark` — seçili örneğe çizilen `true`, ikon, metin ya da düğüm; `false` / boş (varsayılan) yalnızca halkayı gösterir.
- `onClick(e)` — onu düğme yapar.
- `disabled` — tıklanabilir örneği devre dışı bırakır.
- `children` — rengin üstüne çizilen içerik; ör. metin rengi önizlemesi için `"Aa"`.
- `class` — ek sınıflar. Diğer her öznitelik (`role`, `aria-*`, `data-*`, `tabindex`, `title`, `id`) elemente geçer.

## Olaylar

Yerel `MouseEvent` ile `onClick(e)`; diğer her `on…` prop'u elemente geçer.

## Örnek

```tsx
import { Swatch } from "march/ui";
import { For } from "march";

const PALETTE = [
  { name: "Orange", value: "#ff7a1a" },
  { name: "Blue", value: "#2563eb" },
  { name: "Blue, 40%", value: "rgb(37 99 235 / .4)" },
  { name: "Sunset", value: "linear-gradient(135deg, #ff7a1a, #7c3aed)" },
];

function LabelColor() {
  let $color = PALETTE[0]!.value;
  // a radio group of swatches: each one says aria-checked
  return <div role="radiogroup" aria-label="Label colour" class="palette">
    <For each={PALETTE} key="value">{(c) =>
      <Swatch role="radio" color={c().value} label={c().name} selected={$color === c().value} mark
        onClick={() => { $color = c().value; }} />
    }</For>
  </div>;
}
```

## Erişilebilirlik ve klavye

Tıklanabilir örnek yerel bir düğmedir: Tab odaklar, Enter ve Boşluk çalıştırır. Her zaman bir `label` ver; renk tek
başına ekran okuyucu için bir şey ifade etmez. Bir tanesinin seçildiği bir kümede örnekleri `role="radiogroup"` içine
al ve `role="radio"` ver; seçim "işaretli" diye okunur. Örnekler arasında ok tuşlarıyla gezinme hazır gelmez; gerekirse
roving-focus davranışını kullan. Üzerine gelme hareketi azaltılmış harekette durur.

## Sık yapılan hatalar

- Tıklanabilir örneğe `label` vermemek: ekran okuyucu adsız bir düğme okur.
- `onClick`'i sonradan eklemek: düğme olup olmadığı oluşturulurken belirlenir. Tıklanabilir örneği baştan öyle çiz,
  gerekince `disabled` kullan.
- "Seçili değil" demek için `selected={undefined}` vermek: o zaman hiç ARIA durumu yazılmaz. `false` ver.
- Rengi `style={{ background: … }}` ile vermek: `color` kullan; zemin dama desenine aittir.
