`addControls(api, region, nodes, base = 10)`, bir düğümü ya da düğüm listesini bir düzenin bölgesine artan `order`
değerleriyle koyar: ilki `base`, sonraki `base + 1` alır ve böyle sürer. `Layout`'un `corners` prop'u (taban 10) ve
`Page`'in kendi `corners`'ı (taban 20; böylece aynı köşede sayfanın denetimleri düzeninkilerden sonra gelir) bu
yardımcıyı kullanır. Layout üzerine kurulan bileşenler için dışa açılmıştır. Uygulama kodunda Layout'a ya da Page'e
`corners` ver ya da tek bir düğüm için `useLayout().add(region, node, order)` çağır.

## Nasıl çalışır

`nodes` bir listeye çevrilir: dizi olduğu gibi kalır, tek bir değer tek öğeli liste olur; `null`, `undefined` ya da
`false` boş liste verir (`cond && <X/>` çalışır). DOM `Node`'u olan her öğe `api.add(region, node, base + i)`'ye
geçer; geri kalan her şey (metin, sayı, işlev) uyarı vermeden atlanır. Bir köşede küçük `order` köşenin kenarına daha
yakın demektir; bir bölgede (`header`, `aside`, …) düğümler sona eklenir ve sıra yok sayılır. Her düğüm çağıran bileşen
yok edilince kaldırılır. `addControls` bir şey döndürmez; onları çıkarmanın tek yolu sahibin temizliğidir.

## Parametreler

- `api` — `LayoutApi` (`useLayout()`'tan).
- `region` — bir köşe (`"top-start"`, `"top-end"`, `"bottom-start"`, `"bottom-end"`) ya da bir bölge adı.
- `nodes` — bir düğüm, düğüm listesi ya da hiçbir şey.
- `base` — ilk düğümün sırası. Varsayılan `10`.

## Örnek

```tsx
import { addControls, useLayout, Button, Badge } from "march/ui";

// An editor component that places its status and action into the page's top-end corner.
function EditorChrome(props: { save: () => void }) {
  const layout = useLayout();
  // order 30, 31: after the layout's (10…) and the page's (20…) controls in that corner
  if (layout) addControls(layout, "top-end", [
    <Badge tone="info">Draft</Badge>,
    <Button size="sm" on:click={props.save}>Save</Button>,
  ], 30);
  return null;
}
```

## Sık yapılan hatalar

- Metin vermek: `addControls(api, "top-end", "Draft")` hiçbir şey eklemez; metni bir elemente sar.
- Bir bileşenin dışında çağırmak: düğümleri sonradan kaldıracak sahip yoktur; sayfa yenilenene kadar kalırlar.
