`t`, bir mesajı etkin dile çevirir. Metni kaynak dilinde (genellikle İngilizce) yazarsın, diğer diller için çevirileri
kaydedersin; `t` metni etkin dilin mesajlarında arar ve değerlerini yerleştirir. Dili canlı izler: `setLocale("tr")`
çalıştığında `t` kullanan her metin yerinde yeniden yazılır; bileşenler yeniden yaratılmaz, durum kaybolmaz.

## Ne zaman kullanılır

- İnsanların okuduğu ve dille değişmesi gereken metinler: etiketler, başlıklar, mesajlar, bildirimler.
- Dile göre değişen çoğul ve seçimler (`1 öğe` / `3 öğe`) ve cümle içindeki sayı ya da tarihler.
- Tek bir sayıyı, tarihi ya da parayı biçimlemek için değil: onun için pipe kullan (`{price | money("EUR")}`); pipe'lar da dili
  izler.
- Derleyicinin `i18n` seçeneğiyle derlenen bir uygulamada JSX metinleri zaten aranır; kodda üretilen metinler için yine
  `t` kullanırsın.

## Nasıl çalışır

`t`'nin iki biçimi vardır:

- **Etiketli şablon:** `` t`Merhaba ${name}` ``. Anahtar, her değerin numaralı bir boşlukla değiştirildiği metindir
  (`"Hello {0}"`); bir dilin mesajlarına kaydettiğin anahtar budur.
- **Anahtar ve değerler:** `t("cart.items", { n: 3 })`. Anahtar seçtiğin herhangi bir metindir; değerler adlıdır.

Arama sırası: etkin dil (`"tr-TR"`), onun temel dili (`"tr"`), yedek dil (`setFallbackLocale` çağırmadıysan `"en"`) ve en
sonunda anahtarın kendisi; yani çevrilmemiş bir etiketli şablon da okunur metin gösterir. Bulunan mesaj, küçük bir
ICU benzeri altküme ile biçimlenir:

- `{name}`: değer metin olarak.
- `{n, plural, =0 {Boş} one {# öğe} other {# öğe}}`: dilin çoğul kurallarına göre seçer; `#` sayıdır.
- `{g, select, female {…} male {…} other {…}}`: değere göre seçer.
- `{n, number}`, `{n, number, percent|integer|currency/EUR}`, `{d, date, short|medium|long}`, `{d, time}`.

Kesme işareti sıradan bir karakterdir (ICU alıntılaması yok). Çağrı `locale` sinyalini ve mesaj sürümünü okur, bu yüzden
**canlıdır**: bir bağlama, `computed` ya da `effect` içinde dil değişince ya da mesaj eklenince yeniden çalışır. En
üstte bir kez çağırıp sabitte saklarsan o anın görüntüsüdür.

## Parametreler

- `strings`: bir şablon dizisi (etiketli biçim) ya da anahtar (metin biçimi).
- `...vals`: etiketli biçimde araya konan değerler; anahtar biçiminde adlı değerlerin tek nesnesi (`vals[0]`).

## Dönüş değeri

`string`: biçimlenmiş metin.

## Örnek

```tsx
import { t, messages, setLocale } from "march";

// translations: the key is the source text; {0} is the first ${…} value
messages("tr", {
  "Hello {0}": "Merhaba {0}",
  "cart.items": "{n, plural, =0 {Sepet boş} one {# ürün} other {# ürün}}",
});

function Header(props: { user: { name: string } }) {
  let $n = 2;
  return <header>
    <h1>{t`Hello ${props.user.name}`}</h1>
    <p>{t("cart.items", { n: $n })}</p>
    <button on:click={() => setLocale("tr")}>Türkçe</button>
  </header>;
}
```

## Sık yapılan hatalar

- Anahtarı normal metinle çalışma anı değeriyle kurmak (`t("Hello " + name)`): her ad ayrı bir anahtar olur. Etiketli
  şablonu ya da `{name}` boşluğunu kullan.
- Sonucu kurulumda saklayıp (`` const title = t`Home` ``) sonra göstermek: hiç güncellenmez; `t`'yi JSX içinde ya da
  `computed`'da çağır.
- Sözlükte olmayan anahtarı çevirip neden değişmediğini merak etmek: anahtarın kendisine döner. `missing()` arayıp
  bulunamayan anahtarları listeler.
- Mesaja HTML koymak: metin olarak eklenir, işaretleme olarak değil.
