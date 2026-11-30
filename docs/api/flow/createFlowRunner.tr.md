`createFlowRunner(flow, options?)`, bir akışın **yürütücüsünü** oluşturur: düğümleri sırayla dolaşır, her düğüm türünün
`run()` işlevini çağırır ve olanları (hangi düğüm çalışıyor, hangisi başarısız, hangi kenarda hangi değer yol aldı) akış
deposuna geri yazar; böylece `FlowCanvas` parlayabilir, sarsılabilir ve canlandırabilir. Ayrıca çalıştırmanın zaman
çizelgesini ve saatini tutar. `FlowControls` ve `FlowTimeline`'ın arkasındaki motordur.

## Ne zaman kullanılır

- Bir akışı sayfa içinde çalıştırmak istediğinizde: demolar, iş akışı simülatörleri, düzenleyicinin yanında "deneme
  çalıştırması" düğmesi.
- Çalıştır, duraklat, adımla ve sıfırla işlevlerini `FlowControls` yerine kendi düğmelerinizle yönetmek istediğinizde:
  çalıştırıcı düz veri ve yöntemlerdir, her arayüz onu sürebilir.
- Tek başına gerçek sunucu tarafı otomasyon için değil: `run()` işlevleri sayfada, hareket saatiyle çalışır. Sunucu için
  aynı düğüm türlerini kendi yürütücünüzle kullanın (bkz. `emitted`).

## Parametreler

- `flow`: yürütülecek `FlowStore`.
- `options.nodeMs`: bir düğümün çalışıyor görünme süresi, hız 1'de ms. Varsayılan `650`.
- `options.travelMs`: bir değerin kenar boyunca yolculuk süresi, hız 1'de ms. Varsayılan `560`.

## Dönüş değeri

Bir çalıştırıcı nesnesi:

- `state`: `"idle" | "running" | "paused" | "done" | "error"` değerlerinden birini veren erişimci.
- `speed`: bir sinyal (varsayılan 1). Beklemeler buna bölünür; 2, iki kat hızlıdır. Her an değiştirilebilir.
- `timeline()`: çalıştırma kaydı; yürütülen her düğüm için bir `TimelineEntry`: `node`, `label`, `start`, `end`,
  `status`, `value`, `error` (süreler çalıştırma başından ms).
- `elapsed()`: geçerli çalıştırmanın saati (ms), çalışırken canlı.
- `run()`: çalıştırmayı başlat (ya da yeniden başlat); nasıl bittiğiyle (`"done"`, `"error"` ya da sıfırlandıysa `"idle"`)
  çözülen bir promise döndürür.
- `pause()` / `resume()`: duraklatma **sıradaki** düğüm başlamadan önce olur; çalışmakta olan düğüm biter.
- `step()`: tam bir düğüm çalıştır, sonra duraklı kal. Boştayken ilk düğümden sonra duraklayan bir çalıştırma başlatır.
- `reset()`: durdur; durumu, hataları, sayaçları, zaman çizelgesini ve saati temizle.

## Nasıl çalışır

Sıra: gelen kenarı olmayan düğümler önce gider; bir düğüm, **her** gelen kenar bir değer ya da tetiklenmeyen daldan
"atlandı" teslim ettiğinde çalışır. Her düğüm için çalıştırıcı durumunu ayarlar (`queued`, `running`, `done`, `error`,
`skipped`), `nodeMs` bekler, sonra `type.run({ node, data, inputs, input, signal })` çağırır. `inputs` giriş portu
kimliğine göre anahtarlıdır; `input` gelen ilk değerdir. `run` async olabilir. Döndürdüğü değer her çıkış kenarına gider;
`emit({ port: değer })` ise yalnızca adı geçen portlara gönderir. Bir düğümün tüm girişleri atlandıysa düğüm atlanır.
`run()` hata fırlatırsa düğümün durumu `error` olur, iletisi saklanır ve sonrası atlanır; çalıştırma `"error"` ile biter.

Her bekleme hareket motorunun saatini kullanır; bu yüzden genel animasyon hızı ve "hepsini duraklat" bir çalıştırmayı da
yavaşlatır ya da durdurur.

## Örnek

```tsx
import { createFlow, createFlowRunner } from "march/flow";

const flow = createFlow({ types, doc });
const runner = createFlowRunner(flow, { nodeMs: 400 });

// Your own button instead of FlowControls.
<button on:click={() => runner.run()}>{() => (runner.state() === "running" ? "Running…" : "Run")}</button>
<span>{() => `${runner.timeline().length} nodes in ${Math.round(runner.elapsed())} ms`}</span>
```

## Sık yapılan hatalar

- Çalışırken tekrar `run()` çağırmak: baştan başlatır (eski çalıştırma durur).
- `runner.state`'i çağırmadan okumak: bir erişimcidir, reaktif bir yerde çağırın.
- `run()` içinde tekrarlanamayan yan etkiler: çalıştırmalar tekrarlanabilir (Run, Step, Reset); `run()`'ı tekrar
  çağrılabilir tutun.
