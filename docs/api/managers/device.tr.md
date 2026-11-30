`device()`, cihaz yöneticisini döndürür: kullanıcının önündeki makinenin neler yapabildiği. "Bu bir telefon mu?",
"bağlantı yavaş mı?", "pil bitmek üzere mi?", "tarayıcı paylaşımı ya da WebGPU'yu destekliyor mu?" gibi sorulara cevap
verir; uygulama ağır işi burada yapıp yapmayacağına buna göre karar verir: videoyu otomatik oynatmak, 4K görsel
yüklemek, parçacık efekti çalıştırmak. Konu yetenektir, yerleşim değil. Kırılma noktaları, yön, işaretçi türü ve koyu
tema için `viewport()` kullan.

## Ne zaman kullanılır

- Ne kadar iş yapılacağına karar vermek: `d.lowEnd()`, `d.slowNetwork()`, `d.battery()`.
- Tek bir sözlükle özellik tespiti: her yerde `"share" in navigator` yazmak yerine `d.supports("share")`.
- Ayarlar ya da destek panelinde tanılama göstermek (ağ türü, bellek, depolama kotası).
- Yerleşim ve duyarlı tasarım: device değil **viewport**. İzinler (kamera, konum) `permissions()` içindir.

## Nasıl çalışır

`device()` ilk çağrıda yöneticiyi kurar ve her seferinde aynı `Device` nesnesini döndürür. Her şey tarayıcıdan okunur;
kullanıcıdan hiçbir şey istenmez.

- **Reaktif olanlar**: `network()` (`navigator.connection` değişimini izler), `pixelRatio()` (yakınlaştırmayla ya da
  pencere başka ekrana taşınınca değişir), `battery()` ve bunlardan türeyenler (`slowNetwork()`). JSX ya da etki
  içinde kullanırsan arayüz güncellenir.
- **Oturum boyunca sabit olanlar**: `touch()`, `touchPoints()`, `memory()`, `cores()`, `mobile()`, `platform()` ve
  `supports()`. `supports()` her özellik için bir kez hesaplanır ve önbelleğe alınır.
- `battery()` yalnızca ilk okunduğunda dinlemeye başlar. Tarayıcı cevap verene kadar ve Battery API'si olmayan
  tarayıcılarda (Safari, Firefox) `null` döner.
- `memory()` ve `network()` bazı tarayıcıların sunmadığı API'lere (`deviceMemory`, `connection`) dayanır. Yoksa
  `memory()` `null` olur; `network()`'te `type` ve `effectiveType` `"unknown"`, `downlink` ve `rtt` `null` olur.
- `lowEnd()`, bellek `lowMemory` değerine (varsayılan 2 GB) eşit ya da altındaysa **veya** çekirdek sayısı `lowCores`
  değerine (varsayılan 2) eşit ya da altındaysa true olur. Bilinmeyen değer asla true yapmaz. `slowNetwork()`; Save-Data
  açıkken, etkin tür `2g` / `slow-2g` iken ya da rtt 600 ms'yi aşınca true olur.
- `managers` kanalındaki olaylar: `device:network` ve `device:battery`.

## Metotlar

- `touch()` / `touchPoints()` — dokunma mümkün mü (`maxTouchPoints > 0`); ana işaretçi fare olsa bile.
- `memory()` / `cores()` — yaklaşık GB cinsinden RAM ve mantıksal çekirdek sayısı, ya da `null`.
- `mobile()` — telefon ya da tablet; önce `userAgentData.mobile`, yoksa user agent metninden. `platform()` — işletim sistemi adı.
- `network()` — `{ type, effectiveType, downlink, rtt, saveData }`.
- `storage()` — bu köken için `{ usage, quota, persisted }` veren söz (promise); desteklenmiyorsa `null`.
- `supports(feature)` / `features()` — `DeviceFeature` listesinden tek bir özellik ya da hepsi (`share`, `vibrate`,
  `webgl2`, `webgpu`, `bluetooth`, `wakeLock`, `viewTransitions`…).
- `vibrate(pattern)` — izin verilen yerde titreştirir; çalışıp çalışmadığını döndürür.

## Örnek

```tsx
import { device } from "march/managers";
import { If, Else } from "march";

function Hero(props: { video: string; poster: string }) {
  const d = device();
  // reactive: switches when the connection gets slow
  const light = () => d.slowNetwork() || d.lowEnd();
  return <section class="hero">
    <If when={() => !light()}>
      <video src={props.video} autoplay muted loop />
      <Else><img src={props.poster} alt="" /></Else>
    </If>
    <If when={() => d.supports("share")}>
      <button on:click={() => navigator.share({ url: location.href })}>Share</button>
    </If>
  </section>;
}
```

## Sık yapılan hatalar

- Yerleşim seçmek için `mobile()` kullanmak: klavyeli tablet ya da dar masaüstü penceresi bu tahmini bozar. Yerleşim
  için `viewport()` kullan.
- `null`'ı "hayır", `"unknown"`'u değer saymak: `memory()` null ise tarayıcı söylemiyor demektir, sıfır demek değildir.
- `battery()`'yi bir kez okuyup sabite atmak: yalnızca bağlama ya da etkinin içinde okunursa reaktiftir.
- Doğruluk için `network()`'e güvenmek: bu bir tahmindir; Safari ve Firefox hiçbir şey bildirmez.
