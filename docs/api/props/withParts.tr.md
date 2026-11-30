`withParts(parts, render)`, başka bir bileşenin *içinde* çizilen bileşenlere, o bileşenin prop iletmesine gerek
kalmadan prop verir. `m:parts`'ın derlendiği çağrı budur. Örneğin `<PostCard m:parts={{ Avatar: { size: "lg" } }} />`,
PostCard'ın `avatarSize` adlı bir prop'u olmasa bile onun çizdiği her `Avatar`'ı, ne kadar derinde olursa olsun, büyük
yapar.

## Ne zaman kullanılır

- Sahibi olmadığınız büyük bir bileşenin yapı taşlarını (her Avatar, her Button, bir Spinner) uygulamanın tek bir
  yerinde yeniden biçimlendirmek ya da ayarlamak: JSX'te **m:parts**, düz JS'te **withParts**.
- Kendi oluşturduğunuz tek bir bileşenin prop'ları: normal şekilde verin.
- Herhangi bir öğeye prop: `m:` prop'ları (`registerMProp`) öğenin kendisine uygulanır, içindeki parçalara değil.

## Nasıl çalışır

`parts`, bileşenden prop nesnesine bir `Map`'tir (`new Map([[Avatar, { size: "lg" }]])`; JSX'teki
`{ Avatar: { size: "lg" } }` biçimi buna derlenir) ya da bunu döndüren bir fonksiyondur (canlı olması için). `render`
alt ağacı çizen fonksiyondur; hemen çalışır ve içinde oluşan her şey kapsamdadır.

- Kapsamda, şimdi ya da sonradan (liste satırı, açılan bir dal) oluşturulan listedeki türden her bileşen prop'ları alır.
- Kapsam prop'ları üst bileşenin verdiklerinden **üstündür**. Kapsamlar iç içeyse en yakın olan kazanır; iç kapsamın
  listelemediği bileşenler için dıştakiler geçerli kalır.
- Prop'lar canlı kalır: bir parça için verilen sinyal her seferinde okunur, `parts` fonksiyonsa en son değeri kullanılır.
  `children` ve olay işleyicileri (`onClick`, `on:click`) bileşenlerce bir kez okunur, yani oluşturulurken sabitlenir.
- Yalnız `h()` / JSX ile oluşturulan bileşenlere ulaşır. Düz fonksiyon olarak çağrılan bileşene ulaşmaz.
- Kapsam, `render`'ın çizdiği şeyin kardeşlerine sızmaz: kendi sahibi (owner) vardır.

## Örnek

```tsx
import { withParts } from "march/props";
import { Avatar, Button } from "march/ui";
import { PostCard } from "./PostCard";

// in JSX: every Avatar and Button drawn inside PostCard, at any depth, gets these props
const a = <PostCard post={post} m:parts={{ Avatar: { size: "lg" }, Button: { variant: "ghost" } }} />;

// the same by hand
const b = withParts(new Map([[Avatar, { size: "lg" }], [Button, { variant: "ghost" }]]), () => PostCard({ post }));
```

## Sık yapılan hatalar

- Elle yazılan `Map`'te anahtar olarak bileşenin *adını* metin vermek: anahtar bileşen fonksiyonunun kendisidir.
- Üst bileşenin parçayı JSX / `h()` yerine doğrudan fonksiyon çağırarak çizmesi durumunda ulaşmasını beklemek.
- Çok fazla ezmek: parçalar üst bileşenin verdiklerinden üstün gelir; bu, bileşenin içindeki bilinçli bir seçimi gizleyebilir.
