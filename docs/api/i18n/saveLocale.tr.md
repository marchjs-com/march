`saveLocale(code, key?)` seçilen dili `localStorage`'a yazarak bir sonraki ziyaret için hatırlar. `savedLocale` ile
çiftin yazma yarısıdır. `LanguagePicker` her seçimden sonra onu çağırır; kendi dil denetimini kurarsan sen çağırırsın.
Hiç hata fırlatmaz: depolama kapalıysa seçim yalnızca bu ziyaret boyunca sürer.

## Parametreler

- `code` — hatırlanacak locale kodu (`"tr"`, `"en-GB"`).
- `key` — `localStorage` anahtarı. Varsayılan `LOCALE_KEY` (`"march-locale"`).

## Dönüş değeri

Hiçbir şey (`void`). Yazmanın işe yarayıp yaramadığını söylemez; bilmen gerekirse `savedLocale` ile geri oku.

## Nasıl çalışır

Kodu verildiği gibi saklar; doğrulama yapmaz ve etkin dili değiştirmez. `setLocale`'i çağırmaz: kaydetmek yalnızca
sonraki ziyaretin neyle başlayacağını değiştirir. Yaygın sıra önce uygulamak, sonra kaydetmektir; böylece paket
yüklenemezse gösterilemeyen bir dil kaydedilmez (`LanguagePicker` tam olarak bunu yapar).

## Örnek

```tsx
import { setLocale, saveLocale, locale } from "march/i18n";

// a custom switch: apply the language, then remember it
async function choose(code: string) {
  await setLocale(code);     // loads a lazy pack, sets <html lang dir>
  saveLocale(code);          // the next visit starts here (startLocale reads it)
}

function Switch() {
  return <div>
    <button on:click={() => choose("en")}>English</button>
    <button on:click={() => choose("tr")}>Türkçe</button>
    <p>Now: {locale()}</p>
  </div>;
}
```

## Sık yapılan hatalar

- `saveLocale("tr")`'nin sayfayı Türkçeye çevireceğini sanmak: yalnızca hatırlar. Dili değiştirmek için `setLocale`
  çağır.
- `setLocale` bitmeden kaydetmek: tembel paket yüklenemezse sonraki ziyaret gösterilmeyen bir dil ister. `await`'ten
  sonra kaydet.
- `startLocale` ve seçicinin okuduğundan başka bir anahtara yazmak: ikisine de aynı `persist` metnini ver ya da
  varsayılanı kullan.
