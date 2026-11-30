`openPalette()`, komut paletini (Ctrl/⌘+K arama penceresi) koddan açar. Yerleşik kısayol ya da `PaletteButton` dışındaki
her denetimin arkasında kullan: bir menü öğesi, bir araç çubuğu simgesi, mobil başlıktaki bir "Ara" bağlantısı ya da
`/` gibi kendi klavye kısayolun.

## Nasıl çalışır

Paletin açık durumu tek, paylaşılan bir sinyaldir. `openPalette()` onu `true` yapar. Uygulama hiç `<CommandPalette />`
çizmediyse `openPalette()` önce sayfaya varsayılan bir palet (`ask` yok, varsayılan metinler) bağlar; böylece çağrı her
zaman bir şey yapar. Uygulama bir tane çizmişse, o açılır ve kendi prop'larını kullanır.

Pencerenin kodu ilk açılışta yüklenir; bu yüzden ilk çağrıda pencere birazdan görünebilir. Gecikmeyi önlemek için
`preloadPalette()`'i daha önce (üzerine gelince, boştayken) çağır. Palet her açıldığında boş bir aramayla başlar.

## Dönüş değeri

Yok (`void`). Kapatmak için `closePalette()`, açık olup olmadığını öğrenmek için `paletteOpen()` kullan.

## Örnek

```tsx
import { openPalette, preloadPalette, registerCommands } from "march/ui";
import { Button } from "march/ui";

registerCommands([{ id: "doc.new", title: "New document", group: "Document", run: () => createDocument() }]);

function Header() {
  return <header>
    {/* Fetch the dialog when the pointer arrives, open it on click */}
    <Button variant="ghost" onPointerEnter={() => void preloadPalette()} on:click={openPalette}>
      Search…
    </Button>
  </header>;
}
```

## Sık yapılan hatalar

- Sayfada `<body>` yokken çağırmak: varsayılan palet yalnızca `document.body` varsa bağlanır.
- Aç/kapa davranışı beklemek: yalnızca açar. Aç/kapa için `paletteOpen() ? closePalette() : openPalette()` yaz.
- Kendi `<CommandPalette shortcut={false} />`'in henüz çizilmemişken çağırmak: ikinci, varsayılan bir palet bağlanır.
  Bileşeni uygulama kökünde bir kez çiz.
