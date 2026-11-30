`ripple`, Material arayüzlerinden tanıdığınız "mürekkep dalgası" geri bildirimini ekleyen eylemdir: öğeye basıldığında
basılan noktadan, metin renginde bir daire büyür, solar ve kaybolur. Sayfada başka bir şey tepki vermeden önce
tıklamanın alındığını hissettirir.

## Ne zaman kullanılır

- İşaretçiyle basılan düğme, liste satırı, menü öğesi ve kartlar: `use:ripple`.
- Mürekkep dalgası yerine basınca küçülme: `press`. Aynı öğede iyi birleşirler (`use:ripple use:press`).
- Standart March `Button`'ı: teması zaten basış geri bildirimi içerir; `ripple`'ı yalnızca özel denetimlere ekleyin.

## Nasıl çalışır

Eylem dört şey yapar. Mürekkep öğenin şekline kırpılsın ve içeriğin arkasında kalsın diye öğeye `overflow: hidden` ve
`isolation: isolate` yazar. Her `pointerdown`'da (ve Enter ya da Space'te, merkezden) öğeyi ölçer, basılan noktaya
yerleştirilmiş ve orada merkezlenen dairenin en uzak köşeyi kapsayacağı boyutta (yarıçapın iki katı çap) bir
`<span aria-hidden="true">` oluşturur, ekler ve 650 ms boyunca `scale(0 → 1)` ile opaklığı `0.22 → 0` animasyonlar.
Animasyon bitince span kendini siler. Statik bir öğe ilk basışta `position: relative` yapılır; mürekkep bir üst öğeye
yapışmaz. Azaltılmış harekette mürekkep oluşturulmaz. Animasyon hareket motorunda çalışır; genel hız ve duraklatma
geçerlidir.

## Seçenekler

`use:ripple={{ duration, opacity, center }}` (hepsi isteğe bağlı):

- `duration` — ms, varsayılan 650.
- `opacity` — başlangıçtaki mürekkep opaklığı, varsayılan 0.22 (0'a doğru solar).
- `center` — `true`, hep merkezden başlar; simge düğmelerine uygundur.

## Dönüş değeri

Dinleyicileri kaldıran bir temizlik fonksiyonu (`use:` çağırır).

## Örnek

```tsx
import { ripple, press } from "march/motion";

function Tile(props: { title: string; onOpen: () => void }) {
  return (
    <button class="tile" on:click={props.onOpen}
      // ink from the press point, plus a small press-down scale
      use:ripple={{ opacity: 0.18 }} use:press>
      {props.title}
    </button>
  );
}
```

## Sık yapılan hatalar

- Taşmanın görünür olması gereken öğede (dışarı çıkan açılır ok, rozet) kullanmak: öğe kutusuna kırpılır.
- Sayfayla aynı renkte metni olan saydam düğmede görünür mürekkep beklemek: mürekkep öğenin `currentColor`'ıdır;
  yeterli karşıtlığı olan bir renk seçin.
- Klavye odak stilinin yerine koymak: mürekkep işaretçi ve etkinleştirme ipucudur, odak göstergesi değildir.
