`shake(el, options?)` kelimeleri yana doğru sallar; bir değer reddedildiğinde bir alanın sarsılması gibi. Diğer
girişlerden farkı, metni önce gizlememesidir: kelimeler hep görünür, yalnızca titrer.

## Ne zaman kullanılır

- Bir hatadan sonra mesaja dikkat çekmek ("Parola yanlış", "Tekrar deneyin"): **shake**.
- Sürekli, tedirgin bir titreme: **jitter** (döngü). Büyüyerek tek seferlik vurgu: **pulse** ya da **pop**.
- Metnin yoktan var olması (giriş): bunun yerine **rise** ya da **fade** gibi bir giriş kullanın.

## Nasıl çalışır

Metin kelimelere bölünür (varsayılan `by: "word"`). Her kelime `translateX` değerini 0, -8px, 7px, -5px, 4px, -2px, 0
sırasıyla gezer; sönümlenen bir salınımdır. Varsayılanlar: 600 ms, `"linear"` easing (anahtar kareler eşit aralıklı
olur) ve 30 ms gecikme; sarsıntı cümle boyunca yayılır. Tüm kelimeleri birlikte oynatmak için `stagger: 0` verin.
Opacity değişmez. Bitince düz metin geri gelir (`keep` false). Mesafeler `em` değil sabit piksel olduğundan yazı
boyutuyla ölçeklenmez.

Ortak `TextOptions` alır (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`, `keep`,
`essential`) ve `TextAnimation` döndürür (`playback`, `split`, `finished`, `replay()`, `stop()`). Azaltılmış harekette
sona atlar; kullanıcı yalnızca durağan metni görür. Arka arkaya birkaç sarsıntı için `iterations` kullanın.

## Örnek

```ts
import { shake } from "march/motion/text";

const error = document.querySelector<HTMLElement>(".form-error")!;

function reject(message: string) {
  error.textContent = message;
  // The whole message moves at once, twice
  shake(error, { stagger: 0, iterations: 2 });
}
```

## Sık yapılan hatalar

- Tek hata işareti olarak kullanmak. Hareket sesli duyurulmaz: gerçek metin, `aria-live` ya da `aria-invalid` ile
  birlikte kullanın.
- `out: true` verip daha yumuşak sarsıntı beklemek: aynı hareketi geriye oynatır ve kelimeler gizli biter.
