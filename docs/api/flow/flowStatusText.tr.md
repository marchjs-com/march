`flowStatusText(status)`, bir düğümün çalışma durumunu (`"running"`, `"error"` gibi) geçerli dilde insanlara gösterilen
kısa kelimeye çevirir: `running`, `done`, `failed`, `queued`, `skipped`. Tuvalin bir düğüm için okuduğu ve FlowControls'ün
gösterdiği metindir; kendi çalıştırma listeniz de aynı kelimeleri söyleyebilir.

## Ne zaman kullanılır

- Tuvalin yanında düğümleri durumlarıyla listeleyen özel bir çalıştırma günlüğü ya da denetçide.
- Kendiniz çizdiğiniz bir düğüm için ipucu ya da ekran okuyucu etiketinde.

Tüm çalıştırmanın durumu (Ready, Running, Paused, Finished) için kendi etiketleri olan FlowControls'ü kullanın.

## Parametreler ve dönüş değeri

- `status`: bir metin, çoğunlukla `NodeStatus`: `"idle" | "queued" | "running" | "done" | "error" | "skipped"`.
- Çevrilmiş kelimeyi döndürür. Eşleme: `queued` "queued", `running` "running", `done` "done", `error` "failed",
  `skipped` "skipped", `idle` "idle". Başka her şey değişmeden (çevrilmeden) geri gelir.

Kelimeler `t`'den geçer; uygulamanın diline uyar.

## Örnek

```ts
import { flowStatusText } from "march/flow";

// A plain list of what every node did in the last run.
<ul>
  <For each={flow.nodes} key="id">
    {(node) => (
      <li>{node().id}: {() => flowStatusText(flow.status().get(node().id) ?? "idle")}</li>
    )}
  </For>
</ul>
```

## Sık yapılan hatalar

- `flow.status()` içinde `"idle"` olmasını beklemek: durumu olmayan düğümün orada kaydı yoktur; örnekteki `?? "idle"`
  sizindir ve `flowStatusText("idle")` çevrilmiş kelimeyi verir.
- Sonucu bir metinle karşılaştırmak. Gösterim içindir; `NodeStatus`'un kendisini karşılaştırın.
