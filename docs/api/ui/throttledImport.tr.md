`throttledImport(url)`, dosyanın yavaşlatılmış ağda alacağı süre kadar bekleyen bir dinamik `import()`'tur. Tarayıcının
`fetch` sarmalayıcısı `import()`'u yavaşlatamaz (modül yükleme tarayıcının içinde yapılır); bu yüzden tembel yüklenen
kod için "3G'de bu nasıl hissettirir?" sorusunu cevaplamak isteyen bir araç `import()` yerine bu işlevi çağırır.

## Parametreler

- `url` — modül adresi (mutlak ya da sayfaya göre göreli).

## Dönüş değeri

`import(url)` gibi modül ad alanının `Promise<unknown>` değeri. Kendi modül türüne çevir
(`(await throttledImport(url)) as typeof import("./chart.ts")`).

## Nasıl çalışır

Sınırlayıcı geçerliyse (atlama yok, bir sınır var, çağrı kapsamda) ve adres `http:` ya da `https:` ise dosya önce
`kind: "module"` ile `throttledFetch` üzerinden, sayfanın gerçek fetch'i kullanılarak indirilir; gövdenin tamamı okunur
(bu, gecikme artı boyut ÷ gelen hız kadar sürer ve şelalede görünür); ancak sonra `import(url)` çalışır. Tarayıcı az
önce getirdiği baytları genellikle önbellekten yeniden kullanır; ikinci adım bu yüzden hızlıdır. Başka protokoller
(`blob:`, `data:`) ya da sınırlayıcı geçerli değilse doğrudan `import(url)` çalışır. Çevrimdışıyken, ağın yapacağı gibi
çevrimdışı `TypeError` ile reddeder.

Yalnızca `url`'nin adını verdiği dosya yavaşlar. Onun statik olarak içe aktardığı modülleri tarayıcı normal şekilde
getirir; onları da yavaşlatmak için bunları da `throttledImport` ile yükle.

## Örnek

```ts
import { throttledImport } from "march/ui";

// A preview runtime that wants slow-network behaviour for each lazy module
async function loadChart() {
  const mod = (await throttledImport("/modules/chart.js")) as { drawChart: (el: Element) => void };
  mod.drawChart(document.querySelector("#chart")!);
}
```

## Sık yapılan hatalar

- Modülün iç içe import'larının da yavaşlamasını beklemek: yavaşlamazlar.
- Üretimdeki uygulama kodunda kullanmak: bir test yardımcısıdır. Kurulu bir sınırlayıcı ve profil yoksa yalnızca
  `import()`'a bir dolaylılık ekler.
