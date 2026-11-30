`Compass`, bir yönü (derece cinsinden, 0 = kuzey, saat yönünde) pusula gülü üzerinde gösterir. İki biçimde okunur.
`mode="rose"` (varsayılan) kipinde gül, üstteki sabit yön çizgisinin (lubber line) altında döner; gemi ya da uçak
pusulasında olduğu gibi yön, çizginin altında duran değerdir. `mode="needle"` kipinde gül sabit kalır ve üzerinde iki
renkli bir ibre döner; yürüyüş pusulası ya da rüzgâr kadranı gibi. Ana yön harfleri sayfanın dilindedir, bir hedef
işareti tutulacak rotayı gösterebilir ve yuvarlanan gösterge "045° KD" yazar. Kart sönümlü bir yayla hareket eder ve
her zaman kısa yoldan döner.

## Ne zaman kullanılır

- Gemi, uçak, dron ya da aracın yönü; haritanın yönelimi; rüzgâr yönü: **Compass**.
- Yön olmayan bir açı (vana konumu, kadran ayarı): `sweep={360}` ile **Gauge**.
- Bir cümle ya da tablo içindeki yön: `normHeading` ve kendi harflerinle metin olarak biçimlendir.
- Yunuslama ve yatış: **AttitudeIndicator**.

## Nasıl çalışır

Compass, kuzeyden başlayan ve dönen 0–360° ölçekli (`sweep={360}`, `start={0}`, `wrap`) bir Gauge'dur. Gül kipi
Gauge'un `turn`'ünü kullanır (ölçek sabit çizginin altında `-heading` kadar döner); ibre kipi iki sessiz Gauge
`needles` ibresi kullanır (renkli kuzey yarısı ve soluk güney yarısı); hedef işareti, Gauge'un bir sayıya konmuş
`peak` işaretidir; gösterge bir CountRoll'dur.

- Yön `heading`'den (canlı) okunur ve her sayı geçerlidir: `-90` batı, `450` doğudur. İçeride `unwrap` ile kesintisiz
  tutulur; 350° → 10° geçişi 20° ileri döner, asla 340° geri değil.
- Çentikler: `points={4}` ile her 30°'de bir ana çentik; ana yönlerde K, D, G, B, aralarda 3, 6, 12, 15… (derecenin
  onda biri) yazar. `points={8}` ile her 45°'de bir ana çentik; K, KD, D, GD… yazar.
- Gösterge ve okunan değer yönü tam dereceye yuvarlar, üç haneye tamamlar ve en yakın yön adını ekler: "045° KD".
- `motion={false}` ya da azaltılmış hareket kartı hemen döndürür.

## Prop'lar

- `heading` — derece, 0 = kuzey, saat yönünde; her sayı olur (zorunlu; canlı).
- `mode` — `"rose"` (varsayılan) ya da `"needle"`. Canlı.
- `bearing` — gülde işaretlenen hedef rota, derece; yoksa `null`. Erişilebilir ada da eklenir ("Compass, bearing
  120° D").
- `points` — `4` (varsayılan) ya da `8`. Göstergenin kaç yön adı kullanacağını da belirler.
- `cardinals` — kuzeyden saat yönünde kendi yön adların (4 ya da 8 öğe): `["K", "D", "G", "B"]`. Varsayılan: çevrilmiş
  N, E, S, W (ve NE, SE, SW, NW).
- `readout` — `true` (varsayılan, yuvarlanan "045° KD"), `(heading) => düğüm` (heading 0–360 arası) ya da `false`.
- `color` — kuzey ibresinin, yön çizgisinin ve hedef işaretinin tema renk belirteci. Varsayılan `"danger"`.
- `size` — px cinsinden genişlik. Varsayılan 220.
- `parts` — parçaları kapat: `face`, `ticks`, `labels`, `lubber`, `bearing`, `readout`, `hub`, `glass`. Bir kez
  okunur.
- `motion` — `false` / `"none"`: animasyon yok.
- `label` — erişilebilir ad. Varsayılan "Compass".
- `class` — köke eklenen sınıf (kök: `m-compass`, ayrıca `m-compass-rose` ya da `m-compass-needle`).

## Örnek

```tsx
import { Compass } from "march/data";
import { Segmented } from "march/ui";

function Navigation(props: { heading: () => number; course: () => number | null }) {
  let $mode: "rose" | "needle" = "rose";
  return <div class="nav">
    {/* the rose turns under the lubber line; the bearing marker shows where to steer */}
    <Compass heading={props.heading} bearing={props.course} points={8} mode={$mode} label="Heading" />
    <Segmented bind:value={$mode} size="sm" aria-label="Compass mode" options={[
      { value: "rose", label: "Rose" },
      { value: "needle", label: "Needle" },
    ]} />
  </div>;
}
```

## Erişilebilirlik ve klavye

İçteki kadran, 0'dan 360'a bir `role="meter"`'dır; değer metni sözcüklerle yöndür ("045° KD") ve saniyede en fazla dört
kez güncellenir; hedef rota adın bir parçasıdır. Pusula odak almaz, klavye etkileşimi yoktur. Azaltılmış harekette
kart yaysız döner.

## Sık yapılan hatalar

- `heading={370}`'i hata sanmak: her sayı geçerlidir ve 010° olarak gösterilir.
- `points={8}` ile 4 `cardinals` (ya da `points={4}` ile 8) vermek: adlar göstergedeki yön adlarını, `points` ise
  çentikleri belirler; ikisini uyumlu tut.
- Rüzgâr yönünü gül kipiyle göstermek: rüzgâr kadranı genelde kuzeyi yukarıda tutar. `mode="needle"` kullan.
- `parts`'ı yerleştikten sonra değiştirmek: bir kez okunur.
