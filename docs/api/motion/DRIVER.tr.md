`DRIVER`, özellik anahtarı olarak kullanılan benzersiz bir semboldür (`Symbol.for("m.motion.driver")`). Bu anahtarın altında bir
sürücü (driver) taşıyan nesne, hareket motoruna "beni bu sürücüyle animasyonla" demiş olur; kayıt gerekmez. `canvas2d()`,
`webgl()` ve `cssVars()` hedeflerini böyle kurar.

Yeni tür animasyon hedefleri yazanlar için bir yapı taşıdır. Uygulama kodunda hazır hedefleri kullanırsınız; anahtara
dokunmazsınız.

## Ne zaman kullanılır

- Doğrudan `timeline().add`'e verebileceğiniz ve her zaman belirli bir sürücüyü kullanan bir hedef nesne (3B nesne, grafik, SVG
  yardımcısı) oluşturmak istiyorsanız: sürücüyü nesnenin içinde `[DRIVER]` altına koyun.
- Bir koşula uyan her nesne için motorun sürücü seçmesini istiyorsanız: sürücüyü küresel olarak kaydeden **defineDriver**.

## Nasıl çalışır

Motor bir etkiyi oynatırken `driverFor(target)` ister; sıra şöyledir:

1. Hedef `[DRIVER]` özelliği olan bir nesneyse o sürücü kullanılır. Başka hiçbir şey sorulmaz.
2. Aksi halde `defineDriver` ile kaydedilen sürücülere sorulur (`supports(target)`), en son kaydedilen önce.
3. Aksi halde yerleşik DOM sürücüsü (öğeler için).
4. Aksi halde nesne sürücüsü (sayıları yerinde yazılan düz nesne, dizi ya da typed array).

`[DRIVER]` için yazılan sürücünün de bir `Driver` arayüzü olması gerekir (`name`, `supports`, `apply` ve isteğe bağlı üyeler);
motor, kendi sürücüsünü taşıyan hedef için `supports`'u çağırmaz.

## Örnek

```ts
import { DRIVER, timeline, type Driver } from "march/motion";

// A driver for a Web Audio gain node: the engine samples a track and calls apply()
const gainDriver: Driver<{ node: GainNode }> = {
  name: "gain",
  supports: () => false,   // never asked: targets carry the driver themselves
  apply: (t, track) => { t.node.gain.value = track.out[0]!; },
  read: (t) => t.node.gain.value,
};

export function volume(node: GainNode) {
  return { node, [DRIVER]: gainDriver };
}

// Fade the volume in over one second, under the global speed and pause
timeline().add(volume(audioGain), { gain: [0, 1] }, { duration: 1000 }).play();
```

## Sık yapılan hatalar

- Sembol yerine `"m.motion.driver"` metnini kullanmak: anahtar `Symbol.for(...)`dur; `DRIVER`'ı içe aktarın.
- DOM öğelerinde sarmalamadan `[DRIVER]` beklemek: öğeyi sürücüyü taşıyan bir nesneye sarın.
