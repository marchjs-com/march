`store(initial)`, düz bir nesneyi ya da diziyi, alışık olduğun gibi kullanacağın **tepkisel bir nesneye** çevirir:
`cart.total` okur, `cart.total = 5` atar, `cart.items.push(x)` çağırırsın. March her özelliği ayrı ayrı izler; bu yüzden
`cart.items[2].qty` okuyan bir bağlama yalnızca o tek alan değişince yeniden çalışır. Kayıt ya da liste biçimli durum
(form, sepet, belge) için doğru araçtır; her düzenlemede her şeyi uyandıracak, tümünü tutan tek bir sinyalin yerine geçer.

## Ne zaman kullanılır

- Birbirinden bağımsız değişen çok sayıda alanı olan iç içe durum: ayarlar nesnesi, tablo satırları, taslak.
- Yerinde düzenlemek istediğin (`push`, `splice`, `sort`) ve ince taneli güncelleme isteyen diziler.
- Arayüz dışından gözlemlemek istediğin durum: `subscribe`, `on`, `history` (geri al/yinele), `persist` ve `snapshot`
  store düğümlerinde çalışır.
- Tek basit değer (sayaç, bayrak): `let $x = 0` / `signal`.
- Sınıf örnekleri, Map, Set, Date, DOM düğümleri sarılmaz; bunları sinyalde tut ya da değerin tamamını değiştir.

## Nasıl çalışır

`store`, nesneyi bir `Proxy` ile sarar. Verdiğin **nesnenin kendisini kullanır** (proxy ona yazar, kopyalamaz); bu yüzden
başka referansını tutma, yalnızca store üzerinden değiştir. İç içe düz nesneler ve diziler ilk okunduklarında tembelce
sarılır ve kök store'un değişiklik kaydını paylaşır.

- **Okuma:** bir bağlama, `computed` ya da `effect` içinde `s.a.b` okumak tam olarak yoldaki özelliklere (`a`, sonra
  `b`) abone eder. Dolaşmak (`for…in`, `Object.keys`, `map`, `length`) düğümün *biçimine* abone eder: anahtar eklenir ya da
  silinirse, dizinin uzunluğu ya da sırası değişirse yeniden çalışır.
- **Yazma:** `s.a.b = v` yalnızca `b`'nin gözlemcilerini günceller. Aynı değeri (`===`) atamak hiçbir şey yapmaz. Dizi
  yöntemleri (`push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, `fill`, `copyWithin`) tek toplu iş olarak
  çalışır ve bir kez haber verir. `delete s.x` çalışır ve haber verir.
- **Yazdığın değerler** ham saklanır: bir store düğümünü başka yere atarsan düz nesne tutulur.
- **Olaylar:** her değişiklik ayrıca `subscribe(node, fn)` / `on(node, "yol.*", fn)` dinleyicilerine
  `{ path, op, value, old }` olarak bildirilir; `batch` içinde bittikten sonra birlikte gelir.
- Yalnızca düz nesneler ve diziler sarılır; diğerleri olduğu gibi saklanır ve döner, *içlerindeki* değişiklikler
  (`Map.set`) görülmez.
- Geliştirme sürümünde son 1000 değişikliğin kaydı tutulur (`storeLog`).

## Parametreler

- `initial` (`T extends object`): düz nesne (`{}` ya da `Object.create(null)`) veya dizi. Başka şey (sınıf örneği,
  sayı) `TypeError` fırlatır.

## Dönüş değeri

Aynı tipli tepkisel proxy, `T`. TypeScript özgün tipini görür; öğrenilecek yeni bir şey yoktur.

## Örnek

```tsx
import { store, patch, For } from "march";

const cart = store({
  coupon: "",
  items: [{ id: 1, name: "Tea", qty: 1 }],
});

function Cart() {
  return <section>
    <p>{cart.items.length} items</p>
    <For each={cart.items} key="id">
      {(item) => (
        <div>
          {item().name}
          <button on:click={() => { cart.items.find((i) => i.id === item().id)!.qty++; }}>+</button>
        </div>
      )}
    </For>
    <button on:click={() => cart.items.push({ id: Date.now(), name: "Cake", qty: 1 })}>Add cake</button>
    <button on:click={() => patch(cart, { coupon: "SPRING" })}>Coupon</button>
  </section>;
}
```

## Sık yapılan hatalar

- Özgün nesneyi tutup onu düzenlemek: `const raw = { n: 0 }; const s = store(raw); raw.n = 1` veriyi değiştirir ama kimseye
  haber vermez. Her zaman `s` üzerinden yaz.
- Erken parçalamak (`const { qty } = cart.items[0]`) sayıyı kopyalar; `cart.items[0].qty`'yi gösterildiği yerde oku.
- Store değişkeninin tamamını değiştirmek (`cart = store(...)`): bağlamalar eskisini izlemeye devam eder. Alanlarını
  değiştir ya da `patch` kullan.
- İçine `Map`, `Set` ya da sınıf örneği koyup onu değiştirmek: bildirim gitmez. Yenisiyle değiştir.
