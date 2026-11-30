`targetVars(values)`, tek bir hedefin örneklenmiş değerlerini (`sample`'ın döndürdüğünün bir girdisi), zaman
çizelgesinin önizleme öğelerinin biçimlendirildiği CSS özel özelliklerine çevirir. Eksik olan her şey için nötr değeri
koyar, üç ondalığa yuvarlar ve `setStyle` ya da bir öğenin `style`'ına hazır metinler döndürür.

| Anahtar | Özellik | Nötr değer |
|---|---|---|
| `--m-kt-x` | `x` (px) | `0` |
| `--m-kt-y` | `y` (px) | `0` |
| `--m-kt-s` | `scale` | `1` |
| `--m-kt-r` | `rotate` (derece) | `0` |
| `--m-kt-o` | `opacity` | `1` |

## Kim kullanır

`KeyframeTimeline` bunu her önizleme öğesi için her karede çağırır. `.m-kt-actor` stil sınıfı değişkenleri okur ve
`translate`, `scale`, `rotate` ve `opacity`'ye çevirir. Bileşene `renderTarget` verirsen öğen bu sınıfı alır; ek iş
olmadan hareket eder. `targetVars`'ı, bir modeli aynı değişkenlerle biçimlendirdiğin kendi öğelerinde oynatırken ya da
sayıları bir testte CSS olarak istediğinde kendin kullan.

## Örnek

```ts
import { sample, targetVars, type TimelineModel } from "march/ui";

function paintFrame(model: TimelineModel, ms: number, els: Record<string, HTMLElement>) {
  const values = sample(model, ms);
  for (const [name, el] of Object.entries(els)) {
    const vars = targetVars(values[name] ?? {});
    for (const [prop, v] of Object.entries(vars)) el.style.setProperty(prop, v);
  }
}
```

## Dikkat edilecekler

- Değişkenler birimsiz düz sayılardır; birim (`px`, `deg`) onları okuyan CSS'ten gelir. Yalnızca `m-kt-actor` stilleri
  olan (ya da onları okuyan kendi CSS'in bulunan) öğelerde bir işe yararlar.
- `{}` vermek sorun değildir, nötr görünümü verir; hata fırlatmaz.
- `rotate` derecedir ve `opacity` burada 0..1'e kırpılmaz.
