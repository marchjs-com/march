`openDialog(render, options)` koddan kipli bir pencere açar ve pencerenin sonucuyla çözülen bir `Promise` verir. Bir
`open` sinyali tutmaz, ağacına `<Dialog>` koymazsın: bir tıklama işleyicisinden çağırır, `await` eder ve kullanıcının
seçtiği değerle devam edersin. Panel `<Dialog>` ile aynıdır (odak tuzağı, Escape, örtü, odağın geri dönmesi, kaydırma
kilidi); orada davranış için söylenen her şey burada da geçerlidir.

## Ne zaman kullanılır

- Tek işi, onu açan koda bir değer döndürmek olan pencere (şablon seç, dosya seç, küçük bir form doldur):
  **openDialog()**.
- Sayfanın durumunun parçası olan pencere (bir adresten açılmalı ya da başka durumlar değişirken açık kalmalı):
  `open` sinyalli **Dialog**.
- Evet / hayır sorusu, tek metin değeri ya da gerekçe: openDialog üstüne kurulu **confirm()**, **prompt()**,
  **askReason()** hazırdır.
- Aynı söz verme sözleşmesiyle yan panel: **openDrawer()**.

## Nasıl çalışır

`openDialog` yeni bir reaktif kök oluşturur, içeriği kurmak için `render(close)`'u bir kez çağırır, çerçeveyi kurar ve
pencere katmanına koyar. `close(value)` sözü `value` ile çözer, kökü temizler (`render` ve `footer` içinde oluşan her
etki, dinleyici ve alt öğe silinir) ve odağı önceki öğeye geri verir. `close`'u ikinci kez çağırmak bir şey yapmaz.
Escape, örtüye tıklama ve × sözü `dismissValue` ile çözer (varsayılan `undefined`).

İçerik hiçbir bileşenin içinde oluşmaz, yani çağıranın sahipliğinde değildir: `render` içinde oluşturduğun sinyaller
tam olarak pencere kadar yaşar. Dışarıdaki reaktif değerler (sayfanın bir sinyali) içeride yine okunabilir.

Varsayılan olarak pencere, onu çağıran kodun en yakın `<OverlayScope>`'unda (ör. bir önizleme çerçevesi), yoksa tüm
sayfada açılır.

## Parametreler

- `render(close)` — içeriği döndürür (düğüm, dizi, metin). `close(value)` pencereyi bitirir ve sözü `value` ile çözer.
- `options` (hepsi isteğe bağlı):
  - `title` — baş çubuğundaki başlık; pencereyi de adlandırır. Yoksa baş çubuğu ve × da yoktur.
  - `size` — `"sm"`, `"md"` (varsayılan), `"lg"`, `"full"`; sinyal olabilir.
  - `footer(close)` — alt çubuğu (düğmeler) döndürür; aynı `close`'u alır.
  - `dismissable` — `false`: Escape, örtü ve × kapatmaz (× gizlenir). Varsayılan `true`.
  - `dismissValue` — pencere vazgeçilerek kapanınca sözün çözüleceği değer. Varsayılan `undefined`.
  - `closeButton` — `true` (varsayılan), `false` ya da × yerine kendi ikonun / düğümün; `closeLabel` — erişilebilir adı
    (varsayılan "Close").
  - `motion` — `"scale"` (varsayılan), `"fade"`, `"rise"`, `"none"`.
  - `target` — `"nearest"` (varsayılan: en yakın OverlayScope, yoksa sayfa), `"page"` ya da bir kapsam öğesi.
  - `class` — panele sınıflar; `role` — panelin rolü (varsayılan `"dialog"`; confirm `"alertdialog"` kullanır).
  - `kind: "drawer"` ve `side` — onun yerine bir Drawer açar (`openDrawer()` tam olarak bunu yapar).

## Dönüş değeri

`Promise<T | undefined>`: `close`'a verilen değer, vazgeçilince `dismissValue`. `dismissValue` verirsen tür
`Promise<T>` olur.

## Örnek

```tsx
import { openDialog, Button } from "march/ui";

type Plan = "free" | "team" | "business";

async function choosePlan(): Promise<Plan | null> {
  // dismissValue: Escape or the scrim resolve with null instead of undefined
  return openDialog<Plan | null>((close) =>
    <div class="plans">
      <Button on:click={() => close("free")}>Free</Button>
      <Button variant="primary" on:click={() => close("team")}>Team</Button>
      <Button on:click={() => close("business")}>Business</Button>
    </div>,
    { title: "Choose a plan", size: "sm", dismissValue: null },
  );
}

// in a component: <Button on:click={async () => { const plan = await choosePlan(); if (plan) $plan = plan; }}>Change plan</Button>
```

## Sık yapılan hatalar

- Vazgeçmenin `undefined` (ya da senin `dismissValue`'n) ile çözüldüğünü unutmak: "yanıt yok" durumunu her zaman ele al.
- `close`'u hiç çağırmamak: kullanıcı vazgeçene kadar söz bekler. İşi bitiren her düğme `close(value)` çağırmalı.
- İçeriği `render` dışında oluşturup içeri vermek: o zaman çağıranın sahipliğinde kalır, pencereyle temizlenmez.
  Düğümleri `render` içinde kur.
- `close` çağıran bir düğme olmadan `dismissable: false` kullanmak: kullanıcı pencereden çıkamaz.
