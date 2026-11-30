`derive(fn)`, store verisinden (ya da herhangi bir sinyalden) hesaplanan ve yalnızca okuduğu şeyler değişince yeniden
hesaplanan bir değer üretir. March'ın türetilmiş değeridir (computed); store modülüne uyan bir adla: "sepet toplamı sepet
kalemlerinden türetilir".

## Ne zaman kullanılır

- Store'dan hesaplanan ve birkaç yerde gösterilen bir sayı, liste ya da bayrak: bir kez `derive` edin, her yerde okuyun
  (`const total = derive(...)`, sonra `total()`).
- Yalnızca bir yerde kullanılan değer: ifadeyi JSX içine yazın; orada zaten ince taneli çalışır.
- Bir şey değişince yan etki (kaydet, logla, getir): bu bir etkidir (effect) ya da `on(store, path, fn)`; türetilmiş
  değer değil.
- Store'u reaktif olmayan koddan (dinleyici, analitik çağrısı) izlemek: `subscribe` ya da `on`.

## Nasıl çalışır

`derive(fn)` bir fonksiyon döndürür. İlk çağırdığınızda `fn` çalışır ve okuduğu her store yolu ile sinyal bağımlılık
olarak hatırlanır. Sonraki okumalar, bu bağımlılıklardan biri değişene kadar `fn`'yi yeniden çalıştırmadan saklanan
sonucu verir. Türetilmiş değeri okuyan bileşenler ya da etkiler güncellenir; yalnızca onlar. Store okumaları yol bazında
izlendiği için (`app.cart.items.length` dizinin uzunluğuna bağlıdır, `app.user.name`'e değil) ilgisiz yazmalar onu
etkilemez.

- `fn` saf bir hesaplama olmalı: içinde store'a yazmayın, yan etki üretmeyin.
- Sonuç önbelleğe alınır; iki bileşen okusa da `fn` okuyucu başına değil, değişiklik başına bir kez çalışır.
- Dönen değer salt okunur bir erişimcidir: çağırın, atama yapmayın.
- Tür: `derive<T>(fn: () => T): () => T`.

## Parametreler ve dönüş değeri

- `fn`: hesaplama. İçinde store değerlerini ve sinyalleri okuyun; bağımlılığı olurlar.
- `() => T` döndürür; türetilmiş erişimci.

## Örnek

```tsx
import { store, derive } from "march/store";

interface Item { id: number; name: string; price: number; qty: number }

const app = store({ cart: { items: [] as Item[] }, user: { name: "Ada" } });

// Recalculated only when an item, a price or a quantity changes, not when the user name does
const total = derive(() => app.cart.items.reduce((sum, it) => sum + it.price * it.qty, 0));
const count = derive(() => app.cart.items.length);

function CartBadge() {
  return (
    <p>
      {count()} ürün, toplam {total().toFixed(2)}
      <button on:click={() => app.cart.items.push({ id: Date.now(), name: "Çay", price: 4.5, qty: 1 })}>Çay ekle</button>
    </p>
  );
}
```

## Sık yapılan hatalar

- Çağırmayı unutmak: `total` bir fonksiyondur; `total()` yazın.
- `fn` içinde store'a yazmak: değeri kendi değişimine bağımlı yapar. Hesaplayın, değiştirmeyin.
- Bir store nesnesinin kopyasını düz bir değişkende tutup `fn` içinde onu okumak: okuma izlenmez; store üzerinden okuyun.
