`lazyChildren`, bir fonksiyonu **"bunlar bir bileşenin children'ı, yalnız okunduğunda oluştur"** diye işaretler. Derleyicinin
kodunun içine yazdığı bir yapı taşıdır; uygulama kodu onu neredeyse hiç çağırmaz. Derlenmiş çıktıda ve kütüphanelerin
kaynağında göreceğin için belgelenmiştir.

## Ne zaman kullanılır

- Uygulama kodunda: **asla**. Children'ı her zamanki gibi JSX ile yaz; derleyici bunu senin yerine yapar.
- Elle `h(Component, props, thunk)` yazarken ve bileşenin `children`'ı tembel oluşturulan bir getter olarak almasını
  istediğinde thunk'ı sar: `h(Card, null, lazyChildren(() => h("p", null, "hi")))`.
- `h()` ile bileşen kuran ve JSX'in derleyiciden aldığı tembelliği isteyen kütüphane yazarları.

## Nasıl çalışır

Bileşen children'ı pahalı olabilir ya da doğru sahibin içinde oluşturulmalıdır (diyalog gövdesi, bir `<If>` dalı). Bu
yüzden March onları bileşen çağrıldığında oluşturmaz; bileşene bir fonksiyon verir ve içeriği bileşen `props.children`'ı
okuduğunda oluşturur.

`lazyChildren(fn)`, `fn`'e gizli bir bayrak koyar ve aynı fonksiyonu döndürür. `createComponent` bir bileşenin prop'larını
kurarken tek çocuk bayraklı bir fonksiyonsa `props.children`'ı, her okunduğunda `fn`'i çağıran bir **getter** olarak
tanımlar (tek elemanlı diziyi elemanına açar). Böylece içerik bileşenin onu çizdiği yerde, o sahibin altında ve
`props.children` her okunduğunda yeniden oluşturulur. AI_INSTRUCTIONS'ın "`props.children`'ı bir kez, çizdiğin yerde oku"
demesinin sebebi budur.

Bayraksız bir fonksiyon çocuk sıradan bir değer olarak geçer: bileşen için yalnızca fonksiyon olan `props.children`'dır
(genelde canlı bölge olarak çizilir) ve yanlış yerde oluşturulabilir.

## Parametreler

- `fn` — children'ı oluşturan `() => unknown`.

## Dönüş değeri

Gizli bayrak dışında değişmemiş `fn`; aynı tür.

## Örnek

```tsx
import { h, lazyChildren } from "march";

// a component that renders its children only while open
function Panel(props: { open: boolean; children?: unknown }) {
  // props.children is a getter: the content is created here, when read
  return () => (props.open ? h("section", null, props.children) : null);
}

// what the compiler writes for <Panel open={…}><Chart /></Panel>:
const el = h(Panel, { open: true }, lazyChildren(() => h(Chart, null)));
// Chart is not created until Panel reads props.children (and not at all while closed)
```

## Sık yapılan hatalar

- `.jsx` dosyasında children'ı `lazyChildren` ile sarmak: derleyici zaten yapar, iki katman olur.
- `props.children`'ı bir bileşende birkaç kez okumak: her okuma içeriği yeniden oluşturur (`Chart` yeniden çalışır). Bir kez,
  çizdiğin yerde oku.
- Önbellek beklemek: yalnız oluşturmayı geciktirir; hatırlamaz (memoise etmez).
