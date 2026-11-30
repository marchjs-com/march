`FLOW_SCHEMA`, `"march.flow/v1"` metnidir: kaydedilen her akış belgesinin `schema` alanında taşıdığı sürüm etiketi.
Bir dosyanın "ben bir March akışıyım, ilk biçimde yazıldım" demesinin yoludur; böylece yükleyici başka bir şeyi
tahmin etmek yerine reddedebilir.

## Ne zaman kullanılır

Metni çoğu zaman kendiniz yazmazsınız. `flow.toJSON()` onu sizin için yazar, `flow.load(doc)` ve `validateFlow(doc)`
kontrol eder. Belgeyi elle kurarken ya da bir parça yazarken sabiti içe aktarın; gelecekte sürüm değişirse tek yer
değişir:

- kodda `FlowDoc` kurarken (testler, şablonlar, "yeni akış" düğmesi);
- karışık dosyalar arasında bir akışı tanırken (dosya seçici, yapıştırma işleyicisi);
- TypeScript `FlowDoc` literalinde: `schema` alanının türü `typeof FLOW_SCHEMA` literalidir.

## Nasıl çalışır

Sinyal değil, düz bir sabittir. Adını verdiği biçim okunabilir bir JSON belgesidir:

```json
{
  "schema": "march.flow/v1",
  "name": "Orders",
  "nodes": [{ "id": "hook", "type": "webhook", "x": 0, "y": 40, "data": { "path": "/orders" } }],
  "edges": [{ "id": "e1", "from": "hook.out", "to": "check.in" }],
  "groups": [{ "id": "g1", "label": "Payment", "nodes": ["pay", "mail"] }]
}
```

`validateFlow`, `doc.schema !== FLOW_SCHEMA` ise sorun bildirir; `flow.load()` o sorunla hata fırlatır. Yani başka ya
da eksik etiketli belge asla yüklenmez. Kopyala / yapıştır da aynı etiketi kullanır: `flow.copy()` bu şemayla küçük bir
belge yazar, `flow.paste()` geçerli olmayan metni yok sayar.

## Örnek

```ts
import { FLOW_SCHEMA, createFlow, type FlowDoc } from "march/flow";
import { nodeTypes } from "./node-types";

// A starter document built by hand; the tag makes it loadable.
const starter: FlowDoc = {
  schema: FLOW_SCHEMA,
  name: "Empty flow",
  nodes: [{ id: "start", type: "webhook", x: 0, y: 0 }],
  edges: [],
};

const flow = createFlow({ types: nodeTypes, doc: starter });
```

## Sık yapılan hatalar

- `"march.flow/v1"` metnini birçok yere sabit yazmak; sonraki sürümde bazıları gözden kaçar.
- `load()`'un eski belgeleri dönüştürmesini beklemek. Yalnızca bu tam etiketi kabul eder.
- Etiketi yazıp `nodes` ve `edges` alanlarını unutmak (ikisi de liste olmalı).
