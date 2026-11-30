`batch(fn)` `fn`'i çalıştırır ve `fn` bitene kadar tüm etkileri (effect) bekletir; böylece birkaç sinyal yazımı birkaç
yerine tek güncelleme yapar. `fn`'in döndürdüğü değeri döndürür.

## Çözdüğü sorun

March'ta sinyal yazımı ertelenmez: `$a.set(1)` dediğiniz anda `$a`'ya bağlı her etki, kodunuzun bir sonraki satırından önce
hemen çalışır. Sayfayı verinizle senkron tutan budur; ama birkaç sinyali art arda yazarken bir bedeli olur:

```ts
first.set("Ada");   // first ve last'ı okuyan bir etki şimdi, eski soyadıyla çalışır
last.set("Lovelace"); // ve şimdi bir daha çalışır
```

İlk çalışma tutarsız bir çift gördü ("Ada" ile eski soyadı) ve iş iki kez yapıldı. `batch` ikisini de çözer.

## Ne zaman kullanılır

- Birlikte anlam taşıyan birkaç yazım (form sıfırlama, bir kaydı birçok alana yükleme, sunucu yanıtını uygulama): **batch**
  içine alın.
- Olay işleyicileri: gerekmez. March her `onClick` / `on:click` işleyicisini ve `createRoot` gövdelerini zaten bir batch
  içinde çalıştırır.
- Tek yazım: batch gerekmez.

## Nasıl çalışır

`batch` bir sayaç artırır, `fn`'i çalıştırır ve `finally` içinde sayacı düşürür. Sayaç sıfırın üstündeyken bir yazım değeri
yine saklar ve bağımlıları bayat işaretler, ancak kuyruktaki etkiler çalışmaz. *En dıştaki* batch bitince etkiler birer kez,
son değerleri görerek çalışır. Batch'ler iç içe olabilir: içteki boşaltmaz, yalnızca en dıştaki boşaltır. `fn` hata
fırlatırsa sayaç yine düşer, yapılmış yazımlar kalır ve hata boşaltmadan sonra yayılır.

Batch içindeki okumalar her zaman günceldir: iki yazım arasında okunan `computed` güncel değerlerle yeniden hesaplanır.
Yalnızca *etkiler* bekler.

## Parametreler

- `fn` — yazımları yapan fonksiyon. Döndürdüğü değer aynen geçirilir.

## Dönüş değeri

`fn`'in döndürdüğü değer (`T`).

## Örnek

```tsx
import { signal, batch, effect } from "march";

const first = signal("Grace");
const last = signal("Hopper");
effect(() => console.log(`${first()} ${last()}`)); // Grace Hopper

batch(() => {
  first.set("Ada");
  last.set("Lovelace");
}); // logs once: Ada Lovelace
```

Bileşende işleyici zaten batch'ler:

```tsx
export function Profile() {
  let $first = "Grace";
  let $last = "Hopper";
  // one click, two writes, one DOM update: no batch() call needed
  return <button on:click={() => { $first = "Ada"; $last = "Lovelace"; }}>{$first} {$last}</button>;
}
```

## Sık yapılan hatalar

- `async` fonksiyonu sarmak: yalnızca ilk `await`'ten öncesi batch'in içindedir. Sonrasındaki yazımlar ayrıdır. Her
  senkron grubu ayrı batch'leyin.
- Batch içinde yazımdan sonraki satırda etkilerin çalışmış olmasını beklemek: batch bitince çalışırlar. Yeni değere hemen
  ihtiyacınız varsa sinyali ya da bir computed'ı okuyun.
- "Garanti olsun" diye tek yazımı ya da işleyiciyi `batch` ile sarmak: zararsızdır ama fazladan bir şey yapmaz.
