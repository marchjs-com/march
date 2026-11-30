`emitted(value)`, bir düğümün `run()` işlevinin döndürdüğüne bakar ve bunun `emit()` ile üretilip üretilmediğini söyler.
Düğümün seçtiği `{ port: değer }` nesnesini, düğüm sıradan bir değer döndürdüyse `null` verir.

## Ne zaman kullanılır

`emit`'in öteki yarısıdır; akış çalıştırıcısı hangi çıkış kenarlarının tetikleneceğine bununla karar verir. Uygulama
kodunun buna ihtiyacı yalnızca kendi çalıştırıcınızı yazarken ya da düğüm türlerini tüm akışı çalıştırmadan test
ederken olur:

- özel yürütücü (aynı düğüm türlerini kullanan sunucu tarafı çalıştırıcı);
- birim testi: "koşul düğümü büyük siparişte `yes`'i seçiyor mu?".

Sıradan akışlarda `createFlowRunner` kullanın, bunu kendiniz çağırmayın.

## Parametreler ve dönüş değeri

- `value`: bir `run()`'ın döndürdüğü herhangi bir şey (değer, `emit(...)`, `undefined`).
- `value` `emit`'ten geldiyse port nesnesini, değilse `null` döndürür. Yanlış değerler ve ilkel türler `null`'dır;
  `{ yes: 1 }` gibi görünen düz nesne de öyle.

## Örnek

```ts
import { emit, emitted } from "march/flow";

const result = condition.run!({ input: { total: 900 }, data: { limit: 400 } } as never);

const chosen = emitted(result);
if (chosen) {
  // Only these ports should fire.
  console.log(Object.keys(chosen)); // ["yes"]
} else {
  // A plain value: send it on every output.
}
```

## Sık yapılan hatalar

- `result.yes`'i doğrudan okumak: dönen nesne portlarını özel bir Symbol anahtarının ardında tutar; her zaman `emitted`
  üzerinden gidin.
- `emitted`'in `{ yes: 1 }`'i algılamasını beklemek. Yalnızca `emit` ile sarılmış değerler sayılır.
