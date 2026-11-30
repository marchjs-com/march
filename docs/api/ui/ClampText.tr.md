`ClampText` uzun bir metni belirli sayıda satıra katlanmış gösterir; "devamı" düğmesi kalanını açar, "daha az" düğmesi
yeniden katlar. Uzunluğunu senin belirlemediğin metinler içindir: akıştaki bir gönderi, kullanıcının kısa tanıtımı,
karttaki ürün açıklaması. Katlama CSS satır kırpmasıyla yapılır; metnin tamamı sayfada kalır (arama, kopyalama ve ekran
okuyucular hepsini görür), yalnızca çizilen kısım kesilir. Düğme yalnızca metin katlanan alandan gerçekten uzunsa
çıkar: kısa bir metinde hiç düğme görünmez.

## Ne zaman kullanılır

- Uzayabilecek ve kartın ya da listenin geri kalanını aşağı itmemesi gereken bir paragraf: **ClampText**.
- Kesilmek yerine üzerine gelince kayması gereken tek satır (başlık, satırdaki dosya adı): **OverflowText**.
- Her biri kendi başlığıyla açılıp kapanan bölümler: **Accordion**.
- Asla kesilmemesi gereken metin (yasal metin, hata mesajı): düz `<p>`; katlama.

## Nasıl çalışır

`ClampText` bir kez çalışır ve `div.m-clamp` sarmalayıcısını döndürür. İçinde iki şey vardır: metin öğesi (varsayılan
`p`) ve gerektiğinde düğme. Katlıyken metin öğesi `is-clamped` sınıfını ve `-webkit-line-clamp` / `line-clamp`
değerini belirleyen `--m-clamp-lines` CSS değişkenini taşır.

- Ölçüm: yerleşimden sonra (`lines`, `open` ya da `text` her değiştiğinde bir mikro görev sonra) ve kutu her yeniden
  boyutlandığında (ResizeObserver) metnin `scrollHeight` değeri `clientHeight` ile karşılaştırılır. Düğme yalnızca
  katlı metin bir şeyi gerçekten kesiyorsa görünür; bu yüzden pencereyi daraltmak düğmeyi ortaya çıkarabilir.
- Durum: varsayılan olarak denetimsizdir; açık / katlı durumunu kendisi tutar ve `defaultOpen` ile başlar. Dışarıdan
  yönetmek için `open` ver: bileşen artık senin değerini gösterir, kullanıcı düğmeye basınca `onOpenChange(next)` haber
  verir, değeri sen geri yazarsın.
- Düğme `variant="link"` olan bir `Button`'dır; `m-clamp-toggle` sınıfını, `aria-expanded` özniteliğini ve metnin
  üretilen `id`'sini gösteren `aria-controls` özniteliğini taşır.
- `lines`, `text` ve `open` erişimci / sinyal alır ve canlı kalır.

## Prop'lar

- `text` — metin (dizgi, düğüm ya da erişimci). Verilmezse `children` kullanılır.
- `lines` — katlıyken görünen satır sayısı. Varsayılan `3`. `0` hiç katlamaz (düğme de çıkmaz). Canlı.
- `expandable` — düğme. `true` (varsayılan): yalnızca metin sığmadığında görünür. `false`: metin katlıdır ve hiç
  açılamaz (sabit önizleme). `"always"`: ölçmeden düğme gösterilir (metnin uzun olduğunu bildiğinde ya da ölçülemediği
  yerde, ör. gizli bir panelin içinde kurulduğunda).
- `collapsible` — açıldıktan sonra yeniden katlamak için "daha az". Varsayılan `true`; `false` metni açık bırakır.
- `open` — denetimli durum: `true` metnin tamamını gösterir. Değer, erişimci ya da sinyal.
- `defaultOpen` — denetimsizken ilk durum. Varsayılan `false`.
- `onOpenChange(open)` — düğme metni açınca ya da katlayınca çağrılır.
- `labels` — `{ more, less }`: düğme için kendi metnin ya da düğümün. Varsayılan "more" / "less"; çevrilir (Türkçe
  "devamı" / "daha az" March ile gelir).
- `as` — metin öğesi: `"p"` (varsayılan), `"div"` (metin blok öğeler içeriyorsa) ya da `"span"`.
- `class` — sarmalayıcıya eklenen sınıflar.

## Olaylar

`onOpenChange(open: boolean)` düğmeye her basıldığında. Kendiliğinden hiçbir olay tetiklenmez: yeniden boyutlanma
yalnızca düğmeyi gösterir ya da gizler.

## Örnek

```tsx
import { ClampText } from "march/ui";
import { For } from "march";

function Feed(props: { posts: { id: string; author: string; body: string }[] }) {
  return <For each={props.posts} key="id">{(post) =>
    <article class="post">
      <strong>{post().author}</strong>
      {/* three lines, then "more"; short posts show no button */}
      <ClampText lines={3} text={post().body} />
    </article>
  }</For>;
}

function Bio(props: { text: string }) {
  let $open = false;
  return <section>
    {/* controlled: the parent knows whether the bio is open */}
    <ClampText text={props.text} lines={2} open={$open} onOpenChange={(v) => { $open = v; }}
      labels={{ more: "Read the full bio", less: "Show less" }} />
    <p class="hint">{$open ? "Full bio" : "Preview"}</p>
  </section>;
}
```

## Erişilebilirlik ve klavye

Düğme gerçek bir düğmedir (Tab, Enter, Boşluk); `aria-expanded` ve `aria-controls` taşır. Katlama yalnızca görsel bir
kırpma olduğundan ekran okuyucular katlıyken de metnin tamamını okur; düğme gören kullanıcı içindir. Etiketleri kısa ve
anlamlı tut ("Ürün hakkında devamını oku", çıplak bir oktan çok şey söyler).

## Sık yapılan hatalar

- Karakter sayısına göre katlama beklemek: `lines` çizilen satırları sayar; kesilen yer kutu genişliğine ve yazı tipine
  bağlıdır.
- `open={$open}` verip `onOpenChange` vermemek: senin değerin kazandığı için düğme gösterilen şeyi değiştiremez.
- Gizli bir kapsayıcıdaki (kapalı sekme) metni katlamak: yerleşime girmeden ölçülemez; boyutu değişince yeniden ölçülür,
  ya da `expandable="always"` kullan.
- Blok öğeler (liste, paragraf) içeren içerikte varsayılan `as="p"` ile kalmak: HTML bunlara `<p>` içinde izin vermez;
  `as="div"` kullan.
