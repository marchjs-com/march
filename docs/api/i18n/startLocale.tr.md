`startLocale(options?)` bu ziyaret için dili seçer ve uygular. Geri dönen ziyaretçi daha önce seçtiği dili alır; ilk kez
gelen, tarayıcısının dillerine en iyi uyanı alır; diğerleri senin varsayılanını alır. Ardından `setLocale`'i çağırır;
yani tembel paket yüklenir ve `<html lang dir>` değişir. `LanguagePicker`'ın başlangıç adımıdır; seçici yoksa ya da
ilk çizim henüz doğru dilde olmak zorundaysa kendin çağır.

## Ne zaman kullanılır

- Birden çok dili olan ama görünür bir dil anahtarı olmayan (ya da anahtarı ilk ekranda olmayan) uygulama ya da site:
  başlangıçta bir kez `startLocale()` çağır.
- `LanguagePicker` olan bir sayfa: gerekmez; ilk seçici onu çağırır. Seçici oluşmadan önce yanlış dilin bir an
  görünmesini önlemek istiyorsan kendin çağır.
- Bir tıklamayla dil değiştirmek için: bunu değil `setLocale`'i (ve `saveLocale`'i) kullan.

## Parametreler

`options` isteğe bağlıdır; alanların hepsi de öyle.

- `available` — seçilecek diller. Varsayılan `knownLocales()` (boş dizi de bunu demektir).
- `default` — hiçbir şey uymazsa kullanılacak dil. Varsayılan `"en"`. `available`'dan biri olsun.
- `detect` — `false` tarayıcının dillerini atlar ve doğrudan `default`'a gider. Varsayılan `true`.
- `persist` — `true` (varsayılan) `"march-locale"` altındaki kayıtlı seçimi okur, metin kendi anahtarını okur, `false`
  kayıtlı seçimi yok sayar.

## Dönüş değeri

Uyguladığı kodun sözü. `setLocale` bittikten sonra çözülür; yani paket yüklenmiş ve DOM öznitelikleri yazılmıştır.

## Nasıl seçer

Bu sırayla, dil veren ilk adım kazanır:

1. Kayıtlı seçim (`savedLocale(key)`), `available`'dan biriyle uyuşuyorsa (`matchLocale` ile; kayıtlı `"tr-TR"` için
   `"tr"` bulunur).
2. `detect` açıksa, `navigator.languages`'in (yoksa yalnızca `navigator.language`'in) `available` ile en iyi eşleşmesi.
3. `available` içinde eşleşen `default`.
4. `default`'un kendisi, `available`'da olmasa bile; varsayılan verilmediyse `available`'ın ilki, o da yoksa `"en"`.

Seçtiğini kaydetmez. Yalnızca kişinin kendi seçimi saklanır (`saveLocale`); hiç seçim yapmayan ziyaretçi tarayıcısının
dilini izlemeyi sürdürür.

## Örnek

```tsx
import { messages, loadLocale, startLocale } from "march/i18n";
import { mount } from "march";
import { App } from "./app.js";

messages("tr", { Save: "Kaydet" });
loadLocale("de", () => import("./locales/de.js"));   // lazy: loaded here only if it is picked

// resolve the language first, so the first paint is already correct
const code = await startLocale({ default: "en" });
console.log("Starting in", code);   // "tr" for a browser set to tr-TR on a first visit

mount(document.getElementById("app")!, <App />);

// only the languages a site really translates, ignoring the browser entirely
await startLocale({ available: ["en", "tr"], detect: false });
```

## Sık yapılan hatalar

- Paketleri kaydetmeden önce çağırmak: `available` o an bilinen dillerdir. Önce `messages()` ve `loadLocale()`.
- İlk çizim önemliyken `await` etmemek: `await` yoksa uygulama önceki dilde çizilir, sonra değişir.
- Kayıtlı olmayan bir `default`: yine uygulanır ama metni olmadığından yedek metinler görünür.
- Seçimin hatırlanmasını beklemek: algılama kaydedilmez; seçim yapılınca seçici kaydeder ya da `saveLocale` çağır.
- Seçim kaydedilmişken ikinci çağrıda yeniden algılama beklemek: kayıtlı seçim kazanır; anahtarı (`LOCALE_KEY`) sil ya
  da `persist: false` ver.
