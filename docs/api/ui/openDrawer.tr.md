`openDrawer(render, options)` koddan bir yan panel açar ve sonucunu bir `Promise` ile verir; sözleşme `openDialog()` ile
aynıdır: `render(close)` içeriği kurar, `close(value)` sözü çözer, vazgeçmek `dismissValue` ile çözer. Panel bir
`<Drawer>`'dır: bir kenardan kayarak gelir, o kenara doğru sürüklenince kapanır ve sayfadan ayrılmadan önce kayarak
çıkar.

## Ne zaman kullanılır

- Bir işleyiciden açılan ve sonucunu geri almak istediğin yan panel (müşteri seç, ayrıntıları düzenleyip kaydedilen
  kaydı döndür, mobilde eylem sayfası): **openDrawer()**.
- Sayfa durumunun parçası olan ya da `snapPoints`, `modal={false}` veya özel `handle` gereken çekmece: `open` sinyaliyle
  **`<Drawer>`** çiz (openDrawer yalnızca aşağıdaki seçenekleri geçirir).
- Aynı sözleşmeyle ortada duran pencere: **openDialog()**.

## Nasıl çalışır

`openDrawer(render, opts)`, `openDialog(render, { ...opts, kind: "drawer" })` demektir. Drawer modülü ilk çekmece
açılırken dinamik bir `import()` ile yüklenir; hiç çekmece açmayan sayfalar onun hareket kodunu indirmez. İçeriğin
sahibi yeni bir reaktif köktür; `close(value)`'dan sonra çekmece kayarak çıkar ve panel belgeden ayrılınca kök
temizlenir. `target` başka bir şey demedikçe çağıranın en yakın `<OverlayScope>`'unda (yoksa sayfada) açılır.

## Parametreler

- `render(close)` — içeriği döndürür; `close(value)` bitirir.
- `options` — `openDialog()` seçeneklerinden bir Drawer'ın kullandıkları:
  - `side` — `"end"` (varsayılan), `"start"`, `"top"`, `"bottom"`; `"left"` / `"right"` start / end'in eş adlarıdır ve
    sağdan sola düzende aynalanır.
  - `size` — `"sm"`, `"md"` (varsayılan), `"lg"`, `"full"`: yan panelin genişliği, üst / alt panelin en büyük yüksekliği.
  - `title`, `footer(close)`, `dismissable`, `dismissValue`, `closeButton`, `closeLabel`, `class`, `target`.
  - `motion` — `"none"` hemen görünüp gitmesini sağlar; diğer her değer kaydırır.

## Dönüş değeri

`Promise<T | undefined>` (`dismissValue` ile `Promise<T>`).

## Örnek

```tsx
import { openDrawer, Button } from "march/ui";

type Share = "link" | "email" | "embed";

async function shareSheet(): Promise<Share | null> {
  // a bottom action sheet on phones: drag down or tap the scrim to dismiss (null)
  return openDrawer<Share | null>((close) =>
    <div class="share-actions">
      <Button block on:click={() => close("link")}>Copy link</Button>
      <Button block on:click={() => close("email")}>Send by e-mail</Button>
      <Button block on:click={() => close("embed")}>Embed code</Button>
    </div>,
    { side: "bottom", title: "Share", dismissValue: null },
  );
}
```

## Sık yapılan hatalar

- `snapPoints` ya da `modal: false` vermek: openDrawer bunları yok sayar. Bunlar için `<Drawer>` kullan.
- `motion: "fade"` ya da `"rise"` beklemek: çekmece her zaman kayar; yalnızca `"none"` bunu değiştirir.
