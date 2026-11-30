`missing()`, **aranıp bulunamayan çeviri anahtarlarını** dillere göre gruplayarak döndürür. Bir tanılama aracıdır: çalışan
uygulamanın gerçekten istediği şeylere bakarak bir dilde hangi metinlerin hâlâ eksik olduğunu söyler.

## Ne zaman kullanılır

- Geliştirme ya da kalite denetiminde: uygulamayı `tr` ile gez, sonra hangi anahtarların Türkçe metni olmadığını görmek
  için `missing()` çağır.
- Herhangi bir ekran çevrilmemiş anahtar istediğinde başarısız olan test.
- Boşlukları listeleyen bir geliştirici paneli. Bayat metinler (çevrilmiş ama hiç kullanılmamış) için `march/i18n`'den
  `unused(loc, usedKeys)` kullan.
- Son kullanıcıya bir şey göstermek için değil: yalnız bu oturumda şimdiye kadar aranan şeyleri yansıtır.

## Nasıl çalışır

Dilin sözlüğünü bulup anahtarı bulamayan her `t(key)` çağrısı anahtarı dil başına bir kümeye ekler. `missing()` bu
kümeleri okur ve düz bir **anlık görüntü** döndürür: `{ "tr": ["settings.title", "cart.empty"], "de": [...] }`; her anahtar bir kez.

Bilmeye değer ayrıntılar:

- Yalnız **sözlüğü olan** diller izlenir. `"de"` için hiç ileti kaydetmediysen `"de"` adına anahtar kaydedilmez; uygulama
  sessizce temel dile ya da `"en"`'e düşer.
- Yedek zincirle bulunan bir anahtar (örneğin `"pt-BR"`'de yok, `"pt"`'de var) yine de `"pt-BR"` için raporlanır.
- Aramaları oldukları anda kaydeder: henüz açmadığın ekran hiçbir şey raporlamamıştır.
- İzlenmeden (aboneliksiz) okunur ve bir kopyadır: değiştirmek kayıt defterini değiştirmez.

`missing` kendi modülündedir; onu hiç çağırmayan uygulamalar onu taşımaz.

## Dönüş değeri

`Record<string, string[]>`: dil kodu → eksik anahtarlar listesi.

## Örnek

```tsx
import { missing, messages, setLocale, t } from "march";

messages("en", { hello: "Hello", bye: "Bye" });
messages("tr", { hello: "Merhaba" }); // "bye" is not translated yet

await setLocale("tr");
t("hello");
t("bye"); // falls back to "Bye", and is recorded as missing for "tr"

console.log(missing()); // { tr: ["bye"] }

// in a test: fail on any gap found while rendering the screen
expect(missing().tr ?? []).toEqual([]);
```

## Sık yapılan hatalar

- Çizimden önce çağırıp `{}` almak: yalnız istenen anahtarları bilir. Önce ekranları aç.
- Hiç sözlüğü olmayan bir dil için `missing()` beklemek: böyle bir dil hiçbir şey kaydetmez.
- Onu reaktif sanmak: bir anlık görüntüdür; sonra yeniden çağır.
