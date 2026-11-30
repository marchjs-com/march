`options(field)` bir alanın `options` değerini tek biçimli bir `{ value, label, hint }` listesine çevirir. Seçenekleri
yazanlar en kısa biçimi seçer (`["draft", "live"]`, ya da `[{ value: "d", label: "Draft" }]`, ya da bunlardan birini
döndüren bir fonksiyon); oysa select çizen, pick doğrulayan ya da süzgeç kuran kod tek bir biçim ister. Bu fonksiyon o
köprüdür. `schema()`'nın kendisi, `<Form>` ve `<Table>` bunu sizin yerinize kullanır.

## Ne zaman kullanılır

- `pick` / `multi` alanı için özel bir denetim ya da süzgeç yazıyor ve seçenekleri `{ value, label }` olarak istiyorsanız:
  alanın üstünde **options** çağırın.
- Yalnızca seçenekleri bildirecekseniz: şemadaki `options`'a yazın, bunu hiç çağırmayın.
- Şema alanı değil tablo sütununun seçenekleri gerekiyorsa: `march/table`'dan `table.filterOptions(key)`.

## Parametreler

- `f` — `options` özelliği olan herhangi bir şey: şema alanı (`Product.field("status")`), alan tanımı ya da `{ options }`.
  `options` şunlardan biri olabilir:
  - düz değerler dizisi (`["draft", "live"]`): her biri `{ value, label: String(value) }` olur;
  - nesne dizisi (`{ value, label?, hint? }`): `label` varsayılanı `String(value)`; `hint` olduğu gibi geçer;
  - ikisinden birini döndüren fonksiyon. `options()` her çağrıldığında çalışır; böylece seçenekler duruma bağlı olabilir
    (içinde bir sinyal okursanız onu izleyen çağıran güncellenir);
  - hiçbiri: boş dizi.

## Dönüş değeri

Yeni bir `{ value: unknown, label: string, hint?: unknown }` dizisi. Değerler özgün tipini korur (sayılar sayı kalır);
etiketler her zaman metindir. Şemanın `pick` ve `multi` denetimleri de aynı fonksiyonu kullanır ve değeri `===` ile
karşılaştırır.

## Örnek

```ts
import { schema, options } from "march/schema";

const Ticket = schema({
  priority: {
    type: "pick",
    options: [{ value: 1, label: "Low" }, { value: 2, label: "High", hint: "Pages the on-call" }],
  },
  // options may come from a function: it runs each time the list is needed
  assignee: { type: "pick", options: () => team.map((m) => ({ value: m.id, label: m.name })) },
});

options(Ticket.field("priority")!);
// [{ value: 1, label: "Low", hint: undefined }, { value: 2, label: "High", hint: "Pages the on-call" }]

// a pick keeps what it is given and compares with ===, so the text "1" is not the number 1
Ticket.validate({ priority: "1" }).errors.priority; // "Choose one of the options"
```

## Sık yapılan hatalar

- Gevşek karşılaştırma beklemek: `1` ile `"1"` farklı değerlerdir. Değeri `pick`'e ulaşmadan önce dönüştürün.
- Listede olmayan bir değerin `label`'ını göstermeye çalışmak: önce değeri listede arayın; bulunamayabilir.
- Seçenekler fonksiyonsa `options()` sonucunu bir kez alıp saklamak: değişiklikler görünsün diye çizim yaptığınız yerde
  çağırın.
