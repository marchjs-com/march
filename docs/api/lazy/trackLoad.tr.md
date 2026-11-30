`trackLoad(promise, info)`, bir promise bekleyen olduğu sürece kendi yüklemeni duyurur ve aynı promise'i geri verir. Elle
yazdığın bir `fetch`, bir veritabanı okuması ya da başka bir asenkron iş, March'ın genel yükleme olaylarında görünsün
diye kullanılır; böylece tek bir ilerleme çubuğu ya da "meşgul" rozeti uygulamanın beklediği her şeyi kapsar.

## Ne zaman kullanılır

- Tam olarak tek promise olan yükleme: **trackLoad**.
- Tek promise'i olmayan yükleme (geri çağrılar, akışlar, birden çok aşama): **beginLoad**.
- March'ın kendi yüklemeleri (sayfalar, `lazy()`, `march/net`, `march/ai`) zaten izlenir; tekrar sarmalama.

## Nasıl çalışır

`beginLoad(info)` çağrılır ve promise'e işleyiciler eklenir: çözülünce yükleme `ok: true` ile, reddedilince `ok: false`
ve hata ile biter. İşleyiciler yan tarafa eklendiği için geri aldığın promise orijinaldir: iş başarısız olursa yine
reddedilir ve hatayı yine sen işlersin. `onLoad` dinleyicileri `"start"` olayını hemen, `"end"` olayını promise
bitince alır.

## Parametreler

- `p` — izlenecek promise.
- `info` — isteğe bağlı `{ kind, key, background }` (bkz. `beginLoad`). `kind` varsayılanı `"fetch"`, `key` varsayılanı
  `""`; `background: true` meşgul sayısına girmesini engeller.

## Dönüş değeri

Aynı promise `p`, değiştirilmeden.

## Örnek

```ts
import { trackLoad, onLoad } from "march/lazy";

// one global listener, e.g. in main.tsx: show a bar while anything loads
onLoad((e) => document.body.toggleAttribute("data-busy", e.active > 0));

async function downloadReport() {
  // announced as { kind: "file", key: "report" } from start to end
  const res = await trackLoad(fetch("/report.csv"), { kind: "file", key: "report" });
  return res.text();
}
```

## Sık yapılan hatalar

- Sonradan, tembelce oluşturulan bir promise'i izlemek: işi gerçekten başlatan promise üzerinde `trackLoad` çağır.
- `trackLoad`'un hataları yakalayacağını sanmak: yalnızca gözlemler; kendi `catch`'ini ekle.
