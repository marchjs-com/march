`Button`, kullanıcının bir şeyi başlatmak için bastığı düğmeyi çizer: formu kaydetmek, bir pencere açmak, sonraki
adıma geçmek. Gerçek bir `<button>` üretir (`href` verirsen `<a>`); renkleri, boyutları ve odak halkası temadan gelir.
Bir uygulamadaki düğmenin geçtiği durumları da kendisi bilir: istek sürerken meşgul, devre dışı, basılı (aç/kapa
düğmesi) ve "bağlantı gibi görünen" düğme. Sen etiketi alt öğe olarak yazar, tıklama işleyicisini bağlarsın; gerisini
bileşen halleder.

## Ne zaman kullanılır

- Kullanıcının tıklayarak ya da tuşla başlattığı bir iş: **Button**.
- Yalnızca ikon gösteren düğme (araç çubuğu, kapatma "×"): erişilebilir etiketi zorunlu tutan **IconButton**.
- Bir kez tanımladığın bir `action()` (yetki kontrolü, onay, bildirimler, geri alma ile): **ActionButton**; böylece aynı
  eylem tablo satırında, menüde ve komut paletinde aynı davranır.
- Başka bir şey olmadan yalnızca başka sayfaya gitmek: yönlendiricinin düz **Link**'i ekran okuyucular için daha
  doğrudur. Hedef düğme gibi görünmek zorundaysa ("Hemen başla") Button'a `href` ver.
- Birlikte duran düğmeler (Gün / Hafta / Ay): **ButtonGroup** içine koy.
- Liste içinde kaldırılabilen küçük etiket ya da açılıp kapanan filtre: **Chip**.

## Nasıl çalışır

`Button` bir kez çalışır ve elementini döndürür; yeniden çizim yoktur. Değişebilen her prop (`variant`, `size`,
`loading`, `disabled`, `pressed`, `shape`, `weight`, `href`) düz bir değer **ya da** bir erişimci / sinyal alır
(`loading={$saving}`); değer değişince yalnızca ilgili sınıf ya da öznitelik güncellenir.

- `loading` doğruyken: baştaki ikonun yerine dönen gösterge gelir, düğme `aria-busy="true"` alır ve devre dışı kalır;
  böylece ikinci tıklama isteği iki kez göndermez. Yanlış olunca ikon geri gelir.
- `disabled` ve `loading` ikisi de yerel `disabled` özniteliğine yazılır: devre dışı düğme tıklama olayı üretmez ve Tab
  ile atlanır.
- `pressed` düğmeyi aç/kapa düğmesine çevirir: `aria-pressed="true"` / `"false"` ve basılı görünüm (`is-pressed`:
  `secondary` / `ghost`'ta renkli zemin, dolgulu türlerde içe basık, `link`'te kalın yazı). Sıradan düğme için boş
  bırak (`undefined`): o zaman hiç `aria-pressed` yazılmaz.
- `href` elementi değiştirir: uygulama içindeki bir adreste yönlendiricinin `Link`'i çizilir (sayfa yenilenmeden
  geçiş); şemalı bir adres (`https://…`, `mailto:…`), `//…` ya da yönlendiricisi olmayan bir uygulama düz `<a>` çizer.
- Button'ın tanımadığı her prop (`onClick`, `on:click`, `title`, `aria-*`, `data-*`, `id`, `style`) olduğu gibi
  `<button>` / `<a>` elementine geçer.
- Dönen gösterge gerçek bir `Spinner` parçasıdır; üst öğedeki `m:parts={{ Spinner: { … } }}` ona ulaşır.

## Prop'lar

- `children` — etiket; `.m-btn-label` içine çizilir. Metin ya da herhangi bir düğüm.
- `variant` — görünüm. `"secondary"` (varsayılan): çoğu iş için nötr, çerçeveli düğme. `"primary"`: temanın dolgulu
  ana eylemi; bir alanda bir tane kullan. `"ghost"`: üzerine gelinene kadar çerçevesiz ve dolgusuz; araç çubukları ve
  ikinci derece işler için. `"danger"`: geri dönüşü zor işler (sil, iptal et). `"dark"`: metin rengiyle (mürekkep)
  dolgulu, açık zeminde güçlü karşıtlık. `"link"`: dolgu, çerçeve ve iç boşluk yok; çevresindeki yazı tipini alır ve
  cümlenin içinde bağlantı gibi akar, ama yine bir düğmedir. Sinyal alabilir.
- `size` — `"sm"`, `"md"` (varsayılan) ya da `"lg"`. Yükseklik, iç boşluk ve yazı boyu değişir; ikonlar da uyar.
- `weight` — etiketin yazı kalınlığı (temanın yazı tipinde): `"light"`, `"regular"`, `"medium"` (varsayılan),
  `"strong"`. Satır içi stile yazılır, CSS maliyeti yoktur; senin `style` değerin korunur.
- `icon` / `iconEnd` — etiketten önce / sonra ikon: `march/icons`'tan bir ikon nesnesi, ikon adı ya da herhangi bir
  düğüm.
- `loading` — iş sürerken `true`: dönen gösterge, `aria-busy`, devre dışı. İsteğinin sinyalini ver
  (`loading={$saving}` ya da `loading={save.pending}`).
- `spinner` — yüklenirken ne görüneceği. `true` (varsayılan): ikonun yerinde hazır Spinner; `false`: ikon kalır (düğme
  yine devre dışı ve meşguldür); bir düğüm ya da ikon: kendi işaretin (ikon döndürülür).
- `disabled` — tıklanamaz, soluk, Tab sırasının dışında. Sinyal alabilir (`disabled={!$valid}`).
- `pressed` — `true` / `false` aç/kapa düğmesi yapar (yukarıya bak); boş bırakılırsa düz düğmedir.
- `shape` — `"pill"`: uçlar tamamen yuvarlak ("12 yeni gönderi" gibi rozetler, yüzen eylemler).
- `block` — `true` kapsayıcının tam genişliğine yayar (mobil formlar, pencereler). Reaktif değildir.
- `href` — uygulamanın bir yolu (`"/settings"`) ya da dış adres. Düğme yerine bağlantı çizer.
- `type` — `"button"` (varsayılan), `"submit"` ya da `"reset"`. Varsayılanın `"button"` olması bilinçlidir: türü
  yazılmamış bir HTML düğmesi `<form>` içinde formu gönderir.
- `class` — elemente eklenen sınıflar (March'ın her yerinde olduğu gibi metin, dizi ya da nesne).

## Olaylar

`onClick={fn}` ya da `on:click={fn}` ver; işleyici yerel `MouseEvent`'i alır. Diğer DOM olayları da aynı yolla çalışır
(`onFocus`, `onKeyDown`…). Düğmeler Enter ve Boşluk tuşunda da `click` üretir; tek işleyici fareyi ve klavyeyi
karşılar.

## Örnek

```tsx
import { Button } from "march/ui";
import { plus, arrowRight } from "march/icons";

function ProjectBar(props: { create: () => Promise<void>; showAll: () => void }) {
  let $busy = false;
  let $wrap = false;
  const create = async () => {
    $busy = true;
    try { await props.create(); } finally { $busy = false; }
  };
  return <div class="toolbar">
    {/* main action: shows a spinner and blocks double clicks while the request runs */}
    <Button variant="primary" icon={plus} loading={$busy} on:click={create}>New project</Button>
    {/* a toggle: aria-pressed follows the signal */}
    <Button variant="ghost" pressed={$wrap} on:click={() => { $wrap = !$wrap; }}>Wrap lines</Button>
    {/* looks like a button, navigates like a link */}
    <Button href="/docs" iconEnd={arrowRight}>Read the docs</Button>
    <p>3 comments. <Button variant="link" on:click={props.showAll}>View all</Button></p>
  </div>;
}
```

## Erişilebilirlik ve klavye

Yerel bir `<button>` olduğu için odaklanabilir, Enter ve Boşluk ile çalışır, ekran okuyucu onu etiketiyle birlikte
"düğme" diye okur. Odak halkası yalnızca klavyeyle odaklanınca görünür. Yüklenirken `aria-busy`, `pressed` verilince
`aria-pressed` yazılır. `href` ile bir bağlantıdır (bağlantı diye okunur, Enter ile açılır). Etiket yalnızca bir
ikonsa IconButton kullan ya da `aria-label` ekle.

## Sık yapılan hatalar

- Sinyali bir kez okumak: `loading={$busy}` canlı kalır; `loading={$busy.peek()}` bir kez okunur, hiç güncellenmez.
- `href` verilmiş düğmenin `disabled` ya da `loading` ile duracağını sanmak: bağlantının devre dışı hâli yoktur, bu
  prop'lar orada yok sayılır. Kullanılmaması gereken sürece `href`'i kaldır (ya da düz Button çiz).
- `type="submit"` yazıp `onClick` içinde bir de `form.submit()` çağırmak: form iki kez gönderilir. Birini seç.
- Yan yana birden çok `primary` kullanmak: ana eylem öne çıkmaz olur. Diğerleri için `secondary` / `ghost` kullan.
- Varsayılanları değiştirmek için Button'ı kendi `SmallButton` bileşenine sarmak: bunun yerine `intercept(Button, …)`
  ya da `extend` kullan (çekirdek belgelerine bak).
