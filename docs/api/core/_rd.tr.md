`_rd()` bir derleyici çıktı hedefidir: herhangi bir hesaplamada şimdiye kadar kaç izlenen sinyal okuması yapıldığını
döndürür. Derleyici, bir şablonun ortak etkisindeki parçaları iki `_rd()` çağrısıyla (önce ve sonra) sararak parçanın hiç
sinyal okuyup okumadığını öğrenir. Onu siz çağırmazsınız.

## Neden var

Derlenmiş bir öğe ağacı class, öznitelik ve metin parçalarını tek bir etkide toplar. İlk çalışmada her parça bir kez
yürütülür. Bir parça hiç sinyal okumuyorsa (`props.label` sabitken `{props.label}` ya da `title="x"`) onu yeniden
çalıştırmak boşa iştir; ayrı bir etki olsaydı da bir daha çalışmazdı. Bu yüzden derleyici her parça için bir maskede bir bit
tutar. İlk çalışmada şunu yapar:

```js
if (mask & 1) {
  if (first) before = _rd();            // şimdiye dek okumalar
  _scl(el, value(), prev);              // parçayı çalıştır
  if (first && before === _rd()) mask ^= 1;  // hiçbir şey okunmadı: bu parçayı bir daha çalıştırma
}
```

Sayı kımıldamadıysa parça statiktir ve biti kapatılır. Başka bir parçanın okuduğu sinyalin başlattığı sonraki çalışmalar onu
atlar.

## Nasıl çalışır

`track()` (çalışan hesaplamayı bir sinyale abone eden fonksiyon) her izlenen okumada, abonelik yeni olsun ya da olmasın,
modül düzeyindeki bir sayacı artırır. `_rd()` bu sayacı döndürür. Düz bir sayı okumasıdır, bellek ayırmaz; bu, bir listenin
her satırının her parçasında çalıştığı için önemlidir.

## Dönüş değeri

Program başladığından beri yapılan izlenen okuma sayısı (yalnızca artar). İki değeri karşılaştırın; mutlak sayı bir şey ifade
etmez.

## Örnek

```ts
import { _rd, signal, effect } from "march";

const $a = signal(1);
effect(() => {
  const before = _rd();
  const x = $a();               // a tracked read
  console.log(_rd() - before);  // 1: the effect read one signal
});

const before = _rd();
$a.peek();                      // untracked: peek does not count
console.log(_rd() - before);    // 0
```

## Sık yapılan hatalar

- Uygulama kodunda kendi bağımlılıklarınızı saymak için `_rd` kullanmak: `untrack()` içindeki ya da hiçbir hesaplamanın
  dışındaki okumalar sayılmaz; başka kodu çağırırsanız onların okumaları da araya girer. Bu bir derleyici aracıdır.
