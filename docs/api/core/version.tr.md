`version`, çalışan March kitaplığının sürümünü tutan bir dizedir, örneğin `"0.3.0"`. Sinyal değil, düz bir sabittir.
Paketin kendi sürüm numarasını izler ve March yayımlandığında değişir.

## Ne zaman kullanılır

- Sürümü "Hakkında" kutusunda, altbilgide ya da hata raporunda göstermek: `March {version}`.
- Açılışta günlüğe yazmak ya da hata raporlarına eklemek; hangi sürümün başarısız olduğunu bilirsin.
- Desteklemediği sürümde çalışmayı reddetmesi gereken bir eklenti: onunla karşılaştır.
- Özellik tespiti için özelliğin kendisini sına (`typeof something === "function"`); sürüm numarası daha zayıf bir
  kılavuzdur.

## Nasıl çalışır

`version`, çekirdek girişte (`src/index.ts`) bir dize sabiti olarak bir kez tanımlanır. Yalnızca `march`'tan dışa aktarılır;
çalışma anında onu okuyan bir şey yoktur ve içe aktarmak en fazla birkaç bayt ekler. Değer anlamsal sürüm dizesidir
(`major.minor.patch`). March `0.x` olduğu sürece minor sürümler davranışı hâlâ değiştirebilir; bu yüzden yalnızca major'a
değil dizenin tamamına ya da minor kısmına bak. Sabit olduğu için güncelleme tetiklemez.

## Örnek

```tsx
import { version } from "march";

// shown in a footer
function Footer() {
  return <footer>Built with March {version}</footer>;
}

// attached to an error report
window.addEventListener("error", (e) => {
  navigator.sendBeacon("/log", JSON.stringify({ message: e.message, march: version }));
});

// a plugin guard: needs 0.3 or later in the 0.x line
const [major, minor] = version.split(".").map(Number);
if (major === 0 && (minor ?? 0) < 3) throw new Error(`This plugin needs March 0.3+, found ${version}`);
```

## Sık yapılan hatalar

- Dize işleçleriyle karşılaştırmak (`version >= "0.10.0"`): metin olarak `"0.3.0" > "0.10.0"` olur. Parçala ve sayıları
  karşılaştır.
- Özelliklere göre dallanmak için kullanmak: özelliğin kendisini sına; paketlenmiş bir kopyanın sürümü beklediğinden farklı
  olabilir.
- Uygulamanın ya da `march/ui` parçalarının sürümü olmasını beklemek: yalnızca çekirdek kitaplığınkidir.
