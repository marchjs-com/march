`BatteryGauge`, bir şarj düzeyini herkesin tanıdığı biçimde gösterir: kutup başlıklı bir pil gövdesi ve düzeye yayla
giden bir dolgu (ya da yanan hücreler). Renk durumu anlatır: iyiyken yeşil, düşükken kehribar, kritikken kırmızı. Şarj
olurken bir şimşek belirir; yuvarlanan bir yüzde gövdenin içinde ya da yanında durur. Sen bir yüzde (ve biliyorsan
cihazın şarj olup olmadığını) verirsin; bileşen çizer, canlandırır ve duyurur.

## Ne zaman kullanılır

- Bir cihazın, algılayıcının, dronun, elektrikli aracın ya da oyun karakterinin enerjisi: **BatteryGauge**.
- Bir işin ilerlemesi (yükleme, kurulum): "ne kadar kaldı" değil "ne kadar ilerledi" diye okunan **Progress**.
- Bantlı bir kadranda değer: **Gauge**. Ses düzeyi bölmeleri: **LevelMeter**.
- Pano kartında eğilimli bir sayı: **StatTile**.

## Nasıl çalışır

`BatteryGauge` bir kez çalışır ve gövde, iç kısım, başlık ve gösterge içeren bir `<div class="m-battery">` döndürür.

- **Düzey.** `value` 0–100'e sıkıştırılır; `null` ya da sayı olmayan değer 0 sayılır. Dolgu, hareket motorunun yayıyla
  izler (bir CSS dönüşümüdür; yay hiçbir zaman yerleşim hesabı yaptırmaz); `motion={false}` ya da azaltılmış hareket
  dolguyu hemen düzeye koyar.
- **Durum.** `critical` (varsayılan 10) ve altında durum `"critical"`, `low` (varsayılan 20) ve altında `"low"`,
  diğer hâllerde `"ok"`'tir. Kök `is-ok`, `is-low` ya da `is-critical` sınıfını alır.
- **Renk.** ok için `success`, low için `warning`, critical için `danger`; şarj olan ve ok durumdaki pil `success`
  kalır. `color` durum renklerinin yerine senin belirtecini koyar.
- **Hücreler.** `variant="segments"` 2–10 hücre çizer (varsayılan 5); dolu hücreler yanar, sonuncusu kendi payı kadar
  yanar; 5 hücrede %50, iki buçuk hücredir.
- **Yön.** Yatay pil satırın başından dolar (sağdan sola sayfada sağdan); dikey pil alttan dolar, başlık üsttedir.
- Reaktif prop'ların hepsi (değer, şarj, eşikler, görünüm, renk, boyut) sinyal olabilir.

## Prop'lar

- `value` — yüzde olarak şarj, 0–100 (zorunlu; canlı).
- `charging` — şimşeği gösterir ve ok durumda rengi yeşil tutar.
- `low` / `critical` — yüzde cinsinden eşikler. Varsayılan 20 / 10.
- `variant` — `"fill"` (varsayılan) ya da `"segments"`.
- `segments` — `"segments"` için hücre sayısı, 2–10. Varsayılan 5.
- `orientation` — `"horizontal"` (varsayılan) ya da `"vertical"`.
- `readout` — yüzde `"inside"` (varsayılan), `"outside"` (gövdenin yanında) ya da `false`. Sayfanın dilinde yüzde
  olarak biçimlenir.
- `chargeIcon` — şarj ikonu (`march/icons`'tan bir ikon, bir düğüm ya da metin); `false` ile yok. Varsayılan şimşek.
- `color` — durum renkleri yerine dolgu için tema renk belirteci.
- `size` — uzun kenarın px uzunluğu. Varsayılan 96.
- `parts` — parçaları kapat: `cap`, `bolt`, `readout`, `frame`. Canlıdır: bir getter sonradan değiştirebilir.
- `motion` — `false` / `"none"`: animasyon yok.
- `label` — erişilebilir ad. Varsayılan "Battery".
- `class` — köke eklenen sınıf.

## Olaylar

- `onStateChange(state, value)` — durum `"ok"`, `"low"` ya da `"critical"` olarak değişti. Bileşen ilk göründüğündeki
  durum için çağrılmaz.

## Örnek

```tsx
import { BatteryGauge } from "march/data";
import { For } from "march";
import { toast } from "march/ui";

function DeviceList(props: { devices: () => { id: string; name: string; battery: number; plugged: boolean }[] }) {
  return <ul class="devices">
    <For each={props.devices} key="id">{(d) => <li>
      <span>{d().name}</span>
      {/* warn once when a device drops into the critical state */}
      <BatteryGauge
        value={() => d().battery}
        charging={() => d().plugged}
        variant="segments"
        label={`${d().name} battery`}
        onStateChange={(s) => { if (s === "critical") toast(`${d().name} needs charging`, { kind: "warn" }); }}
      />
    </li>}</For>
  </ul>;
}
```

## Erişilebilirlik ve klavye

Kök, adını `label`'dan alan, 0'dan 100'e bir `role="meter"`'dır. Değer metni durumu sözcüklerle söyler ("%8,
charging, critical"); durum hiçbir zaman yalnızca renkle anlatılmaz. Gövde, şimşek ve gösterge ekran okuyuculardan
gizlidir. Odak almaz, klavye etkileşimi yoktur.

## Sık yapılan hatalar

- 0–1 arası bir oran vermek (`0.8`): değer yüzdedir; bu %1 ve kritik durum gösterir.
- `low`'u `critical`'ın altına koymak: önce kritik kontrol edildiği için düşük durum hiç görünmez.
- `onStateChange`'in yerleşirken çağrılmasını beklemek: yalnızca durum değişince çağrılır.
- `color` verip düşük / kritik renklerin yine görünmesini beklemek: senin rengin onların yerini alır; durum yine
  sınıflarda ve okunan metindedir.
