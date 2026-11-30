`dismiss(el, options)` kullanıcı dışarıya bastığında ya da Escape'e vurduğunda hafif bir şeyi kapatır. Menüler, açılır
pencereler, seçiciler ve ayrıntı panelleri bu iki kurala ihtiyaç duyar ve her biri kendi kodunu yazardı; `dismiss` tek evdir.
Hiçbir şeyi gizlemez: kullanıcının onun gitmesini istediğini `onDismiss` ile yalnızca bildirir, kapatmak sana düşer.

## Ne zaman kullanılır

- Dışarı tıklamada ya da Escape'te kapanması gereken açılır pencere, menü, tarih seçici ya da yüzen panel: **dismiss**.
- Sayfayı engelleyen ve odağı hapseden modal pencere: bunu zaten yapan `Dialog` bileşeni.
- Kapatan bir kaydırma ya da düğme: bunları kendin yönet; `dismiss` yalnızca dış basışlar ve Escape içindir.

## Nasıl çalışır

`el` "içeride" sayılan elemandır: bir eleman, birini döndüren işlev (henüz yokken ya da değişirken yararlı) ya da yalnızca
`inside` listesi önemliyse `null`. `inside` daha fazla eleman ya da onları döndüren işlev ekler: paneli açan düğme ya da
sayfada başka yerde çizilen panel (portal). Hedefi `el`'in ya da bunların içinde olan basış hiçbir şey yapmaz.

Belgeyi capture aşamasında dinler. Dışarıdaki basış (varsayılan `pointerdown`, yani odak taşınmadan önce çalışır;
`on: "click"` ile tıklamayı bekler, bu da yalnızca kaydıran bir dokunmayı geçirir) `onDismiss("outside", event)`'i çağırır.
Escape `onDismiss("escape", event)`'i çağırır ve tuşu durdurur, varsayılanını engeller; bu önce çalıştığı için en içteki açık şey,
altındaki pencere tuşu görmeden kapanır. Birkaç `dismiss` yüzeyi açıkken tek Escape yalnızca en yenisine ulaşır; sıradaki
Escape bir alttakini kapatır. Escape'i yok saymak için `escape: false` ver (o yüzey sıraya katılmaz). Neden `"escape"` ise odağı tetikleyiciye
kendin geri ver.

Dinlemeyi durduran bir işlev döndürür. Bileşen içinde sahiple birlikte de durur; işlevi yalnızca erken durdurmak için çağırırsın,
örneğin panel kapanınca.

## Örnek

```tsx
import { dismiss } from "march/behaviors/dismiss";
import { effect } from "march";

export function Menu() {
  let $open = false;
  let trigger: HTMLElement | undefined;
  let panel: HTMLElement | undefined;

  // listen only while the panel is open
  effect(() => {
    if (!$open) return;
    // the listener belongs to this effect and stops when it runs again (the panel closes)
    dismiss(() => panel, {
      inside: [trigger], // pressing the trigger toggles; it must not count as outside
      onDismiss: (reason) => {
        $open = false;
        if (reason === "escape") trigger?.focus();
      },
    });
  });

  return (
    <>
      <button ref={(el) => (trigger = el)} on:click={() => ($open = !$open)}>Menü</button>
      <If when={$open}><ul ref={(el) => (panel = el)}>…</ul></If>
    </>
  );
}
```

## Sık yapılan hatalar

- Tetikleyiciyi `inside`'a koymamak: basış paneli `pointerdown`'da kapatır ve tıklama onu yeniden açar.
- Panel kapalıyken `dismiss`'i başlatmak: sayfadaki her basış `onDismiss`'i çağırır; panel açılınca başlat.
- Tek Escape'in açık her paneli kapatmasını beklemek: yalnızca en yenisini kapatır; sıradaki için yeniden bas. `dismiss`'i panel açılınca başlat, kapanınca durdur; böylece sıra ekrandakiyle aynı olur.
