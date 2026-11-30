`on(node, path, fn)` bir store'un belirli bir yolundaki (`"cart.items"` gibi) ya da joker karakterlerle tanımlanan bir yol
ailesindeki (`"users.*.name"` gibi) değişiklikleri dinler. Yol store'un türüne göre denetlenir; yazım hatası derleme
hatasıdır.

## Ne zaman kullanılır

- Store'un bir parçasına düz koddan tepki vermek (sunucuya kaydet, analitik gönder, ses çal): **on**.
- Yol süzgeci olmadan bir düğümün altındaki her şeyi dinlemek: `subscribe`.
- Store verisini arayüzde göstermek: JSX içinde okuyun; dinleyici gerekmez.
- Store'dan hesaplanan bir değer: `derive`.

## Nasıl çalışır

`on(node, path, fn)` bir abonelik iptal fonksiyonu döndürür. `node` store ya da onun iç içe herhangi bir nesnesi ya da
dizisidir; `path` **`node`'a göre göreli** ve noktalarla yazılır: `"items"`, `"user.name"`, `"items.0.qty"`. Jokerler:

- `"*"` tek bir parçayla eşleşir: `"users.*.name"` her kullanıcının `name`'idir (dizi indeksi ya da nesne anahtarı).
- `"**"` o noktanın altındaki her şeyle eşleşir: `"logs.**"`.

Değişen yol deseninin üstünde, altında ya da kendisiyse dinleyici haberdar olur: `"cart.items"`, `cart.items.3.qty`
(içeride) ve `cart`'ın bütünüyle değiştirilmesi (bir ata) için çağrılır. Yazmanın hemen ardından **eşzamanlı** çağrılır.

`fn` bir olay alır: `{ path, op, value?, old?, args? }`.

- `path`: değişikliğin store kökünden tam noktalı yolu.
- `op`: `"set"`, `"delete"` ya da bir dizi işlemi (`"push"`, `"pop"`, `"shift"`, `"unshift"`, `"splice"`, `"sort"`,
  `"reverse"`, `"fill"`, `"copyWithin"`).
- `value` ve `old`: yeni ve önceki değer (`push` ve `unshift` için `value` eklenen öğeler, `old` önceki uzunluktur).
  Türlü yolla `value` o yoldaki türe sahip olur.
- `batch(() => { … })` içinde değişiklikler toplanır ve toplu işlemden sonra **tek** olay olarak iletilir:
  `{ op: "batch", path, changes: Change[] }`; birden çok değişiklik içeren bir toplu işlem, yalnız biri yolunuzla
  eşleşse bile hep bu biçimde gelir.

`fn` hata fırlatırsa hata bir mikro görevde yeniden fırlatılır; diğer dinleyiciler çalışmaya devam eder. Dönen fonksiyon
dinleyiciyi kaldırır; iki kez çağırmak zararsızdır. Dinleyiciler bileşenle birlikte otomatik kaldırılmaz; `onCleanup`
içinde aboneliği iptal edin.

## Parametreler ve dönüş değeri

- `node`: bir store düğümü (düz nesne `TypeError` ile reddedilir).
- `path`: isteğe bağlı `*` / `**` içeren noktalı yol; düğüme göre türlüdür.
- `fn(event)`: dinleyici.
- `() => void` döndürür.

## Örnek

```tsx
import { store, on } from "march/store";
import { onCleanup } from "march";

const app = store({ cart: { items: [] as { id: number; qty: number }[] }, users: {} as Record<string, { name: string }> });

function CartSync() {
  // Send the cart to the server whenever a line is added, removed or changed
  const off = on(app, "cart.items", (e) => {
    navigator.sendBeacon?.("/api/cart", JSON.stringify({ op: e.op, path: e.path }));
  });
  // Any user's name, whatever the key
  const off2 = on(app, "users.*.name", (e) => console.log("renamed", e.path, e.value));
  onCleanup(() => { off(); off2(); });
  return <p>Sepet eşitlendi</p>;
}
```

## Sık yapılan hatalar

- `node` iç içe bir düğümken kökten göreli yol yazmak: yol `node`'a göredir.
- Aboneliği iptal etmemek: dinleyici store kadar yaşar.
- `fn` içinde her tuş vuruşunda ağır iş yapmak: yazmaları `batch` ile sarın ya da dinleyicide geciktirin.
- Düz nesne vermek: `on`'un ihtiyaç duyduğu üst veri yalnızca store düğümlerinde vardır.
