`draftJson(draft)` taslağı girintili (iki boşluk) JSON olarak döndürür. Editörün kendi biçimindeki düz veridir; Export
sekmesinin "JSON" seçeneği budur. Bir temayı dosyada ya da veritabanında saklamanın en güvenli yoludur, çünkü editör
hepsini `importTheme` ya da `normalizeDraft` ile geri okuyabilir.

## Ne zaman kullanılır

- Temayı editörün gördüğü haliyle saklamak, sürümlemek ya da değişmek: **draftJson**.
- URL için tek bir belirteç: **encodeDraft**; hazır stil dosyası: **draftCss**; kod: **draftCode**.
- Tarayıcıda kaydetmek için hiç metin gerekmez: editörün Save düğmesi taslak nesnesini doğrudan depolamaya yazar.

## Nasıl çalışır

`JSON.stringify(draft, null, 2)`'dir: hiçbir şey eklenmez, çıkarılmaz, yeniden sıralanmaz. Taslak tasarım gereği
JSON'a uygundur (metin, sayı, boolean, dizi ve düz nesne); `bind:value` ve depolamanın dönüştürme olmadan tutabilmesinin
nedeni de budur. Bir `ThemeDef` JSON'u (`defineTheme` biçimi) ile karıştırma: `importTheme` ikisini de kabul eder ama
biçimleri farklıdır.

## Parametreler

- `draft` — bir `ThemeDraft`.

## Dönüş değeri

JSON metni.

## Örnek

```ts
import { draftJson, importTheme, presetCopy } from "march/components/composite/theme-editor";

const text = draftJson(presetCopy("indigo"));
localStorage.setItem("my-theme", text);

const back = importTheme(localStorage.getItem("my-theme") ?? "");
console.log(back?.id); // "my-indigo"
```

## Sık yapılan hatalar

- JSON'u elle düzenleyip `JSON.parse` ile yüklemek: değerler aralık dışı ya da eksik olabilir; `normalizeDraft` kullan.
- `ThemeDef` verip aynı çıktıyı beklemek: `draftJson` taslak alır; tanımı önce `draftFromTheme` ile çevir.
