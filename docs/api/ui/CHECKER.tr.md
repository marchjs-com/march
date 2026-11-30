`CHECKER`, `"m-checker"` metnidir: March'ın ortak tek dama deseni zemininin sınıf adı; tasarım araçlarında saydam bir
rengin arkasında gördüğün gri-beyaz karelerdir. İçeriği kısmen saydam olabilecek her elemente (renk örneği, saydamlık
kaydırıcısının izi, bir PNG'nin arkasındaki sahne) koy; kullanıcı ne kadar saydam olduğunu görsün. Sınıfı elle yazmak
yerine sabiti kullanmak, uygulamandaki ve March'taki tüm dama desenlerini aynı tutar.

## Ne zaman kullanılır

- Saydamlık gösteren ve `Swatch` olmayan bir element (Swatch, `checker={false}` verilmedikçe deseni zaten çizer):
  saydamlık izi, resim önizlemesi, gradyan sahnesi.
- Düz içerikte süs olarak değil: üstünde saydam bir şey yoksa desen yalnızca gürültüdür.

## Nasıl çalışır

Sınıf Swatch'ın stil dosyasında (`swatch.css`) tanımlıdır; `CHECKER`'ı `march/ui`'den içe aktarmak bu CSS'i de getirir.
Bir `repeating-conic-gradient` zemini kurar; boyutu ve renkleri elementte ya da herhangi bir üst öğede ezebileceğin özel
özelliklerden gelir:

- `--m-checker-size` — bir kare çiftinin boyu (varsayılan `.5rem`).
- `--m-checker-a` — koyu kare (varsayılan `var(--m-surface-3)`).
- `--m-checker-b` — açık kare (varsayılan `var(--m-surface)`).

Renkler tema yüzeylerinden geldiği için desen açık ve koyu temaya kendiliğinden uyar. GradientEditor ve ImageCropper
aynı sınıfı kendi boyutlarıyla kullanır.

## Örnek

```tsx
import { CHECKER } from "march/ui";

function OpacityPreview(props: { color: string; alpha: number }) {
  // the checkerboard sits under a layer painted with the colour at the chosen opacity
  // style objects only: March refuses string styles (CSP)
  return <div class={CHECKER} style={{ "--m-checker-size": "1rem", position: "relative", height: "6rem" }}>
    <div style={{ position: "absolute", inset: "0", background: props.color, opacity: props.alpha }} />
  </div>;
}
```

## Sık yapılan hatalar

- Aynı elemente `background` vermek: dama desenini siler. Rengi bir alt katmana (yukarıdaki gibi) ya da ikinci bir
  zemin katmanı olarak boya.
- Metin karşıtlığı için kendi zemin rengi gereken bir elemente `CHECKER` koymak: metin karelerin üstünde kalır. Deseni
  örneğe koy, etikete değil.
