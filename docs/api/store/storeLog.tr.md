`storeLog(node)` bir store'un yakın zamandaki değişiklik geçmişini dizi olarak döndürür: hangi yola, hangi işlemle yazıldı,
yeni ve eski değer neydi. "Bunu kim, ne zaman değiştirdi?" sorusunu yanıtlayan bir hata ayıklama aracıdır ve yalnızca
geliştirme kipinde vardır.

## Ne zaman kullanılır

- Bir değerin beklenmedik biçimde neden değiştiğini ya da yazmaların hangi sırayla olduğunu bulmak: konsolda
  `storeLog(app)` okuyun.
- Bir hata ayıklama paneli ya da bir kullanıcı eyleminin hangi değişikliklere yol açtığını doğrulayan bir test.
- Üretim kodunda değişikliklere tepki vermek: `subscribe` ya da `on`; günlük bir üretim API'si değildir ve orada boştur.
- Geri al/yinele: `history`.

## Nasıl çalışır

Bir store geliştirme kipinde oluşturulduğunda (March'ın DEV bayrağı açık ve `__MARCH_DEV__` `false` değil) kökü bir günlük
tutar. Store'un ürettiği her değişiklik olayı, dinleyen olsun olmasın, sırayla günlüğe de eklenir. Günlük 2000 kayda
ulaşınca en eskiler kesilir ve yaklaşık son 1000 kalır. Üretim derlemelerinde store'un günlüğü yoktur ve `storeLog` boş
dizi döndürür.

Her kayıt bir `Change`'dir: `{ path, op, value?, old?, args? }`.

- `path`: store kökünden tam noktalı yol, örneğin `"cart.items.2.qty"`.
- `op`: `"set"`, `"delete"` ya da bir dizi işlemi (`"push"`, `"splice"`, `"sort"`…).
- `value` / `old`: yeni ve önceki değer (dizi işlemlerinde `value` eklenen öğeler ya da sonuçtur).
- `batch(…)` içindeki yazmalar tek bir toplu kayıt olarak değil, tek tek değişiklikler olarak günlüğe yazılır.

Günlük tüm store'a aittir: `app` ya da `app.cart` vermek aynı günlüğü, kökten başlayan yollarla döndürür. Dönen dizi canlı
günlüktür ve `readonly Change[]` olarak türlenir: sabit bir liste saklamak isterseniz kopyalayın
(`[...storeLog(app)]`), değiştirmeyin. Bir store'a ait olmayan düz nesne `TypeError` fırlatır.

## Parametreler ve dönüş değeri

- `node`: bir store ya da onun iç içe bir düğümü.
- `readonly Change[]` döndürür.

## Örnek

```tsx
import { store, storeLog } from "march/store";

const app = store({ cart: { items: [] as { sku: string; qty: number }[] }, theme: "light" });

function DebugPanel() {
  const show = () => {
    // The last ten changes, newest last
    console.table(storeLog(app).slice(-10).map((c) => ({ path: c.path, op: c.op, value: JSON.stringify(c.value) })));
  };
  return (
    <div>
      <button on:click={() => app.cart.items.push({ sku: "tea", qty: 1 })}>Ekle</button>
      <button on:click={() => { app.theme = "dark"; }}>Koyu</button>
      <button on:click={show}>Değişiklikleri yaz</button>
    </div>
  );
}
```

## Sık yapılan hatalar

- Üretim mantığında kullanmak: orada boştur.
- Reaktif olmasını beklemek: okumak sizi abone etmez; haberdar olmak için `subscribe` kullanın.
- Dönen diziyi çok sayıda değişiklik boyunca tutup sabit kalmasını beklemek: canlı günlüktür ve kırpılabilir.
