`LOCALE_KEY`, `"march-locale"` metnidir: seçilen dilin hatırlandığı `localStorage` anahtarı. `savedLocale`,
`saveLocale`, `startLocale` ve `LanguagePicker`'ın varsayılan anahtarıdır; yani hiçbir şey vermesen de hepsi aynı yeri
okur ve yazar.

## Ne zaman kullanılır

- Hatırlanan dili kendin okuyor ya da siliyorsun (bir "tercihleri sıfırla" düğmesi, bir test) ve kütüphanenin
  kullandığı anahtarı istiyorsun: metni yazmak yerine `LOCALE_KEY`'i ver.
- Ayrı bir hafıza gerekiyorsa, örneğin aynı kökende iki uygulama: seçiciye `persist="my-app-locale"`, `savedLocale` ve
  `saveLocale`'e de aynı anahtarı ver. Anahtar adı verilmeyen her şey için varsayılan `LOCALE_KEY` kalır.

## Değer

Sabit bir metin: `"march-locale"`. Saklanan değer, `"tr"` ya da `"en-GB"` gibi düz bir locale kodudur.

## Örnek

```ts
import { LOCALE_KEY, savedLocale, startLocale } from "march/i18n";

// a "reset preferences" button: forget the remembered language, then start again
function resetLanguage() {
  try { localStorage.removeItem(LOCALE_KEY); } catch { /* storage blocked: nothing was saved anyway */ }
  console.log(savedLocale());            // null
  return startLocale();                  // browser language, or the default
}

// two apps on one origin keep separate choices
const KEY = "billing-locale";
await startLocale({ persist: KEY });
```

## Sık yapılan hatalar

- `savedLocale` için `LOCALE_KEY`, seçicide ise özel bir `persist` anahtarı kullanmak: ikisi farklı yerlere bakar ve
  hatırlanan dil hiç bulunmaz. Hepsi için tek anahtar kullan.
- Altına başka bir şey yazmak: `startLocale` değeri bir locale kodu sayar ve hiçbir mevcut dille uyuşmazsa yok sayar;
  yanlış değer sessizce algılamaya düşer.
- `localStorage`'a `try` olmadan doğrudan erişmek: gizli mod ve engellenmiş çerezler hata fırlatabilir; `savedLocale` ve
  `saveLocale` bunu zaten korur.
