`heartPop(el, on)`, bir simgeye beğeni düğmesinin küçük "pop" hareketini verir: açılırken büzülür, aşar ve yerine
oturur; kapanırken hızlı, küçük bir basış yapar. `heartBurst` (uçuşan noktalar) ile birlikte `LikeButton`,
`FollowButton` ve PostCard çift dokunuşunun hissini oluşturur. Yalnız kalplerde değil, her öğede çalışır.

## Ne zaman kullanılır

- Açık halin ödüllendirici hissettirmesi gereken bir aç/kapa düğmesi: beğen, favori, yer imi, takip.
- Çevresindeki parçacıklar ve halka: **heartBurst(host)**.
- Hepsini yapan bir düğme: **LikeButton**.
- Sıradan düğmeler için basılı ya da üzerine gelme geri bildirimi: tema bunu zaten verir; bu, senin tetiklediğin tek
  seferlik bir animasyondur.

## Nasıl çalışır

`el` üzerinde hareket motoruyla bir dönüşüm (transform) animasyonu çalıştırır ve hemen döner:

- `on = true`: ölçek 1 → 0,62 → 1,32 → 0,94 → 1, 560 ms (büzül, aş, otur).
- `on = false`: ölçek 1 → 0,8 → 1, 220 ms (küçük bir basış, kutlama yok).

Öğe normal boyutunda biter. Yalnız `transform` canlandırılır, yerleşim kaymaz; ama öğenin ölçeklenebilmesi gerekir
(satır içi `<svg>`, `inline-block`, bir flex çocuğu; düz satır içi `<span>` dönüşmez).

## Parametreler

- `el` — canlandırılacak öğe, genelde simge.
- `on` — pop için `true` (yeni durum "beğenildi"), küçük basış için `false`.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
import { heartPop, IconButton } from "march/ui";
import { heart } from "march/icons";

function Favorite(props: { saved: boolean; toggle: () => void }) {
  let btn!: HTMLElement;
  return <IconButton ref={btn} icon={heart} label="Favorite" pressed={props.saved}
    on:click={() => {
      props.toggle();
      // the new state is the opposite of the current prop
      heartPop(btn.querySelector("svg") ?? btn, !props.saved);
    }} />;
}
```

## Sık yapılan hatalar

- Yanlış durumu vermek: gideceği durumu ver (henüz güncellenmemiş bir tıklama işleyicisinde `!props.saved`); yoksa
  beğeniyi geri alırken pop oynar.
- CSS'te kendi `transform`'u olan bir öğeyi canlandırmak: animasyon sürerken onun yerini alır.
- Animasyondan hızlı tıklamalarda çağırmak: her çağrı kendi animasyonunu başlatır; kalp için sorun değil, ama sürekli
  değerlerde kullanma.
