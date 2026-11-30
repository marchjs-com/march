`heartBurst(host, options)`, bir gönderiyi beğendiğinde gördüğün kutlamayı oynatır: bir halka büyüyüp solar ve bir
avuç küçük renkli nokta bir öğenin ortasından dışarı saçılır. `LikeButton`, `FollowButton` ve `PostCard` fotoğrafında
çift dokunarak beğenmenin arkasındaki efekttir; hareket motoru onu dışa aktarır, böylece aynı anı kendi öğene de
koyabilirsin.

## Ne zaman kullanılır

- Kullanıcının az önce yaptığı işe olumlu bir onay: beğendi, kaydetti, takip etti, tamamladı.
- Büküşen kalbin kendisi (patlayan simge): **heartPop(el, on)**; ikisi genelde birlikte kullanılır.
- Hazır bir düğme: ikisini de zaten çağıran **LikeButton** ya da **FollowButton**.
- Sürekli bir süs ya da yükleme göstergesi: bu bir kerelik efekttir, döngü değil.

## Nasıl çalışır

`host`'un içine bir `<span class="m-burst" aria-hidden="true">` katmanı oluşturur, çocuklarını hareket motoruyla
canlandırır ve son animasyon bitince katmanı kaldırır. DOM'da bir şey kalmaz, temizlik gerekmez.

- Halka küçük ve tam görünür başlar, solarken 1,6 katına büyür (yaklaşık yarım saniye).
- `count` nokta (varsayılan 10) en üstten başlayarak daireye eşit dağılıp dışarı uçar, sonra küçülür (yaklaşık 0,7 sn).
  Tek sıradaki noktalar biraz daha az gider ve daha küçüktür; böylece patlama daha az mekanik görünür.
- `colors: "brand"` (varsayılan) ile noktalar sırayla dört HADİ rengini alır; `"single"` hepsine tek renk verir
  (CSS'teki tema vurgusu).
- Kullanıcı sisteminden **azaltılmış hareket** istediyse hiçbir şey yapmaz.

Katman öğenin ortasına yerleştirildiği için `host` `position: relative` (ya da konumlandırılmış herhangi bir öğe)
olmalıdır.

## Parametreler

- `host` — patlamanın üstünde göründüğü öğe.
- `options.count` — nokta sayısı (varsayılan 10).
- `options.radius` — noktaların uçtuğu mesafe, px (varsayılan 26; öğeyle orantılı tut).
- `options.colors` — `"brand"` (varsayılan) ya da `"single"`.
- `options.ring` — `false` halkayı çıkarır (varsayılan true).

## Dönüş değeri

Yok (`void`). Animasyonu başlatır ve hemen döner; iptal edemezsin.

## Örnek

```tsx
import { heartBurst, heartPop, Button } from "march/ui";
import { heart } from "march/icons";

function Like(props: { onLike: () => void }) {
  let $liked = false;
  let host!: HTMLElement;
  const toggle = () => {
    $liked = !$liked;
    heartPop(host.querySelector("svg")!, $liked);   // squash the icon
    if ($liked) heartBurst(host, { radius: 30 });    // dots and ring, only when liking
    props.onLike();
  };
  return <span ref={host} style="position: relative; display: inline-flex">
    <Button variant="ghost" icon={heart} pressed={$liked} on:click={toggle}>Like</Button>
  </span>;
}
```

## Sık yapılan hatalar

- `position: static` bir `host` ile çağırmak: katman uzak bir üst öğeye göre yerleşir.
- Her kaydırmada ya da tikte tekrar tekrar çağırmak: her çağrı kendi katmanını ekler; bilinçli bir eyleme bağla.
- Azaltılmış hareket isteyenler için görünür bir efekt beklemek: onlar için bilerek atlanır; bilgiyi taşımasına asla
  güvenme.
