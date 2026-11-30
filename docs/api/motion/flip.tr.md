`flip(elements, mutate, options)`, bir DOM değişikliğinden sonra öğeleri yeni konumlarına doğru kaydırarak canlandırır.
Bu, FLIP tekniğidir (First, Last, Invert, Play): tarayıcı yeniden sıralanan bir liste öğesini yeni yerine ışınlar;
`flip` her öğenin değişiklikten **önce** nerede olduğunu ölçer, DOM'u değiştirmenize izin verir, **sonra** nerede
olduğunu ölçer, öğeyi bir `transform` ile eski yerine geri atar ve transform'u `none`'a doğru canlandırır. Sonuç
yumuşak bir kayıştır ve yalnızca `transform` canlandırıldığı için ucuz kalır.

Genellikle kendiniz çağırmazsınız: `installFlip()` çalıştıktan sonra `<For each={…} key="id" animate>` bunu sizin
yerinize çağırır.

## Ne zaman kullanılır

- Yeniden sıralanan, süzülen ya da büyüyen anahtarlı liste: `<For … animate>` kullanın (`flip`'i o çağırır).
- `<For>` olmayan bir DOM değişikliği: bir düğümü kapsayıcılar arasında taşımak, bir yerleşim sınıfını açıp kapamak,
  kendi çizdiğiniz satırları sıralamak. Değişikliği sarın: `flip(rows, () => reorder())`.
- Paylaşılan öğe ya da tam sayfa geçişleri: bunlar başka araçlardır (`viewTransition`, sayfa geçişleri).

## Nasıl çalışır

1. `flip`'in **daha önce gördüğü** her öğenin `getBoundingClientRect()` değeri kaydedilir.
2. `mutate()` çağrılır; DOM'u burada değiştirirsiniz.
3. Bildiği öğeler yeniden ölçülür; yer değiştirmişlerse `translate(dx, dy)`'den `none`'a oynatılır (varsayılan 260 ms,
   `easeOutCubic`). Yer değiştirmeyenlere dokunulmaz.
4. Görmediği öğeler (yeni satırlar) hatırlanır ve `enter: false` değilse soluk ve ölçekli girer (opacity 0'dan 1'e,
   `scale(.97)`'den none'a, varsayılan 200 ms).

Azaltılmış hareket: `mutate()` çalışır ve öğeler hatırlanır, hiçbir şey canlanmaz. `mutate()` ile kaldırılan öğeler
canlandırılmaz; hemen kaybolurlar.

Bir öğenin kayabilmesi için önce bir kez görülmesi gerektiğinden, bir öğe kümesiyle yapılan **ilk** çağrı yalnızca onları
kaydeder (ve onlar için giriş animasyonunu oynatır); kayma ikinci çağrıdan itibaren başlar.

## Parametreler

- `elements` (`Element[]`): izlenecek öğeler; değişiklikten sonra var olanları verin (yeniler dahil).
- `mutate` (`() => void`): DOM değişikliğini yapar. Tam bir kez, eşzamanlı çağrılır.
- `options` (isteğe bağlı): `duration` (ms, hareketlerde varsayılan 260, girişte 200), `easing` (varsayılan
  `"easeOutCubic"`), `enter` (giriş animasyonunu atlamak için false). Nesne olmayan değerler yok sayılır.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
import "march/motion/install"; // registers installFlip(): <For animate> now glides

export function Leaderboard() {
  let $players = [{ id: 1, name: "Ada", score: 30 }, { id: 2, name: "Linus", score: 25 }];
  const bump = () => { $players = [...$players].map((p) => (p.id === 2 ? { ...p, score: p.score + 10 } : p)).sort((a, b) => b.score - a.score); };
  return (
    <section>
      <button on:click={bump}>Linus scores</button>
      {/* Rows slide to their new rank; `animate` accepts the options of flip() */}
      <For each={$players} key="id" animate={{ duration: 400 }}>
        {(p) => <li>{p().name}: {p().score}</li>}
      </For>
    </section>
  );
}
```

## Sık yapılan hatalar

- Anahtarsız öğelerle `flip` çağırmak: DOM düğümleri yeniden oluşturuluyorsa ölçülecek bir başlangıç yoktur. Aynı
  düğümleri koruyun (`key` kullanın).
- Çıkış animasyonu beklemek: `flip` yalnızca hareketi ve girişi canlandırır.
- `installFlip()`'i (ya da `import "march/motion/install"`) unutmak: `<For animate>` bu durumda hiçbir şey yapmaz.
