`actionButtons`, sade bir eylem tanımı listesini gerçek `Button` öğelerine çevirir. `Hero`'nun düğmelerini çizerken
kullandığı küçük yardımcıdır: `SectionHead`, `CtaBand` ve `Pricing`'in de kullandığı `sectionActions` işlevinin üzerine
ince bir sarmalayıcıdır ve düğmeleri bir hero'nun istediği büyük boyuta ayarlar.

Eylemleri veri olarak (`{ label, href }`) yazarsınız, karşılığında düğmeler alırsınız; her `Button`'ı elle kurmazsınız ve
sayfanın her yerinde aynı "ilk düğme ana eylemdir" kuralı geçerli olur.

## Ne zaman kullanılır

- Kendi açılış bloğunuzu (özel bir hero, bir afiş) yazıyorsunuz ve yerleşik blokların çizdiği düğmelerin aynısını
  istiyorsunuz: `actionButtons(actions)` çağırın, sonucu işaretlemenize koyun.
- `sm` boyutunda düğme gerekiyor: aynı alt yoldaki `sectionActions(actions, "sm")` işlevini kullanın; `actionButtons`
  yalnız `"md"` ve `"lg"` kabul eder.
- Tek bir sabit düğme çiziyorsunuz: doğrudan `<Button>` yazın; yardımcı, liste için işe yarar.

## Nasıl çalışır

Listenin her girdisini dolaşır:

- Zaten bir DOM düğümü olan girdi (kendi yaptığınız bir `Button`, bir `<a>`, bir arama kutusu) olduğu gibi geçirilir.
- Diğer her girdi bir `SectionAction`'dır: `{ label, href?, onClick?, variant?, icon?, iconEnd? }`. Bu etiketle bir
  `Button` olur. `href` düğmeyi bağlantı yapar, `onClick` tıklama işleyicisidir, `icon` / `iconEnd` etiketten önce /
  sonra çizilir.
- Girdide `variant` verirseniz o kazanır. Vermezseniz **ilk** girdi `primary`, diğerleri `secondary` olur; yani bir eylem
  satırında her zaman tek bir ana düğme bulunur.

Sonuç doğrudan JSX alt öğesi olarak koyabileceğiniz bir dizidir; çağrıldığında bir kez hesaplanır.

## Parametreler

- `actions` — liste (`readonly (SectionAction | Node)[]`) ya da `undefined` (boş dizi döner).
- `size` — `"lg"` (varsayılan) ya da `"md"`. Üretilen her düğmeye aktarılır.

## Dönüş değeri

Düğme öğelerinden ve olduğu gibi geçirdiğiniz düğümlerden oluşan bir `unknown[]`; alt öğe olarak kullanılmaya hazırdır.

## Örnek

```tsx
import { actionButtons } from "march/landing";
import { arrowRight } from "march/icons";

function Banner() {
  return <aside class="banner">
    <h2>Ship your first screen today</h2>
    <div class="banner-actions">
      {actionButtons([
        // first entry: primary button, navigates to /start
        { label: "Get started", href: "/start", iconEnd: arrowRight },
        // later entries are secondary unless you set a variant
        { label: "Watch the demo", onClick: () => console.log("demo") },
        { label: "Delete everything", variant: "danger", onClick: () => console.log("nope") },
      ], "md")}
    </div>
  </aside>;
}
```

## Sık yapılan hatalar

- Yardımcının reaktif olmasını beklemek: liste bir kez okunur. Değişen bir liste için çağrıyı bir işlev alt öğesine
  sarın (`{() => actionButtons($actions)}`).
- Düz metin vermek: yalnız `SectionAction` nesneleri ve gerçek DOM düğümleri kabul edilir; çıplak bir metin eylem nesnesi
  sayılır ve boş bir düğme çıkar.
- `Hero`, `CtaBand` ya da `Pricing` düğmeleri için kullanmak: bu bloklar zaten onu çağırır; onlara `actions` prop'unu verin.
