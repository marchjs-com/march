`threadPath`, bir öğenin ThreadNav ağacında nerede durduğunu bulur. Ağacı ve bir id'yi verirsin; üst düzey bölümden
öğeye kadar inen öğe zincirini döndürür: `[bölüm]`, `[bölüm, kategori]` ya da `[bölüm, kategori, sayfa]`. ThreadNav
`value` için hangi boncuğu, kategoriyi ve sayfayı işaretleyeceğini bununla bilir ve `onNavigate`'in ikinci
argümanı olarak aynı türden bir yol verir. Aynı soruyu kendi kodun da yanıtlayabilsin diye dışa aktarılmıştır: bir
sayfa başlığı kurmak ("Forms · Components"), kırıntılar göstermek ya da bir başlık için bölümün rengini seçmek.

## Parametreler

- `items` — ThreadNav'a verilen ağaç: her öğesinin `children`'ı olabilen `ThreadNavItem[]`. ThreadNav üç düzey çizse
  de her derinlik aranır.
- `id` — aranan id. `null`, `undefined` ve `""` hemen boş bir yol döndürür.

## Dönüş değeri

En dıştaki öğeden o id'ye sahip öğeye kadar yeni bir `ThreadNavItem[]` dizisi (ağaçtaki aynı nesneler, kopya değil).
id bulunmazsa boştur. Arama `items` sırasıyla derinlik öncelidir ve o id'ye sahip ilk öğe kazanır; bu yüzden id'ler
tüm ağaçta benzersiz olmalıdır.

## Örnek

```ts
import { threadPath, type ThreadNavItem } from "march/ui";

const tree: ThreadNavItem[] = [
  { id: "ui", label: "Components", color: "brand-blue", children: [
    { id: "ui/forms", label: "Forms", children: [{ id: "ui/forms/input", label: "Input", href: "/ui/forms/input" }] },
  ] },
];

const trail = threadPath(tree, "ui/forms/input");
// ["Input", "Forms", "Components"] → "Input · Forms · Components"
document.title = trail.map((x) => x.label).reverse().join(" · ");
const accent = trail[0]?.color;   // the section's colour token
```

## Sık yapılan hatalar

- Uzunluğa bakmadan `path[path.length - 1]` okumak: bilinmeyen bir id `[]` verir.
- Büyük bir ağaçta sık dönen bir döngüde çağırmak: her seferinde ağacı dolaşır. id'ye bağlı bir `computed` içinde bir
  kez hesapla.
- `href`'e göre eşleşmesini beklemek: yalnız `id`'ye bakar.
