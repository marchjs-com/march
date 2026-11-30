`confetti(options?)` bir noktadan havaya renkli küçük kağıt dikdörtgenleri fırlatır, onları yerçekimiyle düşürüp
soldurur ve sonra kendi canvas'ını kaldırır. Bir satın alma, biten bir tanıtım ya da tamamlanan bir hedeften sonraki
"aferin" anıdır.

## Ne zaman kullanılır

- Bir olayın tetiklediği kısa kutlama (ödeme başarılı, hedefe ulaşıldı): **confetti**.
- Kalıcı süs arka plan: `Particles` ya da `Aurora`.
- Ekran okuyucu kullanıcıları dahil herkese duyurulması gereken bir şey: konfeti yalnızca görseldir; bir mesaj ya da
  toast da gösterin.

## Nasıl çalışır

`confetti` bileşen değil, düz bir fonksiyondur: bir olay işleyicisinden ya da bir `await`'ten sonra çağırın. Bir
bindirme katmanının içinde (`position: fixed`; `pointer-events: none` olduğu için tıklamaları engellemez) tam ekran bir
`<canvas class="m-fx-confetti" aria-hidden="true">` oluşturur, `count` parça çizer ve hareket motorunun kare saatinde
canlandırır. Her parça başlangıç noktasından rastgele hızla (kare başına 6 ila 14 px), yukarı bakan bir yelpazede
rastgele yönde (`spread` derece, düz yukarının her iki yanına) çıkar; sonra yerçekimi onu aşağı çeker, sürtünme yatay
hareketi yavaşlatır ve 240 karelik ömrü boyunca solar. Tüm parçalar ekrandan çıkınca ya da ömrü dolunca canvas ve katman
kaldırılır, dönen söz çözülür.

- `Promise<void>` döndürür: animasyondan sonra bir şey yapmak için `await confetti()`.
- Azaltılmış harekette ya da DOM yoksa hiçbir şey yapmaz; söz hemen çözülür.
- Canvas çağrıldığı anda pencere boyutuna ayarlanır; patlama sırasında pencereyi yeniden boyutlandırmak onu ölçeklemez.

## Seçenekler

Tek bir nesne, hepsi isteğe bağlı:

- `x`, `y` (px, varsayılan pencerenin merkezi): patlamanın görünüm penceresi koordinatlarındaki başlangıç noktası. Bir
  tıklamadan alın: `confetti({ x: e.clientX, y: e.clientY })`.
- `count` (varsayılan `120`): parça sayısı.
- `colors` (varsayılan altı marka rengi): CSS renk dizgileri dizisi; her parça rastgele birini seçer. Gerçek renk
  kullanın; canvas'ta `var()` çözülmez.
- `spread` (varsayılan `70`): yelpazenin yarım açısı (derece). `70` geniş bir fıskiye, `20` dar bir jet, `180` her yöne
  gider.

## Örnek

```tsx
import { confetti } from "march/fx";
import { Button } from "march/ui";

function Checkout(props: { pay: () => Promise<void> }) {
  let $done = false;

  const pay = async (e: MouseEvent) => {
    await props.pay();
    $done = true;
    // Burst from the button the person just clicked
    await confetti({ x: e.clientX, y: e.clientY, count: 160, spread: 55 });
  };

  return (
    <div>
      <Button variant="primary" on:click={pay}>Şimdi öde</Button>
      <If when={$done}><p role="status">Ödeme alındı. Teşekkürler!</p></If>
    </div>
  );
}
```

## Sık yapılan hatalar

- `colors` içinde CSS değişkeni kullanmak: somut renk verin (`"#22d3ee"`).
- Bir döngüde ya da her render'da çağırmak: her çağrı yeni bir canvas oluşturur; olay başına bir kez tetikleyin.
- Tek başarı işareti olarak ona güvenmek: azaltılmış harekette atlanır ve ekran okuyuculara görünmez.
