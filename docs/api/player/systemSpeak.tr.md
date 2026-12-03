`systemSpeak(text, lang, options?)`, bir metni sistem sesiyle söyler ve ses bitince çözülen bir söz döndürür. Önceden söylenmekte olanı iptal eder; art arda birkaç kelimeye dokunmak onları kuyruğa sokmaz.

## Ne zaman kullanılır

- Bir sözlük anlamının, şarkı sözü kelimesinin ya da döküm kelimesinin yanında söyleniş düğmesi.
- `onBoundary` ile söylenen kelimeyi vurgulamak.
- Kelime için kendi sesiniz varsa onu çalın ve bileşenlere kendi `speak` işlevinizi verin.

## Parametreler

- `text`: söylenecek metin. Boş ya da yalnız boşluk olan metin hiçbir şey yapmaz.
- `lang`: `"tr"` ya da `"en-US"` gibi bir dil etiketi; sistem ona bir ses seçer. Boşsa varsayılan ses.
- `options.onBoundary`: her kelime başlarken karakter sırasıyla çağrılır.
- `options.rate`: konuşma hızı, varsayılan `0.95`.

## Dönüş değeri

Konuşma bitince, hata verince ya da sonraki bir çağrıyla iptal edilince çözülen bir `Promise<void>`; sistemde ses yoksa ya da metin boşsa hemen çözülür. Hiç reddedilmez.

## Örnek

```tsx
import { systemSpeak } from "march/player";

// say a word, and mark each spoken word of a sentence
await systemSpeak("kitap", "tr");

const sentence = "Bugün hava çok güzel";
await systemSpeak(sentence, "tr", {
  rate: 0.85,
  onBoundary: (i) => console.log("now at", sentence.slice(i).split(" ")[0]),
});
```

## Sık yapılan hatalar

- Bir şeyin duyulduğunun kanıtı sanıp beklemek: ses yoksa sessizce çözülür (`canSpeak()` kullanın).
- Uzun bir metin için çağırıp hemen bir daha çağırmak: ikinci çağrı birincisini iptal eder.
