`presence`, işaretleri ayrılırken ekranda tutar. Bir grafiğin verisinden bir satır çıkınca ilgili çubuğun birden yok olması
yerine küçülerek gitmesi gerekir. `presence` bir liste alır ve aynı listeyi, yeni ayrılan öğelerle birlikte döndürür: bunlar
`leaving: true` ile işaretlenir ve çıkış animasyonları bitene dek eski konumlarında kalır.

Yerleşik grafikler çıkış animasyonları için bunu kullanır. Uygulama kodunda grafiğin `animate` prop'uyla yönetilir
(`{ exit: false }` kapatır).

## Ne zaman kullanılır

- İşaretlerinin kaldırılmadan önce çıkış oynatması gereken özel bir grafik: **tween**'in `onSettle`'ı ile birlikte
  `presence`.
- İşaretler doğrudan kaybolabiliyorsa gerek yok: listeyi olduğu gibi çizin.

## Nasıl çalışır

`presence(list, key, how)` liste üzerinde bir etki oluşturur. Her değişimde önceki öğeleri yenileriyle `key` ile karşılaştırır.
Listede artık olmayan öğeler, grafik animasyonluysa (`how` `false` değil, azaltılmış hareket kapalı ve `exit` evresi
`motionOf` tarafından kapatılmamış) eski sıralarına `leaving: true` ile geri eklenir. Animasyon yoksa hemen atılırlar.

`done(key)` ayrılan öğeyi kaldırır. İşaretin tween'i çıkış bitince onu çağırır (`onSettle`). Güvenlik ağı olarak her ayrılan
öğe 2,5 saniye sonra da atılır; sahip yok edilince zamanlayıcıların tümü temizlenir. Ayrılırken geri dönen öğe yeniden normal
güncel öğe olur.

## Parametreler

- `list` — güncel öğeleri döndüren erişici.
- `key` — her öğe için benzersiz string anahtar döndüren fonksiyon.
- `how` — `animate` prop'unu döndüren erişici.

## Dönüş değeri

`{ items, done }`: `items()`, `Present<T>[]` (öğeler ve isteğe bağlı `leaving`) döndüren erişicidir; `done(k)` ayrılan öğeyi
kaldırır.

## Örnek

```tsx
import { For } from "march";
import { presence, tween } from "march/charts";

function Bars(props: { rows: () => { id: string; v: number }[] }) {
  const p = presence(props.rows, (r) => r.id, () => true);
  return (
    <g>
      <For each={p.items()}>
        {(row) => {
          // `row` is an accessor; the leaving flag decides the exit phase of the tween
          const h = tween(() => ({ h: row().v * 10 }), ["h"], () => true, () => ({ h: 0 }), {
            leaving: () => !!row().leaving,
            onSettle: () => row().leaving && p.done(row().id),
          });
          return <rect y={() => 100 - h().h} height={() => h().h} width="12" />;
        }}
      </For>
    </g>
  );
}
```

## Sık yapılan hatalar

- `done`'u çağırmayı unutmak: öğe 2,5 saniye kalır, sonra çıkışını bitirmeden kaybolur.
- Kararsız anahtar (dizi indeksi) kullanmak: yer değiştiren öğeler ayrılmış sanılır.
