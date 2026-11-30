`Stack` alt öğelerini art arda dizer: ya alt alta (sütun, varsayılan) ya da yan yana (satır); aralarına temanın boşluk
ölçeğinden eşit bir aralık koyar. March'ın gündelik düzen kutusudur: bir formun alanları, bir kartın satırları, bir
düğme sırası, eylemleriyle bir başlık. Birkaç adlandırılmış seçeneği olan bir flex kapsayıcıdır; her biri için
`display: flex` ve `gap`'i elle yazmazsın.

## Ne zaman kullanılır

- Tek yönde, eşit aralıklı öğeler: **Stack**.
- Satır **ve** sütunlarda öğeler (kartlar, kutucuklar, galeri): **Grid**.
- Baş ve son grubu olan, `toolbar` rolü taşıyan bir denetim çubuğu: **Toolbar**.
- Satırın geri kalanını en uca itmek (başlık solda, eylemler sağda): `justify="between"` verilmiş bir satır Stack'i ya
  da iki parçanın arasına bir **Spacer**.
- Herhangi bir elementte tek seferlik bir boşluk ya da iç boşluk ayarı: `sx` prop'u (`sx={{ gap: 2, p: 3 }}`).

## Nasıl çalışır

`Stack` bir kez çalışır ve tek bir element döndürür (`as` başka bir şey demezse `<div>`); üzerinde `m-stack` sınıfı ve
seçimler için belirteç sınıfları vardır: `m-stack-row`, `m-gap-<n>`, `m-stack-wrap`, `m-align-<x>`, `m-justify-<x>`.
Sınıf bir bağlamadır; bu yüzden `direction`, `gap`, `wrap`, `align`, `justify` ve `class` sonradan (bir sinyalden)
değişebilir ve yalnızca sınıf listesi güncellenir; `as` bir kez okunur. Sütun alt öğelerini kendi genişliğine yayar
(flex'in varsayılanı); satır, `align` vermezsen onları dikeyde ortalar. Diğer her prop (`id`, `role`, `aria-*`,
`data-*`, `onClick`, `style`) elemente geçer.

## Prop'lar

- `direction` — `"column"` (varsayılan) ya da `"row"`.
- `gap` — 0'dan 8'e bir boşluk belirteci adımı: 0 = yok, 1 = 0.25rem, 2 = 0.5rem, 3 = 0.75rem (varsayılan), 4 = 1rem,
  5 = 1.5rem, 6 = 2rem, 7 = 3rem, 8 = 4rem.
- `align` — eksene dik yerleşim (`align-items`): `"start"`, `"center"`, `"end"`, `"stretch"`, `"baseline"`. Satırda
  varsayılan `"center"`, sütunda yayılma.
- `justify` — eksen boyunca yerleşim (`justify-content`): `"start"`, `"center"`, `"end"`, `"between"` (ilk öğe başta,
  son öğe sonda, diğerleri aralara dağılır).
- `wrap` — `true`, yeri biten bir satırın bir alt satırda sürmesine izin verir.
- `as` — çizilecek etiket (`"section"`, `"ul"`, `"nav"`, `"form"`). Varsayılan `"div"`.
- `class` — köke (`.m-stack`) eklenen sınıflar.
- `children` — öğeler.

## Örnek

```tsx
import { Stack, Button, TextInput, Field } from "march/ui";

function ProfileForm(props: { save: (name: string) => Promise<void> }) {
  let $name = "";
  let $busy = false;
  const save = async () => { $busy = true; try { await props.save($name); } finally { $busy = false; } };
  // a form: fields under each other, buttons in a row at the end
  return <Stack as="form" gap={4} onSubmit={(e: Event) => { e.preventDefault(); void save(); }}>
    <Field label="Display name"><TextInput bind:value={$name} /></Field>
    <Stack direction="row" gap={2} justify="end" wrap>
      <Button type="reset">Reset</Button>
      <Button type="submit" variant="primary" loading={$busy}>Save</Button>
    </Stack>
  </Stack>;
}
```

## Erişilebilirlik ve klavye

Stack hiçbir rol ve klavye davranışı eklemez: yalnızca yerleştirir. Ona `as` ile anlam ver (liste için `<li>` alt
öğeleriyle `"ul"`, gezinme için `aria-label` ile `"nav"`, başlıkla `"section"`). Alt öğeleri asla yeniden sıralamadığı
için görsel sıra ile okuma sırası aynıdır.

## Sık yapılan hatalar

- İki ekseni karıştırmak: `align="between"` sarmalayan bir satırın satırlarını yayar (`align-content: space-between`),
  `justify="stretch"` her öğenin boş yeri paylaşmak için büyümesini sağlar, `justify="baseline"` öğeleri başa toplar. Öğeleri
  eksen boyunca yaymak için `justify="between"`, eksene dik hizalamak için `align` kullan.
- `gap`'e bir CSS uzunluğu vermek (`gap="12px"`): 0–8 arası belirteç adımı alır; tam bir uzunluk için `sx` ya da
  `style` kullan.
- İki boyutlu bir düzen için çok sayıda Stack'i iç içe koymak: **Grid** sütunları hizalı tutar.
- Aralık için her alt öğeyi fazladan bir `<div>`'e sarmak: aralığı zaten gap verir; alt öğelerdeki kenar boşlukları
  ona eklenir.
