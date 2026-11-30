`saveData()`, ziyaretçinin istemediği şeyler için veri harcamak istemeyip istemediğini söyler. Tarayıcı "Save-Data"
tercihini bildiriyorsa (örneğin telefonda veri tasarrufu modu) ya da bağlantı 2G sınıfındaysa (`effectiveType`
`slow-2g` veya `2g`) `true` döner. March, `prefetchCommon()` gibi her tahmine dayalı indirmeden önce buna bakar; sen de
bakmalısın.

## Ne zaman kullanılır

- Önceden getirme, otomatik video, yüksek çözünürlüklü görsel gibi "olsa iyi olur" indirmelerden önce: **saveData**.
- Kullanıcının istediği şeyleri yüklerken: gerekmez; onları her zaman yükle.

## Nasıl çalışır

`navigator.connection`'ı (Network Information API) okur. Bu API'si olmayan tarayıcılar (Safari, Firefox) bilgi vermez, bu
yüzden orada `saveData()` `false` döner: bunu "kesinlikle veri tasarrufu yap" diye yorumla, "kesinlikle hızlı" diye
asla. Değeri her çağrıda yeniden okur; oturum ortasında veri tasarrufunu açan kullanıcıya o andan itibaren uyulur.
Düz bir fonksiyondur, sinyal değildir.

## Dönüş değeri

Veri tasarrufu isteniyorsa ya da bağlantı 2G sınıfındaysa `true`, aksi halde `false`.

## Örnek

```ts
import { saveData, whenIdle } from "march/lazy";

// prefetch the next article's images only when it costs the visitor nothing they objected to
function warmNext(urls: string[]) {
  if (saveData()) return;
  whenIdle(() => {
    for (const u of urls) new Image().src = u;
  });
}
```

## Sık yapılan hatalar

- `false`'u "bağlantı hızlı" diye okumak: yalnızca bir sorun işareti olmadığı anlamına gelir.
- JSX'te kullanıp güncelleme beklemek: reaktif değildir; karar verdiğin anda kontrol et.
