`_cp(Comp, props)` bir derleyici çıktı hedefidir: `<Card title={$name} on:save={save}>child</Card>` gibi sıradan bir JSX
etiketi için bileşen oluşturur. Normal yol budur; `_c` yalnızca yayma (spread) ve tip denetiminde kullanılır. `_cp`'yi siz
yazmazsınız: JSX yazarsınız.

## Ne zaman kullanılır

Elle asla. JSX yazın. Düz koddan bileşen oluşturmak için `h(Comp, props, ...children)` kullanın.

## Nasıl çalışır

`_c` ile fark, işin nerede yapıldığıdır. `_cp` için derleyici prop nesnesini bileşenin okuyacağı biçimde zaten yazmıştır;
bu yüzden çalışma anında hiçbir şey kopyalanmaz ya da dönüştürülmez:

```js
// <Card title={$name} on:save={save}>Hi {$n}</Card> kabaca şuna derlenir:
_cp(Card, {
  get title() { return $name(); },         // canlı prop bir getter'dır
  "on:save": save,                         // olaylar düz fonksiyon kalır
  get children() { return ["Hi ", () => $n()]; },  // alt öğeler de getter'dır
});
```

Getter, bileşenin `props.title`'a her dokunuşunda güncel değeri okuması demektir. Bileşen bunu bir etkinin ya da metin
parçasının içinde okuyorsa o parça `$name`'e bağlanır ve tek başına güncellenir. Derleyici `get` üyelerini ve `bind:`
çiftlerini (`get value()` ile `setValue`) doğrudan ürettiği için `_cp`, `_c`'nin yaptığı kopyalamayı atlar; kod daha küçük
ve hızlı olur.

Sonra `_cp` bileşeni bir kez, izleme dışında, geçerli sahip altında çağırır (sahip yoksa yeni kök). Async bileşen promise
döndürür ve çözülene kadar yükleniyor yer tutucusuyla değiştirilir. Eklentiler kuruluysa (`extend`, `intercept`) çağrı
onlardan geçer ve prop'lar uyumlu, daha yavaş yoldan ilerler.

## Parametreler

- `Comp` — bileşen fonksiyonu.
- `props` — hazır prop nesnesi (canlı değerler için getter'lar, `children` getter'ı).

## Dönüş değeri

Bileşenin döndürdüğü.

## Örnek

```tsx
// Card.tsx: a component reads props lazily
export function Card(props: { title: string; children?: unknown }) {
  return <section><h2>{props.title}</h2>{props.children}</section>;
}

// Usage: <Card title={$name}>…</Card> becomes _cp(Card, { get title() { return $name(); }, … })
export function Page() {
  let $name = "Ada";
  return <Card title={$name}>Welcome</Card>;
}
```

## Sık yapılan hatalar

- `props`'u parametre listesinde parçalamak: getter bir kez okunur ve bileşen `$name`'i izlemeyi bırakır.
- `props.children`'ı iki kez okuyup aynı düğümleri beklemek: bu bir getter'dır ve her seferinde yeniden kurar. Bir kez okuyup
  sonucu saklayın.
