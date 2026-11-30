`openSheet(render, options, scope)`, Drawer modülü yüklendikten sonra `openDrawer()` ve `openDialog({ kind: "drawer" })`
çağrılarının çalıştırdığı iç işlevdir. `openDialog()` ile aynı söz verme sözleşmesiyle tek bir `<Drawer>` açar. Yalnızca
pencere modülü ona tembel bir `import()` ile ulaşabilsin diye Drawer modülünden dışa açılmıştır; uygulama kodunda onun
yerine **`openDrawer()`** çağır: kapsamı senin için seçer ve Drawer kodunu ilk yüklemenin dışında tutar.

## Nasıl çalışır

`true` değerli bir `open` sinyali tutan yeni bir reaktif kök oluşturur ve `DialogOptions`'tan eşlenen seçeneklerle bir
Drawer çizer: `side`, `size`, `title`, `footer(close)`, `dismissable`, `class`, `closeButton`, `closeLabel` ve
`motion` (`"none"` kaymayı kapatır; diğer her değer kaydırır). Drawer'ın kendi seçenekleri (`snapPoints`, `snap`,
`onSnap`, `modal`, `dragToClose`, `handle`, `handleLabel`) değiştirilmeden geçirilir. İçerik, panel kurulurken `render(close)` ile oluşur.
`close(value)` `open`'ı `false` yapar ve sözü hemen çözer; ardından çekmece kayarak çıkar, panel belgeden ayrıldıktan
sonra bir mikro görevde kök temizlenir. Escape, örtü, × ve kenarı geçen bir sürükleme `dismissValue` ile çözer.

## Parametreler

- `render(close)` — içeriği döndürür.
- `options` — bir `DialogOptions` nesnesi (bkz. `openDialog()`).
- `scope` — açılacağı kapsam öğesi ya da tüm sayfa için `null`. `openDrawer()` buraya çağıranın en yakın
  `<OverlayScope>`'unu verir.

## Dönüş değeri

`Promise<unknown>`: `close`'a verilen değer ya da `dismissValue`.

## Örnek

```tsx
import { openDrawer, Button } from "march/ui";

// app code: use openDrawer, which loads the Drawer module and calls openSheet for you
const tag = await openDrawer<string>((close) =>
  <div class="tags">
    <Button block on:click={() => close("bug")}>Bug</Button>
    <Button block on:click={() => close("feature")}>Feature</Button>
  </div>,
  { side: "end", size: "sm", title: "Add a tag" },
);
```

## Sık yapılan hatalar

- Tembel yüklemeyi atlamak için `openSheet`'i doğrudan içe aktarmak: Drawer kodu ilk yüklemeye girer ve kapsamı
  kendin bulman gerekir. `openDrawer()` çağır.
