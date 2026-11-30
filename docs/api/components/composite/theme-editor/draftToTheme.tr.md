`draftToTheme(draft, allTokens?)` bir taslağın `ThemeDef`'ini kurar: `themeCss`'e, `defineTheme` tabanlı araçlara ya da
bir tema kayıt defterine vereceğin nesne. Editörün düz verisiyle tema sistemi arasındaki köprüdür; `draftCss`,
`draftCode` ve `draftVars` bunu kullanır.

## Ne zaman kullanılır

- Taslağın stil dosyasını üretmek: `themeCss(draftToTheme(d))` (ya da taslağı da gömen `draftCss`).
- Tanımı `ThemeDef` bekleyen koda vermek: **draftToTheme**.
- Yalnız tek bir modun CSS değişkenleri: **draftVars**.

## Nasıl çalışır

Sonuç, doğrulayıp donduran `defineTheme`'den geçirilir. İki modun renkleri, `font`, `display`, `displayWeight` ve
`radius` kopyalanır; `style` yalnız varsayılandan farklı bir şey varsa eklenir (`draftStyle`); `multicolor` ve
`description` yalnız tanımlıysa; `tokens` ise `draftTokens(draft, allTokens)`'tır, yani yerleşik değerlere eşit olanlar
dışarıda kalır ve stil dosyası küçük olur. `allTokens: true` hepsini yazar; kapsamlı bir önizleme buna ihtiyaç duyar,
çünkü öğesi başka bir temanın varsayılanlarını devralmaz.

## Parametreler

- `draft` — bir `ThemeDraft`.
- `allTokens` — yerleşik değerlere eşit token'ları da yazmak için `true`. Varsayılan `false`.

## Dönüş değeri

Bir `ThemeDef`. Tanım geçersizse hata fırlatır; örneğin `draft.id` kebab-case değilse. `normalizeDraft`,
`draftFromColor` ve editörden gelen taslaklar her zaman geçerlidir.

## Örnek

```ts
import { themeCss } from "march/theme";
import { draftFromColor, draftToTheme } from "march/components/composite/theme-editor";

const def = draftToTheme(draftFromColor("#0e7490", "Ocean"));
const css = themeCss(def); // write it to themes/ocean.css at build time
console.log(def.id, Object.keys(def.tokens ?? {}).length > 0);
```

## Sık yapılan hatalar

- `My Theme` gibi bir id'yi elle yazdığın taslakta çağırmak: hata fırlatır. `slug(name)` tarzı id'ler kullan.
- Yayınlanacak stil dosyası için `allTokens: true` kullanmak: gerekenden büyük olur.
