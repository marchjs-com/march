`HorizontalScroll`, dikey kaydırmayı yatay harekete çevirir. Ziyaretçi sayfada aşağı kaydırırken bölüm ekrana sabitlenir
ve panelleri sağdan sola kayar; son panel bölümün bittiği anda tam olarak gelir. Bir dizi vaka çalışmasını, adımı ya da
özelliği liste olarak değil bir yolculuk olarak, ziyaretçinin zaten kullandığı fare tekerleğiyle göstermenin yoludur.

## Ne zaman kullanılır

- Sırayla görülmesi gereken kısa bir panel dizisi (3 ila 7), örneğin adımlar ya da vaka çalışmaları: **HorizontalScroll**.
- Parmakla serbestçe gezilen, sabitlenmeyen bir şerit: `pinned={false}` ile `HorizontalScroll` ya da düz bir scroll-snap
  kapsayıcı.
- Metin kayarken görseli değişen bir hikâye: `ScrollStory`.
- Sonsuz kayan logo şeridi: `LogoCloud variant="marquee"`.

## Nasıl çalışır

Bileşen, sabitlenen bir sahne, panellerinizi taşıyan bir şerit ve varsayılan olarak bir ilerleme çizgisi içeren bir
`<section class="m-hs">`'dir. Şeridi ölçer: sığmayan fazla genişlik (`overflow`) bölümün ek yüksekliği olur; böylece o
kadar piksel aşağı kaydırmak şeridi aynı miktarda yana taşır. Hareket çekirdeği bölümün geçişini bildirir (üstü görüntü
alanının üstüne ulaştığından sonu altına ulaşana kadar) ve şerit bir `translate3d` dönüşümüyle taşınır; yani kaydırırken
yeniden yerleşim olmaz. Paneller ya da ekran boyutu değişince bir `ResizeObserver` yeniden ölçer.

- **Yön.** Sağdan sola yazıda şerit ters yöne hareket eder.
- **Yerel kip.** Dokunmatik ekranlarda (`(hover: none)`), azaltılmış harekette ya da `pinned={false}` ile sabitleme olmaz:
  bölüm tutunma noktalı sıradan bir yatay kaydırıcıya dönüşür. `is-native` sınıfı bu durumu işaretler ve karar canlı olarak
  yeniden değerlendirilir.
- **Paneller.** Her alt öğe bir paneldir; metin ya da sayı alt öğe düz bir metin kartı olarak çizilir (veriden gelen
  başlıklar için kullanışlı). Panel genişliği `panel`'dir (herhangi bir CSS uzunluğu; varsayılan `min(80vw, 32rem)`).
- **İlerleme.** Panellerin altındaki çizgi sabitlenmiş geçişi izler (`progress={false}` gizler).
- `label` bölüme erişilebilir ad ve `region` rolü verir; verilmezse bölümün rolü yoktur.

## Prop'lar

- `children` — paneller.
- `panel` — panel genişliği (CSS uzunluğu).
- `label` — bölgenin erişilebilir adı.
- `progress` — ilerleme çizgisi (varsayılan true).
- `pinned` — sabitle ve sayfa kaydırmasıyla taşı (varsayılan true); `false`: her zaman yerel kaydırıcı.
- `class` — bölüme (`.m-hs`) ek sınıf.

## Örnek

```tsx
import { HorizontalScroll } from "march/landing";
import { Card } from "march/ui";

function Cases() {
  const cases = [
    { name: "Atlas Bank", result: "Load time down 60 %" },
    { name: "Nova Health", result: "Booking conversion up 22 %" },
    { name: "Kite Mobility", result: "One codebase for web and app" },
  ];
  return <HorizontalScroll label="Case studies" panel="min(80vw, 28rem)">
    {cases.map((c) => <Card>
      <h3>{c.name}</h3>
      <p>{c.result}</p>
    </Card>)}
  </HorizontalScroll>;
}
```

## Erişilebilirlik ve klavye

Yerel kip normal bir kaydırılabilir alandır; sabitlenmiş kipi sayfa kaydırması yönetir, dolayısıyla klavyeyle kaydırma
(Space, Page Down, oklar) her zamanki gibi çalışır. Tüm paneller DOM'da kalır, ekran okuyucular onları sırayla okur.
Bölümün bir bölge olarak duyurulması için `label` verin.

## Sık yapılan hatalar

- Çok uzun paneller koymak: sahne bir ekran yüksekliğindedir; görüntü alanından yüksek paneller kesilir.
- Yalnız bir ya da iki panel kullanmak: sabitlenecek bir şey yoktur; düz bir satır kullanın.
- `overflow: hidden` ya da kendi kaydırması olan bir öğenin içine koymak: sabitleme sayfa kaydırmasına bağlıdır.
- Telefonda aynı deneyimi beklemek: dokunmatik ekranlar her zaman tutunma noktalı yerel kaydırıcıyı alır.
