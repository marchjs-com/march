`Steps`, çok aşamalı bir işin ilerleme çubuğudur: başlıklı, numaralı noktalardan oluşan bir satır (ya da sütun), örneğin
`Hesap — Profil — Bitti`. Geçerli adımdan öncekiler onay işareti gösterir, geçerli olan vurgulanır ve ekran okuyucu
için işaretlenir, kalanlar nötr renkte bekler; bir çizgi hepsini birleştirir. Yalnız ilerlemeyi gösterir; içerik ya da
kendi geçerli adımını tutmaz. `onSelect` verince her adım bir düğme olur ve kullanıcı önceki bir aşamaya dönebilir.

## Ne zaman kullanılır

- Sıralı bir akışta nerede olunduğunu göstermek (ödeme, kayıt, içe aktarma): **Steps**.
- Aynı çubuk artı her adımın içeriği, Back / Next düğmeleri ve hareket: **Stepper** (Steps üzerine kurulu).
- Doğrulanan adımlara bölünmüş bir form: **Wizard** (o da Steps üzerine kurulu).
- Adsız slaytlar arasında konum: **PageDots**. Sırasız görünümler arasında geçiş: **Tabs**.

## Nasıl çalışır

Steps bir kez çalışır ve `steps`'in her girdisi için bir `<li>` taşıyan bir `<ol>` çizer. `current` reaktiftir:
değişince her adımın durumu (`done`, `current`, `todo`) ve noktası yerinde güncellenir. `steps` dizisi bir kez okunur;
aşamalar değişirse yeni bir Steps çiz.

- **Nokta içeriği.** Tamamlanan adım bir onay işareti (`CheckMark`, süs) gösterir; `doneIcon` onu değiştirir, `false`
  ise göstermez. Öteki durumlarda nokta adımın `icon`'unu ya da numarasını (1'den) gösterir. `renderDot(i, state,
  step)` bunların hepsinin yerine geçer.
- **Düğmeler.** `onSelect` ile her adımın içeriği `onSelect(i)` çağıran yerel bir `<button>` içine alınır; yoksa bir
  `<span>`. Steps ileri atlamayı engellemez: `i`'yi işleyicinde denetle.
- **Yerleşim.** Varsayılan yataydır; `vertical` adımları açıklamalarıyla üst üste dizer. 640px'ten dar ekranda yatay
  çubuk açıklamaları gizler ve başlıkları küçültür. `connector={false}` çizgiyi kaldırır.

## Prop'lar

- `steps` — `{ title, description?, icon? }[]`; başlık ve açıklama metin ya da düğüm olabilir. Zorunlu.
- `current` — geçerli adım, 0'dan başlar (sayı ya da erişimci). Zorunlu. Sonun ötesindeki bir değer her adımı
  tamamlanmış gösterir.
- `onSelect` — `(i) => void`; her adımı düğme yapar.
- `vertical` — dikey liste için `true`. Varsayılan `false`.
- `doneIcon` — tamamlanan adımın işareti: onay (varsayılan), kendi ikonun ya da kısa metin, ya da numarayı veya adımın
  ikonunu korumak için `false`.
- `renderDot` — `(i, state, step) => node`, kendi noktan; `state` `"done"`, `"current"` ya da `"todo"`'dur.
- `connector` — `false` adımlar arasındaki çizgiyi kaldırır. Varsayılan `true`.
- `class` — listeye eklenen sınıf. Vurgu rengi `m:color`'dan gelir.

## Örnek

```tsx
import { Steps } from "march/ui";
import { user, mail, check } from "march/icons";

function SignupProgress(props: { step: () => number; goTo: (i: number) => void }) {
  return <Steps
    current={props.step}
    // only earlier stages can be revisited
    onSelect={(i) => { if (i < props.step()) props.goTo(i); }}
    steps={[
      { title: "Account", description: "Email and password", icon: user },
      { title: "Confirm", description: "Code from the email", icon: mail },
      { title: "Done", icon: check },
    ]}
  />;
}
```

Biten bir içe aktarma, numaralar korunmuş ve çizgisiz: `<Steps steps={stages} current={stages.length}
doneIcon={false} connector={false} />`.

## Erişilebilirlik ve klavye

Sıralı bir listedir; ekran okuyucu adım sayısını ve her konumu duyurur. Geçerli adım `aria-current="step"` taşır.
Tamamlanan adımın onay işareti süstür: adımın ne olduğunu başlık söyler. `onSelect` varsa her adım Tab sırasında yerel
bir düğmedir, Enter ya da Space ile çalışır; yoksa adımlar odak almaz.

## Sık yapılan hatalar

- `current`'ı 1'den başlıyor sanmak: ilk adım `0`'dır.
- `onSelect`'in ileri atlamayı engellediğini sanmak: her adım için çağrılır; kararı işleyicide ver.
- Önemli yönergeleri yalnız `description`'a koymak: yatay çubuk dar ekranda açıklamaları gizler.
- Tıklanabilir olsun diye Steps'i kendi düğmelerine sarmak: `onSelect` ver, adımlar gerçek düğme olsun.
