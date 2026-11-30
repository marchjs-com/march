`isMac()` tek bir soruyu yanıtlar: bu bir Apple cihazı mı (macOS, iPhone, iPad), yani birincil değiştirici tuş `Ctrl`
yerine `⌘` mi? March bunu kısayollardaki `mod` tuşunu çözmek ve etiketlerde `⌘K` ile `Ctrl+K` arasında seçim yapmak için
kullanır.

## Ne zaman kullanılır

- Platformun birincil değiştirici tuşuna bağlı bir metin ya da simge seçmek ("⌘'ye basın…" ya da "Ctrl'ye basın…").
- Birincil değiştiriciyle bir işaretçi ya da klavye olayını kendin işlemek: `isMod(e)` Ctrl'yi ya da ⌘'yi basılı sayar;
  çoğu zaman `isMac`'e hiç gerek kalmaz.
- Bir kısayol göstermek: `isMac()`'i senin yerine çağıran `formatKey()` kullan.

## Nasıl çalışır

Tarayıcıda varsa `navigator.userAgentData.platform`, yoksa `navigator.platform` okunur ve metin `mac`, `iphone`, `ipad`,
`ipod` ile (büyük/küçük harfe bakmadan) denenir. `navigator` yoksa (sunucu, DOM'suz test) metin boştur ve sonuç `false`
olur. Hiçbir şey önbelleğe alınmaz: her çağrı platformu yeniden okur ve sonuç reaktif değildir.

## Dönüş değeri

Apple platformlarında `true`, başka her yerde `false`.

## Örnek

```tsx
import { isMac } from "march/ui";

function ModifierHint() {
  // shown once; the platform does not change while the page is open
  const mod = isMac() ? "⌘" : "Ctrl";
  return <p class="hint">Hold {mod} and click to select several rows.</p>;
}
```

## Sık yapılan hatalar

- Bir tuşa basılınca ne olacağına buna bakarak karar vermek: `e.ctrlKey || e.metaKey` (`isMod(e)`) ile işle; böylece
  harici klavyeler ve yeniden atanmış tuşlar da çalışır.
- Sunucuda çağırıp cevabı tarayıcıya taşımak: sunucuda sonuç her zaman `false`'tur.
