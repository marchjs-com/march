`_c(Comp, props, ...children)` bir derleyici çıktı hedefidir: `<Card title="x">…</Card>` gibi bir JSX etiketi için bileşen
oluşturur. Onu siz yazmazsınız. Derleyici `_cp` yerine `_c`'yi iki durumda kullanır: etikette yayma (spread) varsa
(`<Card {...rest}>`) ya da kod tip denetimi için derleniyorsa (`march check`); orada prop'lar düz değer kalmalıdır ki
TypeScript onları bileşenin parametre tipiyle karşılaştırabilsin. `_c<P>(Comp, props: P | null, ...children)` imzasının
generic olması da bu yüzdendir: JSX'te yanlış bir prop tip hatası olur. Uygulama kodunda bileşeni JSX yazarak kurarsınız.

## Ne zaman kullanılır

Elle asla. JSX olmadan bileşen oluşturmanız gerekiyorsa (bir eklenti, bir test) `h(Card, { title: "x" }, child)` çağırın;
`_c` ile aynı yoldan geçer.

## Nasıl çalışır

`createComponent`, prop nesnesini yeni bir nesneye kopyalar ve canlı hale getirir:

- Nesnedeki bir getter getter olarak kalır; böylece `props.title` bileşen her kullandığında yeniden okunur.
- Derleyici thunk'ı olan (reaktif ama sinyal olmayan) fonksiyon değer getter'a çevrilir. Olay prop'ları (`onClick`,
  `on:click`) ve `children` olduğu gibi kalır.
- `bind:value={$x}` bir `value` getter'ı ile `setValue` setter fonksiyonuna dönüşür (`bind:foo` için `foo` ve `setFoo`).
  Değer sinyal değilse geliştirmede hata fırlatır.
- Alt öğeler `props.children` olur: tek alt öğe olduğu gibi, birden çoksa dizi olarak; derleyicinin `lazyChildren` ile
  sardığı alt öğeler bileşen `props.children`'ı okuyana kadar oluşturulmaz.

Sonra bileşen fonksiyonu bir kez, izleme (track) dışında, geçerli sahip (owner) altında çağrılır (sahip yoksa yeni bir
kök altında). Bir promise döndürürse (async bileşen) çözülene kadar bir yer tutucu gösterilir. Eklentiler kuruluysa
(`extend`, `intercept`) bileşeni ya da prop'larını önce onlar değiştirebilir.

## Parametreler

- `Comp` — bileşen fonksiyonu.
- `props` — prop nesnesi; `null` hiç prop yok demektir.
- `children` — alt düğümler ya da thunk'lar.

## Dönüş değeri

Bileşenin döndürdüğü her şey: düğüm, metin, dizi ya da reaktif bir bölge çizen fonksiyon.

## Örnek

```tsx
import type { Component } from "march";

const Card: Component<{ title: string; children?: unknown }> = (props) => (
  <section><h2>{props.title}</h2>{props.children}</section>
);

// You write this (a spread forces _c):
export const view = (rest: { title: string }) => <Card {...rest}>Body</Card>;
// The same thing written by hand with h(), which goes the same way:
//   h(Card, { title: "x" }, "Body")
```

## Sık yapılan hatalar

- Bileşenin parametre listesinde prop'ları parçalamak (`({ title }) => …`): değeri bir kez okur ve reaktifliği kaybeder.
  `props.title`'ı kullanıldığı yerde okuyun.
- `_c` ile `_cp`'yi birbirinin yerine kullanmak: `_cp` zaten canlı (getter'lı) bir prop nesnesi bekler, `_c` onu kurar.
