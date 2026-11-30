`getOwner`, **geçerli reaktif sahibi** döndürür: kodunu şu an çalıştıran bileşen, etki, `<For>` satırı ya da kök (yoksa
`null`). Nadiren gerekir; *sonradan* devam eden kodun (`await`'ten sonra, bir zamanlayıcıda, bir olay işleyicisinde) doğru
sahibin içine geri dönebilmesi için vardır.

## Ne zaman kullanılır

- Kendi async kodunda: sahibi `await`'ten önce yakala, sonrasında gelen kodu `runWithOwner` ile onun içinde çalıştır;
  böylece orada oluşturulan etkiler, bileşenler ve `onCleanup` bileşenle birlikte yok edilir.
- "Beni kim çağırdıysa" onun sahipliğine kaynak bağlaması gereken bir kütüphanede.
- Sıradan bileşen ve etkilerde gerekmez: onların içinde sahip zaten geçerlidir; `async function` bileşenleri derleyici
  halleder.

## Nasıl çalışır

March, bir bileşen fonksiyonu, etki ya da kök çalışırken geçerli sahibi tek bir değişkende tutar. O anda oluşturduğun her
şey (bir `effect`, bir alt bileşen, bir `onCleanup`, `provide` ile bir context değeri) ona kaydedilir ve onunla birlikte
yok edilir. *Sonradan* çalışan bir geri çağrı artık o sahibin içinde çalışmaz: ilk çağrı dönünce değişken sıfırlanmıştır.
`getOwner()` sahibi bir değişkende tutmanı, sonra `runWithOwner(owner, fn)` ile içine geri girmeni sağlar.

Sonuç opak bir `Owner` nesnesidir; alanlarını okuma. Modülün en üst düzeyinde ve düz zamanlayıcılarda `null`'dır.

## Dönüş değeri

`Owner | null`.

## Örnek

```tsx
import { getOwner, runWithOwner, effect, onCleanup } from "march";

function Poller(props: { url: string }) {
  let $data: unknown = null;
  // the component's owner: valid while the component is alive
  const owner = getOwner();

  setTimeout(async () => {
    const res = await fetch(props.url);
    const json = await res.json();
    // back inside the component's owner: this effect and its cleanup end with the component
    runWithOwner(owner, () => {
      effect(() => { $data = json; });
      onCleanup(() => console.log("poller gone"));
    });
  }, 1000);

  return <pre>{JSON.stringify($data)}</pre>;
}
```

## Sık yapılan hatalar

- `getOwner()`'ı geri çağrıdan önce değil, içinde çağırmak: o zaman sahip `null`'dır.
- Zamanlayıcıda `runWithOwner` olmadan etki oluşturmak: sahibi olmaz, kendiliğinden durmaz ve sızar.
- Bileşeni kaldırıldıktan sonra sahibi kullanmak: sahip zaten yok edilmiştir; önce kendi "yaşıyor" bayrağına bak.
