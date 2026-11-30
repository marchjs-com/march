`validateFlow(doc, types?)`, güvenilmeyen bir akış belgesini denetler ve okunabilir sorunların listesini döndürür; boş
liste belgenin geçerli olduğu anlamına gelir. Dosyadan, ağdan, yapıştırmadan ya da bir yapay zekâdan gelen JSON'u
yüklemeden önce kullanın.

## Ne zaman kullanılır

- "İçe aktar" düğmesinde: çökmek yerine sorunları kullanıcıya gösterin.
- Tuvalin yanındaki JSON düzenleyicide: listeyi canlı tanılama olarak gösterin.
- Yayınladığınız akış dosyalarını denetleyen bir test ya da derleme adımında.

`flow.load(doc)` bunu sizin için çağırır ve sorunları satır sonlarıyla birleştirilmiş bir `Error` ile fırlatır; yani
`validateFlow`'u yalnızca sorunları farklı göstermek ya da işlemek istediğinizde kendiniz çağırın.

## Parametreler ve dönüş değeri

- `doc`: herhangi bir şey (`unknown`). Nesne olmak zorunda değildir; nesne olmayan tek sorun verir.
- `types`: düğüm türleri (`flow.types`). İsteğe bağlıdır ama verilmezse türe ihtiyaç duyan denetimler atlanır.
- `string[]` döndürür: geçerli dilde cümleler (`t` üzerinden geçer); örneğin `Node "check" has an unknown type "iff".`
  ya da `Edge "e1": "from" must name an output as "node.port".`.

## Neler denetlenir

- belge, `schema` değeri `FLOW_SCHEMA` olan bir nesnedir ve `nodes` ile `edges` listeleri vardır (`nodes` listesi yoksa
  hemen döner);
- her düğümün boş olmayan, nokta içermeyen, benzersiz bir metin `id`'si ile sayısal `x` ve `y` değeri vardır;
- `types` verilirse: her düğümün `type`'ı vardır; her kenarın `from` ucu var olan bir düğümün **çıkışını**, `to` ucu var
  olan bir düğümün **girişini** adlandırır; `types` yoksa uçların yalnızca var olan bir düğümü adlandırması yeter;
- her grup yalnızca var olan düğümleri adlandırır;
- kenarlar döngü oluşturmaz: bir döngünün düğümleri birbirini bekler ve hiç çalışmaz, bu yüzden döngü bir sorun olarak bildirilir.

Yinelenen kenar kimliklerini ve yinelenen kenarları **denetlemez**; yüklenen belge bu konularda güvenilir sayılır.
`flow.connect` döngü çizmeyi reddeder; bu yüzden döngü yalnız elle yazılmış ya da üretilmiş bir belgede olabilir.

## Örnek

```ts
import { validateFlow } from "march/flow";

function importText(text: string) {
  let doc: unknown;
  try { doc = JSON.parse(text); } catch { return alert("Not JSON"); }
  const problems = validateFlow(doc, flow.types);
  if (problems.length) return showErrors(problems);
  flow.load(doc as never, "Import"); // one undo step
}
```

## Sık yapılan hatalar

- JSON **metnini** vermek: önce ayrıştırın.
- `types`'ı vermeyip düğüm türlerinin doğrulandığını sanmak.
