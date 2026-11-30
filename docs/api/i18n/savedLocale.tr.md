`savedLocale(key?)` ziyaretçinin önceki bir ziyarette seçtiği dili döndürür; yoksa `null`. `saveLocale` ile birlikte
çiftin okuma yarısıdır ve `startLocale`'in ilk baktığı şeydir. Hiç hata fırlatmaz: depolama kapalıysa yalnızca `null`
alırsın.

## Parametreler

- `key` — okunacak `localStorage` anahtarı. Varsayılan `LOCALE_KEY` (`"march-locale"`).

## Dönüş değeri

Saklanan metin (`"tr"` gibi bir locale kodu); hiçbir şey saklanmamışsa, `localStorage` yoksa (sunucu, worker) ya da
okuma hata fırlatırsa (gizli mod, engellenmiş çerezler) `null`. Değer yazıldığı gibi döner: mevcut dillerinle
karşılaştırılmaz. Bu denetimi `startLocale` yapar.

## Ne zaman kullanılır

- Hatırlanan dili uygulamadan öğrenmek istiyorsan: bir ayarlar sayfasında göstermek, ilk çalıştırma ipucunun çıkıp
  çıkmayacağına karar vermek (`savedLocale() === null` ilk ziyaret demektir).
- Uygulamak istiyorsan: `startLocale()` çağır; o okur, denetler, gerekirse yedeğe düşer ve `setLocale`'i çağırır.

## Örnek

```ts
import { savedLocale, saveLocale, setLocale } from "march/i18n";

const first = savedLocale() === null;   // true on a first visit
if (first) console.log("Welcome! You can change the language at the top.");

// a custom key, matching <LanguagePicker persist="my-app-locale" />
const mine = savedLocale("my-app-locale");   // "de" or null

// apply a remembered language by hand, then store a new one
if (mine) await setLocale(mine);
saveLocale("tr", "my-app-locale");
```

## Sık yapılan hatalar

- Sonucu geçerli saymak: uygulamanın artık sahip olmadığı bir dili gösteriyor olabilir. Uygulamadan önce
  `knownLocales()` karşısında `matchLocale`'den geçir (ya da `startLocale` yapsın).
- Seçicinin `persist` metninden farklı bir anahtar kullanmak: ikisi hiç buluşmaz.
- `localStorage.getItem`'i korumasız çağırmak: gizli modda hata fırlatabilir.
