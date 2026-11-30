`FlipClock`, yaprak saat çizer: zaman değiştikçe sayı kartları devrilen başucu saati. Saat, dakika ve saniye, ikişer
bölünmüş karttır; yalnızca rakamı değişen kartlar döner. Gruplar arasındaki ayraçlar saniyede bir yanıp söner ve 12
saatlik bir saat, sabah / öğleden sonra yazısını sayfanın dilinde küçük bir kanatlı tabelada gösterir. Zaman cihazın
saati, başka bir saat diliminin saati ya da kendi kaynağın olabilir; bu yüzden geri sayım ya da maç saati olarak da
çalışır.

## Ne zaman kullanılır

- Büyük, bir bakışta okunan, karakterli bir saat: kiosk, pano başlığı, bekleme salonu ekranı: **FlipClock**.
- İbrelerin açısından okunan saat: **AnalogClock**.
- Yaprak kartlarda başka bir sayı (sayaç): `variant="flip"` ile **Odometer**.
- Metin içinde saat: bir Date'i `Intl.DateTimeFormat` (ya da March'ın pipe'ları) ile biçimlendir; hiçbir maliyeti
  yoktur ve cümle içinde daha iyi okunur.

## Nasıl çalışır

FlipClock; saat, dakika ve saniye için Odometer'ı (`variant="flip"`, grup başına iki kart, çerçevesiz), 12 saatlik gün
dilimi için SplitFlap'i bir araya getirir. Yalnızca zamanı sayılara çevirir ve ritmi tutar.

- **Zaman.** Her vuruşta `time`'ı (ya da `new Date()`) okur ve `timeZone`'da saat, dakika, saniye ve gün dilimine
  ayırır. `time` olarak verilen düz bir işlev her vuruşta yeniden okunur; bir sinyal ayrıca değişince de saati
  günceller.
- **Ritim.** Ortak bir zamanlayıcı her tam saniyede, yalnızca saat ekrandayken çalışır.
- **12 ya da 24 saat.** `hour12` belirler; verilmezse saat sayfa dilinin alışkanlığını izler (`en-US` için 12 saat,
  `tr` için 24 saat). Gün dilimi metni ("AM", "PM" ya da dilin kendi sözcükleri) `Intl`'den gelir.
- **Kartlar.** Her grup bir Odometer'dır; değişen bir rakam hareket motorunda `duration` ms içinde döner; gece
  yarısında saat kartları 23'ten 00'a geri yuvarlanır. `motion={false}` ya da azaltılmış hareket kartları hemen
  değiştirir ve yanıp sönmeyi durdurur.
- Gruplar sağdan sola bir sayfada da her zaman soldan sağa saat, dakika, saniye okunur.

## Prop'lar

- `time` — zamanın: bir Date, ms cinsinden zaman damgası ya da bunların erişimcisi / sinyali. Varsayılan: sistem
  saati.
- `timeZone` — IANA dilimi (`"Europe/Istanbul"`). Varsayılan: cihazınki.
- `hour12` — AM / PM kanatlı 12 saat için `true`, 24 saat için `false`. Varsayılan: dilin alışkanlığı.
- `seconds` — saniye kartlarını göster. Varsayılan true.
- `separator` — gruplar arasındaki metin. Varsayılan `":"`; `false` ile yok.
- `blink` — ayraçlar tek saniyelerde solar. Varsayılan true.
- `size` — `"sm"` (24 px kart), `"md"` (40 px, varsayılan), `"lg"` (64 px) ya da px cinsinden kart yüksekliği.
- `color` — rakamların ve gün dilimi harflerinin tema renk belirteci. Varsayılan: kartların beyaz mürekkebi.
- `duration` — bir kartın ms cinsinden dönme süresi. Varsayılan 420.
- `parts` — `{ separators, period, frame }` açık ya da kapalı.
- `motion` — `false` / `"none"`: dönme yok, yanıp sönme yok.
- `label` — okunan saatten önceki erişilebilir ad. Varsayılan "Clock".
- `class` — köke (`m-flipclock`) eklenen sınıf.

## Olaylar

- `onTick(date)` — saat ekrandayken saniyede bir, gösterilen zamanla çağrılır.

## Örnek

```tsx
import { FlipClock } from "march/data";

function Countdown(props: { endsAt: number; onDone: () => void }) {
  // a duration shown as a UTC time: 01:05:09 means one hour, five minutes and nine seconds left
  const left = () => Math.max(0, props.endsAt - Date.now());
  return <FlipClock
    time={left}
    timeZone="UTC"
    hour12={false}
    size="lg"
    color="warning"
    label="Time left"
    onTick={() => { if (left() === 0) props.onDone(); }}
  />;
}
```

## Erişilebilirlik ve klavye

Saat, sayfanın dilinde dakikaya kadar zamanı taşıyan "<label>: <saat>" adlı bir `role="img"`'dir; örneğin "Clock:
14:05". Ad dakikada bir değişir ve kartlar hiçbir zaman tek tek okunmaz. Odak almaz, klavye etkileşimi yoktur.
Azaltılmış harekette kartlar dönmeden değişir ve hiçbir şey yanıp sönmez.

## Sık yapılan hatalar

- `time={new Date()}` vermek: sabit bir Date sabit bir saat gösterir. `time`'ı hiç verme ya da bir işlev veya sinyal
  ver.
- Yerel saat diliminde geri sayım: zaman damgası olarak verilen bir süre `"UTC"`'de gösterilmelidir; yoksa diliminin
  farkı eklenir.
- Geri sayımda 23 saatten fazlasını beklemek: saat günün bir anını gösterir; daha uzun süreler için günleri ayrıca
  göster.
- `timeZone`'a şehir adı yazmak: IANA kimliği olmalıdır.
