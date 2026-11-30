`portsOf(type)`, bir düğüm türünün giriş ve çıkış portlarını `{ inputs, outputs }` olarak döndürür; tür hiç port
tanımlamamışsa ya da yoksa listeler boştur. Portları gezerken her seferinde `type?.inputs ?? []` yazmaktan kurtarır.

## Ne zaman kullanılır

- Kendi düğüm çiziciniz ya da denetçinizde portları çizerken ya da listelerken.
- "Bu düğüm türünün `yes` adlı bir çıkışı var mı?" gibi bir kontrol yazarken.
- Bilinmeyen tür için `undefined` olan `flow.typeOf(node.type)` sonucuyla çalışırken: `portsOf` o `undefined`'ı kabul
  eder ve yine iki boş dizi verir.

Tuval de bir düğümü çizerken aynı portları kullanır.

## Parametreler ve dönüş değeri

- `type`: bir `FlowNodeType` ya da `undefined`.
- `{ inputs, outputs }` döndürür; her biri `{ id, label? }` öğelerinin salt okunur listesidir. Portun `id`'si kenar
  ucunun ikinci yarısıdır (`"düğüm.id"`, bkz. `endOf`); `label` isteğe bağlı gösterim metnidir (metin ya da işlev).

Dizileri kopyalamaz; değiştirmeyin.

## Örnek

```ts
import { portsOf, createFlow } from "march/flow";

const flow = createFlow({ types, doc });
const node = flow.node("check")!;

const { inputs, outputs } = portsOf(flow.typeOf(node.type));
console.log(outputs.map((p) => p.id)); // ["yes", "no"]
```

## Sık yapılan hatalar

- `type.outputs.length`'i doğrudan okumak: türde `outputs` isteğe bağlıdır ve tür de eksik olabilir.
- Sıranın alfabetik olduğunu sanmak. Sıra türün tanım sırasıdır ve portun hangi satırda olacağını belirler.
