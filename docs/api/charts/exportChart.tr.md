`exportChart`, bir grafiği tek çağrıyla PNG, SVG ya da CSV olarak dışa aktarır ve dosyayı tarayıcıda kaydeder. Grafik araç
çubuğundaki dışa aktarma menüsünün arkasındaki fonksiyondur; kendi "İndir" düğmenizi yaparken doğrudan çağırın.

## Ne zaman kullanılır

- Grafiği indiren bir düğme ya da menü öğesi: `exportChart`.
- Kaydetmeden bayt ya da metne ihtiyaç varsa (yüklemek, önizlemek, kopyalamak): aynı çağrı `download: false` ile ya da özel
  yardımcılar **svgText**, **csvText**, **pngBlob**.
- Yalnızca kullanıcıların grafiği dışa aktarabilmesi isteniyorsa: grafiğin kendi dışa aktarma prop'unu ayarlayın, araç
  çubuğunu kullanın.

## Nasıl çalışır

`format` yardımcıyı seçer: `"png"` → `pngBlob(root, scale, background)`, `"svg"` → `svgText(root, background)`, `"csv"` →
`csvText(root)`. `download` `false` değilse sonra `<filename>.<format>` adlı bir dosyayı uygun MIME türüyle, geçici bir bağlantı
ve nesne URL'siyle kaydeder (sayfada hiçbir şey kalmaz). Kurduğu şeyi her zaman döndürür; kaydettikten sonra da sonucu
kullanabilirsiniz.

Dönen promise PNG oluşturma başarısız olursa reddedilir (bkz. `pngBlob`). SVG ve CSV sorunları hata fırlatmaz; svg'si ya da
tablosu olmayan grafik boş string ve boş dosya üretir.

## Parametreler

- `root` — grafik sarmalayıcısı ya da svg (veri tablosu svg'nin yanında durduğu için CSV sarmalayıcı ister).
- `format` — `"png"`, `"svg"` ya da `"csv"`.
- `o` — seçenekler:
  - `filename` — uzantısız ad (varsayılan `"chart"`).
  - `scale` — PNG piksel oranı (varsayılan 2).
  - `background` — PNG / SVG arka planı; varsayılan yüzey rengi, arka plansız için `"transparent"`.
  - `download` — kaydetmeden kurup döndürmek için `false`.

## Dönüş değeri

`Promise<Blob | string>`: `"png"` için `Blob`, `"svg"` ve `"csv"` için metin.

## Örnek

```tsx
import { Button } from "march/ui";
import { exportChart } from "march/charts";

export function ExportBar(props: { chart: () => HTMLElement | null }) {
  const save = (format: "png" | "svg" | "csv") => {
    const el = props.chart();
    if (el) void exportChart(el, format, { filename: "revenue-2026", scale: 3 });
  };
  return (
    <div>
      <Button on:click={() => save("png")}>PNG</Button>
      <Button on:click={() => save("svg")}>SVG</Button>
      <Button on:click={() => save("csv")}>CSV</Button>
    </div>
  );
}
```

## Sık yapılan hatalar

- `"csv"` için svg vermek: veri tablosu onun içinde değildir.
- `"png"`'nin reddedilen promise'ini yok saymak (çoğunlukla `img-src blob:` olmayan CSP).
- Dosya uzantısının `filename`'den geleceğini sanmak: sizin yerinize eklenir, yazmayın.
