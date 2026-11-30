`createVirtual(options)`, aynı yükseklikteki satırlardan oluşan uzun bir liste üzerinde reaktif bir pencere kurar. Ona kaç
satır olduğunu, her birinin yüksekliğini ve görünen alanın yüksekliğini söylersiniz; hangi satırların çizileceğini ve alttaki
ve üstteki aralıkların yüksekliğini tutan bir `range` sinyali sağlar ve kapsayıcının kaydırma konumunu `onScroll` ile bildirdikçe günceller.
Yalnızca bu aralığı çizmek on binlerce satırlı tabloyu hafif tutar. `<Table>` sanal kipte bunu kullanır; içindeki saf
matematik `windowRange()`'dir.

## Ne zaman kullanılır

- Çok satırda da hızlı kalması gereken, sabit yükseklikli satırlardan özel liste ya da tablo: **createVirtual**.
- Sıradan `<Table>`: `virtual: true` ya da `"auto"` verin; tablo bunu kendisi kurar.
- Tek seferlik hesap ya da reaktif olmayan kullanım: `windowRange()`.
- Değişken yükseklikli satırlar ya da satır ve sütunlar üzerinde 2 boyutlu pencere: bu değil; tablo paketinin ızgarası
  (`DataGrid`).

## Parametreler

- `count` - geçerli satır sayısını döndüren fonksiyon. Reaktif okunur; satır eklemek aralığı oynatır.
- `rowHeight` - her satırın yüksekliği, px. Kesin olmalı.
- `height` - başlangıçtaki görünen yükseklik, px; kapsayıcı gerçek boyutunu bildirene dek kullanılır.
- `overscan` - görünenlerin ötesinde çizilen satırlar (varsayılan 6).

## Dönüş değeri

Bir nesne:

- `range()` - hesaplanmış `{ start, end, top, bottom }`. Yalnızca bu dört sayıdan biri değişince değişir; bu yüzden aynı
  pencere içindeki kaydırma yeniden çizim yaptırmaz.
- `scrollTop`, `viewport` - arkasındaki iki sinyal.
- `rowHeight` - geri verilir.
- `onScroll(el)` - kapsayıcının `scroll` olayından çağırın: `scrollTop`'u ve kapsayıcının `clientHeight`'ını saklar.

## Örnek

```tsx
import { For } from "march";
import { createVirtual } from "march/table";

const items = Array.from({ length: 50_000 }, (_, i) => `Item ${i}`);
const v = createVirtual({ count: () => items.length, rowHeight: 32, height: 320 });

export default () => (
  <div style="height: 320px; overflow: auto" on:scroll={(e) => v.onScroll(e.currentTarget)}>
    <div style={() => `height: ${v.range().top}px`} />
    <For each={() => items.slice(v.range().start, v.range().end)}>
      {(item) => <div style="height: 32px">{item()}</div>}
    </For>
    <div style={() => `height: ${v.range().bottom}px`} />
  </div>
);
```

## Sık yapılan hatalar

- `onScroll`'u çağırmamak: aralık hiç oynamaz. Onu çocuğa değil, kaydıran öğeye bağlayın.
- Gerçek satır yüksekliği olmayan `rowHeight` (kenarlık, dolgu): içerik kaydırma çubuğundan uzaklaşır.
- Sık yeniden kurulan bir yerde oluşturmak: liste başına bir kez, bileşen gövdesinde oluşturun.
