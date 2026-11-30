`emit({ port: value })`, bir düğümün `run()` işlevinin değerleri çıkışlarının **bir kısmından** gönderip diğerlerini
sessiz bırakmak istediğinde döndürdüğü şeydir. Akışın dallanma yoludur: koşul düğümü siparişi `yes` ya da `no` çıkışından
gönderir ve sonrasında yalnızca seçilen dal çalışır.

## Ne zaman kullanılır

- `run()`'dan düz `return değer`, o değeri **her** çıkış portuna gönderir. Tek çıkışlı düğümler için doğrusu budur.
- Sonucun yolu belirlediği çok çıkışlı düğümlerde `emit({ ... })` kullanın: koşullar, yönlendiriciler, "geçerli /
  geçersiz ayır", hata çıkışları.

## Nasıl çalışır

`emit`, nesneyi gizli bir işaretle (Symbol anahtarı) sarar; böylece çalıştırıcı "çıkışları ben seçtim" ile "bu sadece
benim değerim, nesne olsa bile" arasındaki farkı ayırt eder. Çalıştırıcı (`createFlowRunner`) bunu `emitted(result)`
ile okur:

- nesnede adı geçen portlar değerlerini alır ve onlardan çıkan kenarlar tetiklenir (noktalar akar, sayaçlar artar);
- adı **geçmeyen** çıkış portları atlanır; yalnızca onlara bağlı düğümler de atlanır (durumları `skipped` olur);
- birden çok girişi olan düğüm, en az bir girişine değer geldiyse yine çalışır (daldan sonraki birleştirme düğümü).

`run()` içinden hata fırlatmak ise düğümü başarısız yapar (durum `error`) ve sonrasını atlar.

## Parametreler ve dönüş değeri

- `ports`: anahtarları düğüm türünün çıkış port kimlikleri, değerleri gönderilecek veri olan nesne.
- `run()`'dan döndürülecek opak bir nesne verir. Alanlarını okumayın; içine bakmak gerekirse `emitted` kullanın.

## Örnek

```ts
import { emit, type FlowNodeType } from "march/flow";

const condition: FlowNodeType = {
  type: "condition",
  label: "Amount check",
  inputs: [{ id: "in" }],
  outputs: [{ id: "yes" }, { id: "no" }],
  fields: [{ key: "limit", label: "Limit", kind: "number", default: 400 }],
  run: ({ input, data }) =>
    (input as { total: number }).total >= Number(data.limit)
      ? emit({ yes: input })   // only the "yes" edge fires
      : emit({ no: input }),   // only the "no" edge fires
};
```

## Sık yapılan hatalar

- `{ yes: order }` gibi düz nesne döndürüp seçim beklemek: `emit` olmadan nesne değerin kendisidir ve her çıkışa gider.
- Düğüm türünde tanımlı olmayan bir port adı yazmak; ona bağlı bir şey olmadığından değer hiçbir yere gitmez.
