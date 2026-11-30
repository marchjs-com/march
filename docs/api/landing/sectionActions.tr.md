`sectionActions(actions, size)`, bir eylem çağrısı nesneleri listesini hazır Button'lara çevirir. `SectionHead`'in
`actions` prop'unda ve `Pricing`'in her planın `cta`'sında bunu kullanır. Eylem çağrısını veri olarak yazmak
(`{ label: "Start", href: "/start" }`) sayfaları kısa ve tutarlı tutar; her nesnenin hangi düğmeye dönüşeceğine karar
veren tek yer bu işlevdir.

## Ne zaman kullanılır

- SectionHead ile aynı `actions` verisini alan kendi landing bloğunu yazıyorsun: **`sectionActions`**.
- JSX'te düğme sırasını elle çiziyorsun: doğrudan `<Button>` yaz.
- Sayfa kodunda nadiren çağrılır; diziyi `SectionHead`, `Hero`, `CtaBand` ya da `Pricing`'e verirsin.

## Parametreler

- `actions` — `SectionAction` nesneleri ve / veya düğümlerden oluşan dizi, tek düğüm ya da `undefined`. `SectionAction`:
  `{ label, href?, onClick?, variant?, icon?, iconEnd? }`.
- `size` — Button boyutu: `"sm"`, `"md"` (varsayılan) ya da `"lg"`.

## Dönüş değeri

Düğüm dizisi (`undefined` için boş). Hazır düğüm (`nodeType` olan her şey) olduğu gibi geçer. Her eylem nesnesi, verilen
`size`, `href`, `onClick`, `icon` / `iconEnd` ve içerik olarak `label` ile bir `Button` olur. **Varyant**, nesnede
`variant` varsa odur; yoksa ilk öğe `"primary"`, diğerleri `"secondary"` olur. Sıra düğümleri de sayar; başta hazır bir
düğüm varsa ilk nesne `"secondary"` olur.

## Örnek

```tsx
import { sectionActions } from "march/landing";

function Banner() {
  const buttons = sectionActions([
    { label: "Start free", href: "/signup" },                    // primary (first)
    { label: "Talk to sales", href: "/contact" },                // secondary
    { label: "Watch demo", variant: "ghost", onClick: () => console.log("demo") },
  ], "lg");
  return <div class="banner"><h2>Ship faster</h2><div class="banner-actions">{buttons}</div></div>;
}
```

## Sık yapılan hatalar

- Boyutun bir sinyali izlemesini beklemek: düğmeler verdiğin `size` ile bir kez oluşturulur.
- Düğüm ve nesneyi karıştırıp ilk nesnenin primary olmasını beklemek: ilk *öğe* (düğüm ya da nesne) belirler.
- `label`'a JSX koyup erişilebilirliği düz metne bırakmak: metin etiketi kullan ya da ikonla birlikte metin ver.
