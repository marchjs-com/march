`registerMProp(name, apply)` March'a yeni bir ortak prop ekler. `registerMProp("tone", (el, v) => …)` sonrasında
`m:tone` her yerel öğede ve her bileşende, yerleşik olanlarla (`m:tip`, `m:can`, `m:color`…) aynı canlı davranışla
çalışır. `m:` prop'larının listesi bilerek açıktır; böylece bir uygulama, tasarım sistemi ya da eklenti hiçbir bileşeni
değiştirmeden kendi prop'unu ekleyebilir.

## Ne zaman kullanılır

- Her bileşenin ayrıca prop tanımlamasına gerek kalmadan *herhangi* bir öğe ya da bileşende istediğiniz davranış ya da
  öznitelik (analitik kimliği, yoğunluk ayarı, "beta" işareti): **registerMProp**.
- Tek bir bileşene ait prop: onun yerine o bileşenin normal prop'u yapın.
- Daha derindeki bileşenlere prop vermek: `m:parts` / `withParts`.

## Nasıl çalışır

`apply(el, value)` bir DOM öğesini ve prop'un değerini alır. Prop uygulanırken ve değer JSX'te fonksiyonsa
(`m:tone={() => $level}`) okuduğu sinyaller değiştikçe bir etki içinde yeniden çağrılır. Bu yüzden `apply` tekrar
tekrar çağrılmaya uygun olmalıdır: mevcut değere göre öznitelik, sınıf ya da dinleyici ekleyin veya kaldırın ve
`null` / `undefined` (prop'un kaldırılması) durumunu ele alın.

- İlk kayıt, bileşenlerin `m:` prop'larını almasını sağlayan kancayı da kurar: bileşenin kendisi onları görmez, kök
  öğelerine gider.
- Aynı ad iki kez kaydedilirse öncekinin yerini alır.
- Kullanan ilk çizimden önce kaydedin. Derleyici `mProps(…, { tone: … })` yazar ve `mProps` tanımadığı ad için hata
  fırlatır.
- `h()` ile elle `h(Card, { "m:tone": "high" })` olarak verebilirsiniz.

## Örnek

```ts
import { registerMProp } from "march/props";

// m:density="compact" → data-density="compact" on the element; null / undefined removes it
registerMProp("density", (el, value) => {
  if (value == null) el.removeAttribute("data-density");
  else el.setAttribute("data-density", String(value));
});

// in JSX (the value may be a signal-reading function, so it stays live):
//   <Card m:density={() => ($tight ? "compact" : null)} />
```

## Sık yapılan hatalar

- `apply` içinde dinleyici ekleyip sonraki çağrıda kaldırmamak: birikir. Öncekini hatırlayın (öğe başına bir
  `WeakMap`) ya da bunun yerine öznitelik kullanın.
- Bileşen gövdesinde her çizimde kaydetmek: modül düzeyinde bir kez yapın.
- Ada `m:` önekini yazmak: `"tone"` verin.
