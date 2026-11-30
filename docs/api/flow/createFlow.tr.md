`createFlow({ types, doc?, undo? })`, bir düğüm düzenleyicisinin arkasındaki **depoyu** oluşturur: belge (düğümler,
kenarlar, gruplar, görünüm), seçim, çalışma durumu ve bunları düzenleyen tüm işlemler. `FlowCanvas` depoyu çizer,
`FlowPalette` ona düğüm ekler, `FlowControls` onu çalıştırır, `flow.toJSON()` kaydeder. Depoda DOM yoktur; ekran
olmadan akış kurabilir, düzenleyebilir ve test edebilirsiniz.

## Ne zaman kullanılır

Düzenleyici başına bir kez, bir şey çizmeden önce. Depoyu oluşturun, sonra `FlowCanvas`, `FlowPalette`,
`createFlowRunner` ve kendi panellerinize verin; hepsi aynı akışa bakar. Salt okunur bir akış resmi için de aynı depo
(ve `FlowCanvas`) kullanılır.

## Parametreler

- `types`: düğüm türleri, bir `FlowNodeType` dizisi: `type` (kimlik), `label`, isteğe bağlı `description`, `icon`,
  `color` (tema belirteci), `category` (palet bölümü), `inputs` ve `outputs` (`{ id, label? }` portları), `fields`
  (düğümün içindeki form denetimleri: `kind` `text`, `number`, `select` ya da `toggle`) ve çalıştırıcının çağırdığı iş
  olan `run(ctx)`.
- `doc`: isteğe bağlı başlangıç `FlowDoc`'u. `validateFlow` ile doğrulanır; geçersiz belge `createFlow`'dan **hata
  fırlatır**.
- `undo`: değişiklikleri uygulamanın UndoManager'ına kaydet (varsayılan `true`). Salt okunur ya da geçici depolar için
  `false` verin.

## Dönüş değeri: depo

Sinyaller (çağırarak okunur, `.set` ile yazılır): `name`, `nodes` (her biri `x`, `y`, `label`, `data`, `h` sinyallerine
sahip `NodeState` listesi), `edges`, `groups`, `viewport` (`{ x, y, zoom }`), `selection` (düğüm, kenar ve grup
kimliklerinin kümesi) ve düğüm ya da kenar başına çalışma durumu `status`, `errors`, `counts`. Yöntemler:

- `addNode(type, x, y, data?)` yeni kimliği döndürür ve düğümü seçer. Alan varsayılanları türden gelir.
- `connect(from, to)` kenar kimliğini döndürür; `canConnect` reddederse `null`: aynı düğüm, bilinmeyen port, yinelenen
  kenar ya da **döngü**. Uçlar `"düğüm.port"` metinleridir.
- `remove(ids)` düğüm, kenar ya da grupları siler; silinen düğüm kenarlarını da götürür, silinen grup düğümlerini korur.
- `moveBy`, `group(ids, label?)`, `ungroup(ids)`, `copy(ids?)` / `paste(text, at?)` (JSON parçaları, yeni kimlikler).
- `toJSON()` ve `load(doc, label?)`. `load` doğrular ve sorunda hata fırlatır; `label` verilirse tek geri alma adımıdır
  ve mevcut görünümü korur, verilmezse geri alınamaz ve kayıtlı görünümü de geri yükler.
- `change(label, fn)` birkaç düzenlemeyi **tek** geri alma adımı olarak çalıştırır. İç içe çağrılar dıştakine katılır.
- `typeOf(type)`, `node(id)`, `view` (tuval kurar: `fit`, `zoomBy`, `focusNode`, `layout`, `toWorld`, `center`),
  `pulse`, `onPulse`, `resetRun`.

## Nasıl çalışır

Her düğümün konumu ve verisi ayrı sinyallerdir; sürükleme yalnızca o düğümü ve kenarlarını yeniden çizer. Her düzenleme
yöntemi `change`'den geçer: belgenin öncesini ve sonrasını anlık alır; düğümler, kenarlar ya da gruplar farklıysa
UndoManager'a (ilk değişiklikte tembel yüklenir) tek kayıt ekler. Geri alma anlık görüntüyü yükler ve DOM satırları
kalsın diye düğüm durumlarını kimliğe göre yeniden kullanır.

## Örnek

```tsx
import { createFlow, FlowCanvas, FlowPalette } from "march/flow";

const flow = createFlow({
  types: [
    { type: "webhook", label: "Order received", color: "brand-orange", category: "Triggers",
      outputs: [{ id: "out" }], run: () => ({ total: 120 }) },
    { type: "mail", label: "Send mail", category: "Actions", inputs: [{ id: "in" }],
      fields: [{ key: "to", label: "To", kind: "text", default: "" }] },
  ],
});

const a = flow.addNode("webhook", 0, 0);
const b = flow.addNode("mail", 320, 0);
flow.connect(`${a}.out`, `${b}.in`);

<div class="editor">
  <FlowPalette flow={flow} />
  <FlowCanvas flow={flow} />
</div>
```

## Sık yapılan hatalar

- Veri değişince depoyu yeniden kurmak; tek depo tutun ve `load` çağırın.
- Kullanıcıya görünen düzenlemeleri düğüm sinyallerine doğrudan `set` ile yapmak: geri almayı atlar. `moveBy`, `change`
  ya da depo yöntemlerini kullanın.
- `connect`'e türün tanımlamadığı bir port ya da döngü yaratacak bağlantı vermek: sonuç `null` olur.
