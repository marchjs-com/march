`Tooltip`, sardığı öğenin yanında küçük bir balonda kısa bir metin ipucu gösterir: bir ikon düğmesinin ne yaptığı, "3 gün
önce"nin arkasındaki tam tarih, bir işlemin neden kullanılamadığı. Balon, işaretçi öğenin üzerinde durunca (kısa bir
gecikmeyle) ve öğe odak alınca belirir; işaretçi ayrılınca, odak gidince ya da Escape'e basılınca gizlenir. Göründüğü
sürece öğe ona `aria-describedby` ile bağlanır; ekran okuyucular ipucunu öğenin açıklaması olarak okur.

## Ne zaman kullanılır

- Alt öğe olarak çizdiğin bir öğede ipucu: **Tooltip**.
- Aynı ipucu, sarmalayıcı eklemeden: ortak prop **`m:tip="Copy link"`** (her öğe ve bileşende çalışır, aynı balonu
  kullanır).
- Yalnızca ikonlu bir düğme: önce `IconButton`'un `label`'ıyla ona gerçek bir ad ver; ipucu yalnızca görünür bir
  açıklama ekler.
- Bağlantı, düğme ya da bir cümleden uzun içerik: **Popover**. İpucu hiçbir zaman etkileşimli içerik taşımaz ve
  işaretçiyle üzerine gidilemez.

## Nasıl çalışır

Tooltip bir kez çalışır ve iki parça döndürür: alt öğelerinin çevresinde bir `<span class="m-tip-anchor">`
(inline-flex) ve balon göründüğü sürece onu çizen bir erişimci. Dinleyiciler bu span'dadır; içindeki herhangi bir şeyin
üzerine gelmek ya da ona odaklanmak sayılır. İşaretçinin girişi bir `delay` zamanlayıcısı başlatır; odak balonu hemen
gösterir; işaretçinin çıkışı, odak kaybı ve Escape onu gizler ve bekleyen zamanlayıcıyı iptal eder. Balonu ortak
yüzdürme motoru `tooltip` katmanında, tercih edilen yöne yerleştirir; yer yoksa ters yöne çevirir.

`aria-describedby`, span'ın **içindeki ilk öğeye** (düğmene) ve yalnızca balon görünürken yazılır; o öznitelikte zaten
bulunan id'ler (bir alanın yardım ya da hata metni) korunur. `text` ve `disabled` canlı kalır; `placement`, `color`,
`motion` ve `class` her belirişte okunur.

## Prop'lar

- `text` — ipucu, metin ya da erişimci. Zorunludur. Kısa tut: tek bir ifade.
- `placement` — tercih edilen yön: `"top"` (varsayılan), `"bottom"`, `"top-start"`, `"top-end"`, `"bottom-start"`,
  `"bottom-end"`, `"right-start"`, `"left-start"`.
- `delay` — işaretçinin görünmeden önce durması gereken milisaniye. Varsayılan `300`. Odak bunu beklemez.
- `disabled` — `true` (ya da doğru olan bir sinyal): hiç görünmez, sarılan öğe eskisi gibi çalışır.
- `motion` — giriş: `"scale"` (varsayılan), `"fade"`, `"none"`.
- `color` — balon için tema renk belirteci (varsayılan: ters yüzey, açık temada koyu).
- `class` — balona (`.m-tooltip`) ek sınıflar.
- `children` — ipucunun ait olduğu öğe. Tek bir öğe ver ki `aria-describedby` ona yazılsın.

## Örnek

```tsx
import { Tooltip, IconButton, Button } from "march/ui";
import { link, trash } from "march/icons";

function FileActions(props: { copy: () => void; remove: () => void; touch: boolean }) {
  return <div class="file-actions">
    {/* the IconButton keeps its own accessible name; the tooltip adds the visible hint */}
    <Tooltip text="Copy link"><IconButton icon={link} label="Copy link" on:click={props.copy} /></Tooltip>
    {/* a longer explanation; switched off on touch screens, where the page shows it as text instead */}
    <Tooltip text="Moves the file to the trash for 30 days" disabled={props.touch} placement="bottom">
      <Button variant="danger" icon={trash} on:click={props.remove}>Delete</Button>
    </Tooltip>
  </div>;
}
```

## Erişilebilirlik ve klavye

Balon `role="tooltip"` taşır; sarılan öğe, balon görünürken ona işaret eden `aria-describedby` alır. Klavye odağı onu
hemen gösterir, Escape odağı taşımadan gizler. İşaretçi olaylarını yok sayar; kullanıcının sonra tıklayacağı yeri
örtmez.

## Sık yapılan hatalar

- İpucunu bir ikon düğmesinin tek adı olarak kullanmak: ipucu bir açıklamadır, ad değil. Düğmeye `label` /
  `aria-label` ver.
- Birden çok öğeyi sarmak: açıklama yalnızca ilkine gider.
- Önemli bilgiyi yalnızca ipucuna koymak: dokunmatik ekranlarda üzerine gelme yoktur. Sayfada da göster.
- Düz bir öğeyi yalnızca ipucu için sarmak: `m:tip` aynı işi fazladan span olmadan yapar.
