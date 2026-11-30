`FlowControls`, bir akışı çalıştırmak için denetim çubuğudur: Run / Pause / Resume düğmesi, Step ve Reset düğmeleri, hız
seçici, durum çipi (Ready, Running, Paused, Finished), saat ve "n / m nodes" sayacı. `createFlowRunner`'dan gelen bir
çalıştırıcıyı sürer; sonucu tuval gösterir, yani Run'a basmak düğümleri parlatır ve kenarlarda noktaları akıtır.

## Ne zaman kullanılır

Kullanıcı kurduğu akışı çalıştırabilmeliyse bir `FlowCanvas`'ın yanına ya da üstüne koyun. Her parça kapatılabildiği için
asgari bir "Run" düğmesi olarak da kullanılabilir. Farklı bir denetim yüzeyine (menü, kısayol) ihtiyacınız varsa
kullanmayın ve çalıştırıcının yöntemlerini kendiniz çağırın.

Altında `FlowTimeline`'ı (çalıştırma kaydı çubukları) göstermek için `timeline` ekleyin ya da `FlowTimeline`'ı başka
yere koyun.

## Prop'lar

- `runner` (zorunlu): `createFlowRunner(flow)` ile üretilir.
- `flow`: akış deposu. Yalnızca düğüm sayacı ve zaman çizelgesinde tıklayınca odaklama için gerekir.
- `speeds`: hız seçicinin seçenekleri, varsayılan `[0.5, 1, 2, 4]` (`0.5×`, `1×` … görünür); `false` seçiciyi gizler.
- `timeline`: düğmelerin altında `FlowTimeline` göster. Varsayılan `false`.
- `step`, `reset`, `status`, `clock`, `count`: her biri `false` olunca bir parçayı gizler (hepsi varsayılan `true`).
  Sayaç ayrıca `flow` ister.
- `icons`: `run`, `pause`, `step`, `reset` için kendi ikonlarınız: her biri bir ikon, metin ya da düğüm.
- `labels`: kendi metinleriniz: `toolbar`, `run`, `pause`, `resume`, `step`, `reset`, `speed`, durumlar `ready`,
  `running`, `paused`, `finished`, `failed` ve `count(done, total)`.
- `class`: köke (`m-flowctl`) eklenen sınıflar.

## Nasıl çalışır

Ana düğme duruma göre değişir: boştayken, bittiğinde ya da başarısızlıkta **Run**, çalışırken **Pause**, duraklıyken
**Resume** (tıklama sırasıyla `run()`, `pause()` ya da `resume()` çağırır). **Step** bir düğüm çalıştırıp duraklı kalır ve
akış çalışırken devre dışıdır. **Reset** çalıştırmayı durdurup temizler ve boştayken devre dışıdır. Hız seçici
`runner.speed`'e yazar. Çip `neutral` (Ready), `primary` (Running), `warn` (Paused), `success` (Finished) ya da `danger`
(Finished with errors) tonundadır. Saat `runner.elapsed()` değerini, sayaç durumu `done` olan düğüm sayısını gösterir.

Her şey sinyallerden okunur; çubuk hiç yeniden çizilmez, yalnızca değişen metin ya da sınıf güncellenir. Durum grubu
bir canlı bölgedir (`role="status"`).

## Örnek

```tsx
import { createFlow, createFlowRunner, FlowCanvas, FlowControls } from "march/flow";

const flow = createFlow({ types, doc });
const runner = createFlowRunner(flow);

<section class="editor">
  <FlowControls runner={runner} flow={flow} timeline speeds={[1, 2]} labels={{ run: "Test run" }} />
  <FlowCanvas flow={flow} />
</section>
```

## Erişilebilirlik ve klavye

Çubuk "Run controls" adlı (`labels.toolbar`) bir araç çubuğudur; Tab içine girer ve Run düğmesi
`aria-keyshortcuts="Space"` taşıyan yerel bir düğmedir. İkon düğmeleri metin etiketi taşır, hız seçici adlı bir bölmeli
denetimdir ve durum çipi değiştikçe nazikçe duyurulur.

## Sık yapılan hatalar

- `flow` vermeyip sayaç beklemek: onsuz yalnızca düğmeler, saat ve durum görünür.
- Çalıştırıcıyı yeniden çalışan render işlevinde oluşturmak; depoyla birlikte bir kez oluşturun.
- `labels.run`'ın "Resume" metnini de değiştirmesini beklemek: onun kendi `resume` etiketi vardır.
