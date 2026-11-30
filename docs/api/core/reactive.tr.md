`reactive(fn)` bir fonksiyonu **canlı** olarak işaretler: "değer almak için beni çağır, okuduğum sinyaller değiştikçe
beni yeniden çağır". Aynı fonksiyonu etiketlenmiş olarak geri verir. March, bir prop'ta ya da alt öğede bulduğu
fonksiyonla ne yapacağına bu etikete bakarak karar verir (`isReactive`). Sinyaller ve computed'lar zaten etiketlidir;
bu yüzden uygulama kodunda buna neredeyse hiç ihtiyaç duymazsın. İki okuyucusu vardır: bileşenlere verdiği değişken JSX
ifadelerini (`{$count + 1}`, `title={user.name}`) `reactive(() => …)` içine saran **derleyici** ve elemanları `h()` ile
elle kuran kişiler.

## Ne zaman kullanılır

- JSX'siz `h("p", null, reactive(() => user().name))` yazarken: fonksiyon alt öğe canlı bir metin düğümü olur.
- `h()` ile yaratılan bileşene getter geçerken; bileşen değer değişince onu yeniden okur.
- `.jsx` dosyalarında: hiçbir zaman. `{user.name}` yaz, gereken yere etiketi derleyici ekler.
- Düz kalması gereken fonksiyon (olay işleyicisi, `(item) => …` çizim fonksiyonu) etiketlenmemelidir. Etiketsiz
  fonksiyonlar izlenecek değer değil, geri çağrı ya da çizim fonksiyonu sayılır.

## Nasıl çalışır

`reactive(fn)`, `fn` üzerine gizli bir bayrak koyar ve `fn`'in kendisini döndürür (sarmalayıcı yok, kopya yok);
yani `reactive(f) === f`. `isReactive(v)` yalnızca bu bayrağı taşıyan fonksiyonlar için doğrudur: sinyaller,
computed'lar ve senin etiketlediklerin. `insert` ve öznitelik bağlayıcıları gibi tüketiciler, "bu değeri bir kez yaz"
ile "bu fonksiyonu bir effect içinde çalıştır ve değiştikçe sonucunu yaz" arasında bu testle seçim yapar. Etiketli
fonksiyonu çağırmak asıl fonksiyonu çağırmaktır; etiket davranışı değiştirmez.

## Parametreler

- `fn`: herhangi bir fonksiyon. Değiştirilir (bayrak eklenir) ve geri verilir. Argümansız çağrıldığında çalışmalıdır.

## Dönüş değeri

Aynı fonksiyon, gelen tipiyle.

## Örnek

```tsx
import { h, signal, reactive, render } from "march";

const $count = signal(0);

// the child is tagged, so the text node updates when $count changes
const view = h("button", { onClick: () => $count.update((n) => n + 1) },
  "Clicked ", reactive(() => $count()), " times");

render(() => view, document.getElementById("app"));
// click: the text becomes "Clicked 1 times"; the button itself is not rebuilt
```

## Sık yapılan hatalar

- Olay işleyicisini ya da `(item) => …` çizim fonksiyonunu etiketlemek: argümansız çağrılan bir değer getter'ı gibi
  çalıştırılır.
- `reactive(() => $x.peek())`'in güncelleneceğini beklemek: `peek` abone olmaz, fonksiyon bir daha çalışmaz.
- Fonksiyon olmayan bir şeye `reactive` uygulamak: yalnızca bir özellik koyar; hiçbir şey canlı olmaz.
- JSX'te elle yazmak: derleyici zaten ekler; ikinci katman yalnızca iş ekler.
