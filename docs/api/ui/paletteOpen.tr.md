`paletteOpen()`, komut paletinin açık olup olmadığını söyler. Paletin paylaşılan açık durumunu okur; bu yüzden bir etki,
türetilmiş değer ya da JSX bağlamasının içinde **reaktiftir**: palet açılıp kapandığında onu kullanan her şey güncellenir.

## Ne zaman kullanılır

- Palet açıkken bir şeyi gizlemek ya da değiştirmek (bir kısayolu durdurmak, sayfayı karartmak, bir zamanlayıcıyı
  durdurmak).
- Aç/kapa: `paletteOpen() ? closePalette() : openPalette()`.
- Pencere açıkken "Ara" düğmesini basılı göstermek.

## Dönüş değeri

`boolean`: palet penceresi açıkken `true`, değilse `false`. `openPalette()` çalışır çalışmaz (ya da kısayola basılınca)
`true` olur; pencerenin kodu ilk kez yükleniyor olsa bile.

## Örnek

```tsx
import { paletteOpen, openPalette, closePalette } from "march/ui";
import { Button } from "march/ui";

function SearchToggle() {
  // `paletteOpen()` is read inside JSX, so `pressed` follows it
  return <Button variant="ghost" pressed={paletteOpen()}
    on:click={() => (paletteOpen() ? closePalette() : openPalette())}>
    Search
  </Button>;
}

// Keep a global shortcut quiet while the palette owns the keyboard
window.addEventListener("keydown", (e) => {
  if (paletteOpen()) return;
  if (e.key === "g") goHome();
});
```

## Sık yapılan hatalar

- Reaktif olmayan bir yerde bir kez okuyup (`const open = paletteOpen();` bileşenin başında) değişmesini beklemek: orada
  değer bir anlık görüntüdür. JSX, etki ya da türetilmiş değer içinde oku.
- Paleti açmak için kullanmak: yalnızca bildirir. Açmak için `openPalette()` kullan.
