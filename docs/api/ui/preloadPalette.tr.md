`preloadPalette()`, komut paletinin pencere kodunu önceden indirir. İlk sayfa yüklemesi küçük kalsın diye
`<CommandPalette />` yalnızca küçük bir kabuk (kısayol ve açık durumu) getirir; arama, sıralama ve pencere ayrı bir
parça olarak, palet ilk kez açılırken indirilir. Önden yükleme bu parçayı daha erken getirir; böylece kişi sonunda
Ctrl+K'ye bastığında pencere hemen görünür.

`PaletteButton` işaretçi üzerine gelince ya da düğme odak alınca bunu zaten çağırır. Kendi tetikleyicin için ya da
açılıştan sonraki boş bir anda kendin çağır.

## Dönüş değeri

Görünüm işlevinin (pencerenin bileşeni) bir `Promise`'i. Genellikle yok sayılır: `void preloadPalette()`. Aynı söz her
çağrıda yeniden kullanılır; tekrar tekrar çağırmanın maliyeti yoktur. İndirme başarısız olursa söz reddedilir ve bir
sonraki çağrı yeniden dener.

## Örnek

```tsx
import { preloadPalette, openPalette } from "march/ui";

// Warm it up when the browser is idle after the first paint
const idle = (globalThis as any).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 2000));
idle(() => { void preloadPalette(); });

function SearchIcon() {
  // Also warm it up on the first hint that the person is about to use it
  return <button onPointerEnter={() => void preloadPalette()} onFocus={() => void preloadPalette()}
    on:click={openPalette}>Search</button>;
}
```

## Sık yapılan hatalar

- Paleti açmak için bir tıklama işleyicisinde onu beklemek: yüklemeyi `openPalette()` kendisi yapar; yalnızca görünüm
  işlevine ihtiyacın varsa bekle.
- Yavaş bağlantıda her ziyaretçi için önden yüklemek: parça yalnızca paleti açanlara yarar. Açılışta koşulsuz
  çağırmak yerine üzerine gelme / odak ya da boşta kalma anını tercih et.
