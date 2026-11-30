`loadLocale(loc, loader)`, tembel (lazy) bir dil paketi kaydeder: bir dilin iletilerini ilk gerektiğinde getiren
fonksiyon. Çağırdığında hiçbir şey indirilmez. Paket, o dil için `setLocale(loc)` ilk kez çalıştığında yüklenir; yani
yalnızca İngilizce okuyan bir ziyaretçi Almanca ya da Arapça metinleri hiç indirmez.

## Ne zaman kullanılır

- Her dil kendi dosyasında ve yalnızca etkin olan yüklenmeli: **loadLocale** ve dinamik `import()`.
- İletiler küçük ya da uygulama tek dilli: yükleyici kullanma, doğrudan `messages(loc, dict)` çağır.
- Sözlük zaten elinde (API'nden çektin): `messages()` ile ekle, sonra `setLocale()` çağır.

## Nasıl çalışır

`loadLocale` yalnızca yükleyiciyi dil koduyla saklar (aynı kodla tekrar çağırırsan yükleyici değişir). İşi `setLocale(loc)`
yapar: yükleyici varsa ve o dilin iletileri henüz yoksa `loader()`'ı bekler, `default` dışa aktarımı olan bir modülü ya da
düz bir nesneyi kabul eder, sonucu `messages()` ile birleştirir ve ancak ondan sonra `locale` sinyalini değiştirip
`<html lang dir>`'i günceller. Geçiş yüklemeden sonra olduğu için sayfa yarı çevrilmiş görünmez; `t()`'ye bağlı metinler
bir kez yeniden çizilir. Aynı dil için ikinci `setLocale` bellekteki iletileri kullanır, yükleyiciyi tekrar çağırmaz.
Yükleyici hata verirse `setLocale` de reddedilir ve dil değişmez.

## Parametreler

- `loc` — `setLocale`'e vereceğin dil kodu (`"de"`, `"pt-BR"`). Birebir aynı olmalı.
- `loader` — `() => Promise<{ default: Dict } | Dict>`: genelde `() => import("./de.js")`; modül
  `export default { "greeting": "Hallo" }` gibi bir nesne dışa aktarır.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { loadLocale, messages, setLocale, t } from "march/i18n";

// English is bundled: it is the fallback and needs no loading
messages("en", { "cart.items": "{n, plural, =0 {Empty} one {# item} other {# items}}" });

// Other languages are separate chunks, downloaded on demand
loadLocale("de", () => import("./locales/de.js"));
loadLocale("tr", () => import("./locales/tr.js"));

export async function pickLanguage(code: string) {
  await setLocale(code); // loads the chunk the first time, then switches
  return t("cart.items", { n: 2 });
}
```

## Sık yapılan hatalar

- `loadLocale` çağırıp iletilerin hemen orada olmasını beklemek: iletiler `setLocale` sırasında gelir; sonraki satır bir
  çeviri okuyorsa `await` etmelisin.
- Yükleyiciyi `"de"` ile kaydedip `setLocale("de-AT")` çağırmak: kodlar farklı olduğundan yükleyici çalışmaz.
- İletilerin değiştirilmediğini, birleştirildiğini unutmak: önceden yüklenen anahtarlar `removeMessages` ile
  çıkarılana kadar kalır.
