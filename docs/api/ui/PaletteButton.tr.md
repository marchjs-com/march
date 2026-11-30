`PaletteButton`, arama alanına benzeyen bir düğmedir (solda büyüteç, sağda "Ctrl K" ya da "⌘K" kısayoluyla "Search…");
basılınca komut paletini açar. Paletin görünür giriş noktasıdır: çoğu kişi gizli bir kısayolu keşfetmez; bunu bir
başlığa ya da kenar çubuğuna koyarsın, kısayol da üzerinde bir ipucu olarak kalır.

## Ne zaman kullanılır

- Bir başlık ya da kenar çubuğu, paleti açan görünür bir "ara / her yere git" denetimine ihtiyaç duyuyor. Uygulamada bir
  kez çizilen tek bir `<CommandPalette />` ile eşle.
- Kompakt bir sürüm için `kbd={false}` kısayolu gizler; yalnızca simge isteniyorsa `openPalette()` çağıran bir
  `IconButton` daha uygundur.
- Yalnızca paleti açan sıradan bir düğme yetiyorsa `on:click={openPalette}` olan herhangi bir `Button` da olur;
  `PaletteButton` arama görünümünü, ipucunu ve önden yüklemeyi ekler.

## Nasıl çalışır

`m-pal-trigger` sınıflı yerel bir `<button type="button">` çizer. Basılınca `openPalette()` çağrılır (palet
çizmediysen varsayılan bir tane bağlanır). Üzerine gelmek ya da odak almak `preloadPalette()` çağırır; böylece
tıklama anında pencere kodu çoğunlukla zaten oradadır. İpucu kısayolu `Kbd` ile gösterir; süstür (`aria-hidden`) ve düğme
kombinasyonu `aria-keyshortcuts="Control+K Meta+K"` ile duyurur.

Etiket tek satırdır; uzun metin üç nokta ile kesilir ve `OverflowText` ile kayar.

## Prop'lar

- `label` — metin. Varsayılan "Search…" (çevrilir). Getter kabul eder.
- `shortcut` — ipucunda yazılan kısayol, örn. `"mod+k"` (varsayılan); platforma göre Ctrl K ya da ⌘K görünür. Yalnızca
  görünümü değiştirir: `<CommandPalette />`'in `shortcut` prop'uyla aynı değeri ver, yoksa ipucu yalan söyler.
- `icon` — etiketten önceki simge: varsayılan arama simgesi, hiç istemiyorsan `false`, ya da `march/icons`'tan bir simge
  nesnesi, metin ya da düğüm.
- `kbd` — `false` kısayol ipucunu gizler. Varsayılan `true`.
- `class` — düğmeye ek sınıflar.

## Örnek

```tsx
import { PaletteButton, CommandPalette, registerPages } from "march/ui";
import { command } from "march/icons";

registerPages([{ id: "settings", title: "Settings", href: "/settings", group: "Account" }]);

function Shell(props: { children: unknown }) {
  return <>
    <header class="topbar">
      <PaletteButton label="Search pages and actions…" />
      {/* a version with another icon and no shortcut hint, for a narrow bar */}
      <PaletteButton label="Go to…" icon={command} kbd={false} />
    </header>
    {props.children}
    {/* the dialog; rendered once for the whole app */}
    <CommandPalette placeholder="Search pages and actions…" />
  </>;
}
```

## Erişilebilirlik ve klavye

Gerçek bir düğmedir: Tab odaklar, Enter ya da Boşluk paleti açar. Erişilebilir adı etikettir; tuş ipucu ekran
okuyuculardan gizlenir ama `aria-keyshortcuts` kombinasyonu duyurur.

## Sık yapılan hatalar

- Burada `shortcut="mod+p"` yazıp paleti varsayılan `"mod+k"`'da bırakmak: ipucu hiçbir şey yapmayan bir tuşu gösterir.
- Hiç `<CommandPalette />` çizmeden kullanmak: yine çalışır (ilk basışta varsayılan bir palet bağlanır) ama `ask`,
  `labels` ve `commands` kullanılmaz.
