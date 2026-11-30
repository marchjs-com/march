`installFlip()`, `<For>`'un `animate` prop'unu açar. O olmadan, yeniden sıralanan anahtarlı bir liste anında sıçrar. O
varken satırlar yeni yerlerine kayar ve yeni satırlar soluk gelir. Listeleri hiç canlandırmayan uygulamalar hareket
kodunu taşımasın diye tek satırlık bir isteğe bağlı açmadır.

## Ne zaman kullanılır

- Uygulamanızın bir yerinde `<For each={…} key="…" animate>` kullanıyorsanız: başlangıçta bir kez `installFlip()`
  çağırın ya da `installTransitions()`'ı da çalıştıran `import "march/motion/install"` yazın.
- `<For>` olmadan kendi DOM değişikliklerinizde FLIP istiyorsanız: doğrudan `flip(elements, mutate)` çağırın; kuruluma
  gerek yoktur.

## Nasıl çalışır

`<For>`'un (çekirdek DOM katmanında) "bu değişikliği canlandır" için bir kancası vardır; çekirdek küçük kalsın diye
varsayılan olarak boştur. `installFlip()` onu bu modüldeki `flip` ile doldurur. Bundan sonra bir `<For animate>`
güncellendiğinde, satırların öğelerini ve güncellemeyi `flip`'e verir; `flip` onları önce ve sonra ölçer ve farkı bir
`transform` ile canlandırır (ayrıntılar ve zamanlama için `flip()`'e bakın). `installFlip()`'i yeniden çağırmak
zararsızdır; kanca yeniden ayarlanır. Bu fonksiyonla kancayı geri okumanın ya da kaldırmanın yolu yoktur.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
// main.tsx: once, before the app renders
import { installFlip } from "march/motion";
installFlip();

// anywhere: rows now glide when the list is reordered
export function Todos() {
  let $todos = [{ id: 1, text: "Write docs" }, { id: 2, text: "Ship" }];
  const reverse = () => { $todos = [...$todos].reverse(); };
  return (
    <div>
      <button on:click={reverse}>Reverse</button>
      <For each={$todos} key="id" animate>
        {(todo) => <p>{todo().text}</p>}
      </For>
    </div>
  );
}
```

## Sık yapılan hatalar

- `<For>`'a `animate` ekleyip hareket görmemek: `installFlip()` (ya da `march/motion/install`) hiç çalıştırılmamıştır.
- `key` olmadan `<For>`'da `animate` kullanmak: kararlı bir kimlik yoksa satırlar yeniden oluşturulur; kayacak bir şey
  kalmaz.
- Kaldırılan satırların çıkış animasyonu yapmasını beklemek: yalnızca hareket eden ve giren satırlar canlandırılır.
