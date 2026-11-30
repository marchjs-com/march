`subscribe(node, fn)` bir store düğümündeki ya da altındaki her değişiklikte `fn`'yi çağırır; yol süzgeci yoktur.
Bileşenlerin dışında yaşayan kod (kaydetme, loglama, eşitleme) için "store'un bu kısmı değiştiğinde haber ver" kancasıdır.

## Ne zaman kullanılır

- Bir düğümün tamamındaki her değişiklik ilginizi çekiyorsa (sepet, form, ayarlar): **subscribe**.
- Yalnızca tek bir yol ya da her kullanıcının adı gibi bir desen: `on(node, "path", fn)`.
- Bir bileşende veri göstermek: store'u JSX içinde okuyun; March sizin için izler.
- localStorage'a kaydetmek ya da geri al/yinele: `persist` ve `history` zaten `subscribe` üzerine kuruludur.

## Nasıl çalışır

`node` store ya da onun iç içe herhangi bir nesnesi ya da dizisidir (`app`, `app.cart`, `app.cart.items`). `subscribe`
`fn`'yi kaydeder ve onu kaldıran bir fonksiyon döndürür.

`fn` her yazmadan sonra **eşzamanlı** olarak bir olayla çağrılır:

- Tek bir değişiklik için `{ path, op, value?, old?, args? }`: `path` store kökünden tam noktalı yoldur
  (`"cart.items.2.qty"`), `op` `"set"`, `"delete"` ya da bir dizi işlemidir (`"push"`, `"splice"`, …), `value` / `old`
  yeni ve önceki değerdir.
- Birkaç yazma `batch(() => { … })` içinde yapılmışsa `{ path, op: "batch", changes }`: toplu işlemden sonra tek olay,
  bu düğümü ilgilendiren tüm değişiklikleri sırayla taşır.

Düğümün bir **atası** değiştirilince de tetiklenir (`app.cart = {...}` ataması `app.cart.items` dinleyicisini haberdar
eder), çünkü düğümün içeriği değişmiştir. Dinleyici hata fırlatırsa hata eşzamansız olarak yeniden fırlatılır; diğer
dinleyiciler etkilenmez. Öncekiyle aynı değeri yazan bir yazma olay üretmez.

Dinleyiciler bir bileşene bağlı değildir; dönen fonksiyonla kendiniz kaldırın.

## Parametreler ve dönüş değeri

- `node`: bir store düğümü. Bir store'a ait olmayan düz nesne `TypeError` fırlatır.
- `fn`: `(event: StoreEvent) => void`.
- `() => void` döndürür; aboneliği iptal eder.

## Örnek

```tsx
import { store, subscribe } from "march/store";
import { onCleanup } from "march";

const app = store({ cart: { items: [] as { sku: string; qty: number }[] }, theme: "light" });

function CartAnalytics() {
  // Hears pushes, quantity edits and removals under app.cart, but not theme changes
  const off = subscribe(app.cart, (e) => {
    if (e.op === "batch") console.log("cart changed", e.changes.length, "times");
    else console.log("cart", e.op, e.path);
  });
  onCleanup(off);

  return <button on:click={() => app.cart.items.push({ sku: "tea", qty: 1 })}>Ekle</button>;
}
```

## Sık yapılan hatalar

- Bir bileşende aboneliği iptal etmeyi unutmak: bileşen gittikten sonra dinleyici çalışmaya devam eder.
- Dinleyicinin içinde aynı düğümü değiştirmek: kendini tetikler; korumalı yazın ya da `batch` kullanın.
- Olayın tüm durumu taşımasını beklemek: olay değişikliği tarif eder; güncel durum için store'u okuyun (ya da `snapshot`
  kullanın).
