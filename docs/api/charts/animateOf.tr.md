`animateOf`, bir grafiğin `animate` prop'unu tek biçime indirger. Her grafik `animate` olarak `true`, `false`, bir easing
adı, bir seçenek nesnesi, bir fonksiyon ya da bunlardan birini tutan bir sinyal alır. `animateOf` sinyal biçimini o anki
değerine çevirir, diğer biçimlere dokunmaz; böylece grafiğin geri kalan kodu prop'u düz bir değer gibi okuyabilir.

Grafik bileşeni ve özel işaret yazanlar için bir yapı taşıdır. Uygulama kodunda çağırmazsınız: `animate`'i doğrudan
grafiğe verirsiniz.

## Ne zaman kullanılır

- `animate` kabul eden kendi grafik bileşeninizi yazıyorsanız ve yerleşik grafiklerle aynı prop biçimlerini istiyorsanız:
  çizim yapan etki ya da erişicinin içinde `animateOf(props.animate)` çağırın, sonucu `motionOf`, `tween`, `presence` veya
  `playMarks`'a verin.
- Yalnız tek bir işaretin seçeneklerini çözmek istiyorsanız: `animateOf`'un döndürdüğü değerle **motionOf** kullanın.

## Nasıl çalışır

- `typeof p === "function"` ve `p.length === 0` ise prop reaktif bir erişicidir (sinyal, türetilmiş değer ya da
  `animate={$fast}` için derleyicinin ürettiği fonksiyon). Çağrılır; bu yüzden `animateOf`'u bir etkinin içinde çağırmak o
  etkiyi sinyale abone eder.
- Parametre bildiren bir fonksiyon (`({ index, key, phase }) => ...`) işaret başına biçimdir. Olduğu gibi döner ve sonra
  `motionOf` tarafından her işaret için bir kez çağrılır.
- Diğer her şey (`true`, `false`, `"out"`, `{ stagger: 40 }`, `null`, `undefined`) aynen döner.

Fonksiyon yalnız prop'u okur, animasyon başlatmaz.

## Parametreler

- `p` — bir `AnimateProp` (`boolean | string | AnimateOptions | ((ctx) => ...) | null | undefined`) ya da bunlardan birini
  döndüren, argümansız bir fonksiyon.

## Dönüş değeri

Bir `AnimateProp`; asla argümansız fonksiyon değil.

## Örnek

```ts
import { effect } from "march";
import { animateOf, motionOf } from "march/charts";

let $animate: boolean | string = "out";

effect(() => {
  // reads the signal, so this effect reruns when the chart's `animate` changes
  const how = animateOf(() => $animate);
  const m = motionOf(how, { index: 0, key: "a", phase: "update" });
  console.log(m); // { easing: "out", duration: 600, delay: 0 }
});
```

## Sık yapılan hatalar

- Parametresiz bir işaret-başına fonksiyon vermek: `() => ({ stagger: 40 })` uzunluğu 0 olduğu için erişici sayılır, bir kez
  çağrılır ve sonucu tüm işaretlere uygulanır. İşaret başına davranış için bağlam parametresini (kullanmasanız da) yazın.
- `animateOf`'u etkinin dışında bir kez çağırıp sonucu saklamak: sinyalin sonraki değişiklikleri kaçırılır.
