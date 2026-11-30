`untrack(fn)` `fn`'i hemen çalıştırır ve sonucunu döndürür; ama `fn` içinde okunan sinyaller çevrede çalışan şeyin
bağımlılığı **olmaz**. Bir bağlama, `computed` ya da `effect`, bir değere yalnızca bir kez bakmak istiyor ve o değer her
değiştiğinde yeniden çalışma sözü vermek istemiyorsa kullanılır.

## Ne zaman kullanılır

- Bir `effect`, `$query` değişince yeniden çalışmalı; ama güncel `$page`'i de bilmesi gerekiyor ve sayfa değişince
  yeniden çalışmamalı: `$page`'i `untrack` içinde oku.
- Reaktif bir bağlamın içinden, içeride sinyal okuyan bir fonksiyonu (günlükçü, yardımcı) çağırırken; onun okumalarının
  bağımlılıklarına karışmasını istemiyorsan.
- Tek bir okuma için `$x.peek()` daha kısadır. Okuyan kod senin değilse ya da birkaç sinyal okuyorsa `untrack` kullan.
- Olay işleyicisi ya da düz değişken hiç izleme yapmaz; onlara gerek yok.

## Nasıl çalışır

March tek bir "güncel dinleyici" tutar: çalışmakta olan bağlama, computed ya da effect. Okunan her sinyal bu dinleyiciyi
abone yapar. `untrack`, `fn` çalışırken dinleyiciyi *hiçbiri* yapar ve sonra geri koyar (`fn` hata fırlatsa bile).
**Sahip** değişmez: `fn` içinde `onCleanup` ile kaydedilen temizlikler ve orada yaratılan bileşenler yine çevredeki
sahibe aittir ve onunla birlikte atılır. Bileşen gövdeleri ve `<If>` / `<For>` gövdeleri zaten izlemesiz çalışır; bu
yüzden JSX'te nadiren gerekir.

## Parametreler

- `fn` (`() => T`): çalıştırılacak fonksiyon. Eşzamanlı olarak, bir kez, argümansız çağrılır.

## Dönüş değeri

`fn`'in döndürdüğü her şey.

## Örnek

```tsx
import { effect, untrack, signal } from "march";

const $query = signal("");
const $page = signal(1);

// re-runs when the query changes; reading the page does not subscribe
effect(() => {
  const q = $query();
  const page = untrack(() => $page());
  console.log(`search "${q}" on page ${page}`);
});

$page.set(2);        // nothing logged: the effect does not depend on $page
$query.set("march"); // logs: search "march" on page 2
```

## Sık yapılan hatalar

- Canlı olmasını *istediğin* şeyi sarmak: metin bağlamasında `untrack(() => $count())` hiç güncellenmez.
- İşi ertelemesini ya da toplu yapmasını beklemek: `fn` hemen çalışır; yazmaları gruplamak için `batch` kullan.
- Sahipliği ayırmasını beklemek: içeride yaratılan temizlikler ve bileşenler yine dış sahiple atılır; bağımsız ömür için
  `createRoot` kullan.
