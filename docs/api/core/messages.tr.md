`messages(locale, dict)` bir dil için **çevirileri kaydeder**: anahtardan metne bir sözlük. Çağırdıktan sonra `t("key")`
(ve derleyicinin i18n metinleri) o dilin metnini döndürebilir. Birleştirir: aynı dil için tekrar çağırmak diğer anahtarları
düşürmeden anahtar ekler ve üzerine yazar.

## Ne zaman kullanılır

- Küçük sözlükleri uygulamayla paketlemek: `messages("en", { … })`, `messages("tr", { … })`.
- Çalışma zamanında metin eklemek ya da yamalamak (bir eklenti, sunucudan gelen değişiklik, bir test).
- Yalnız seçildiğinde yüklenmesini istediğin büyük bir dil için bunun yerine `loadLocale("de", () => import("./de.js"))`
  (`march/i18n`'den) kullan; `setLocale("de")` onu ilk kullanımda yükler.

## Nasıl çalışır

`messages(loc, dict)`, `loc` için `{ ...mevcut, ...dict }`'i tüm uygulamanın paylaştığı kayıt defterinde saklar ve dahili
bir sürüm sinyalini artırır. Zaten bir şey çeviren her şey (sayfadaki her `t(...)` metni) o sürümü okumuştur; bu yüzden
yeniden çalışır ve yeni metni bulur: **metinler canlı güncellenir**, sayfa çizildikten sonra kaydetsen bile.

`dict`, `anahtar → ileti` düz bir nesnedir. İleti düz metin olabilir ya da ICU tarzı yer tutucular kullanabilir:
`{name}`, `{n, plural, one {# item} other {# items}}`, `{g, select, female {…} other {…}}`, `{n, number}`, `{d, date}`.
Derleyicinin i18n seçeneğinde anahtarlar JSX'te yazdığın kaynak metinlerdir (`"Save"` → `"Kaydet"`), ifadeler için `{0}`
yer tutucularıyla.

Dil adı doğrulanmaz: `"tr"`, `"tr-TR"` ya da `"x-pirate"` kayıt defterinin yalnızca anahtarlarıdır. Arama önce tam dili, sonra
temel dili (`"pt-BR"` → `"pt"`), sonra yedek dili dener.

## Parametreler

- `loc` — kayıt yapılacak dil kodu.
- `dict` — `Record<string, string>`; anahtardan iletiye. Var olanın üzerine birleştirilir.

## Dönüş değeri

`void`.

## Örnek

```tsx
import { messages, setLocale, t } from "march";

messages("en", {
  "cart.items": "{n, plural, =0 {Your cart is empty} one {# item} other {# items}}",
  "greet": "Welcome back, {name}",
});
messages("tr", {
  "cart.items": "{n, plural, =0 {Sepetiniz boş} other {# ürün}}",
  "greet": "Tekrar hoş geldin, {name}",
});

function Cart(props: { count: number; user: string }) {
  return <p>{t("greet", { name: props.user })} — {t("cart.items", { n: props.count })}</p>;
}

// later, e.g. after loading a patch from the server: merged, texts update
messages("tr", { greet: "Hoş geldin, {name}" });
setLocale("tr");
```

## Sık yapılan hatalar

- Bir dil için kayıt yapıp ona hiç geçmemek: metinler yalnız `setLocale("tr")`'den sonra görünür.
- `dict`'e nesne ya da iç içe anahtar koymak: düzdür (`"cart.items"` sadece bir metin anahtarıdır).
- Eksik anahtarın hata fırlatmasını beklemek: temel dile, yedek dile, sonra anahtarın kendisine düşer. Listelemek için
  `missing()` kullan.
